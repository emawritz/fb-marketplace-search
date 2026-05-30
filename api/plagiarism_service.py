"""Servicio de detección de plagio: mis fotos vs listings de otros en Marketplace."""
from __future__ import annotations

import sys
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from apify_scraper import Listing, scrape_url, search_marketplace  # noqa: E402
from plagiarism import (  # noqa: E402
    ImageFingerprint,
    PlagiarismMatch,
    best_match,
    fingerprint_bytes,
)
from similarity import fetch_image  # noqa: E402


def _fingerprint_url(url: str) -> tuple[str, ImageFingerprint | None]:
    data = fetch_image(url)
    if data is None:
        return url, None
    return url, fingerprint_bytes(data)


def _collect_originals_from_profile(
    profile_url: str, max_items: int = 40
) -> tuple[list[tuple[str, ImageFingerprint]], list[str]]:
    """Scrapea el perfil propio y genera huellas de todas mis fotos publicadas.

    Devuelve (originals, my_listing_ids). my_listing_ids sirve para excluir
    mis propios listings de los resultados (no es plagio si soy yo).
    """
    listings = scrape_url(profile_url, max_items=max_items)
    my_ids = [lst.id for lst in listings if lst.id]

    image_urls: list[tuple[str, str]] = []  # (listing_id, image_url)
    for lst in listings:
        for img in lst.image_urls[:6]:
            image_urls.append((lst.id, img))

    originals: list[tuple[str, ImageFingerprint]] = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = {pool.submit(_fingerprint_url, img): (lid, img) for lid, img in image_urls}
        for fut in as_completed(futs):
            lid, img = futs[fut]
            _, fp = fut.result()
            if fp is not None:
                originals.append((f"{lid}::{img}", fp))
    return originals, my_ids


def _collect_originals_from_uploads(
    uploaded: list[bytes],
) -> list[tuple[str, ImageFingerprint]]:
    originals: list[tuple[str, ImageFingerprint]] = []
    for i, data in enumerate(uploaded):
        fp = fingerprint_bytes(data)
        if fp is not None:
            originals.append((f"upload-{i}", fp))
    return originals


def _scan_listing(
    listing: Listing,
    originals: list[tuple[str, ImageFingerprint]],
) -> tuple[Listing, str | None, PlagiarismMatch | None, str | None]:
    """Compara todas las fotos de un listing ajeno contra mis originales."""
    best_overall: tuple[str, PlagiarismMatch, str] | None = None
    for img_url in listing.image_urls[:6]:
        data = fetch_image(img_url)
        if data is None:
            continue
        suspect_fp = fingerprint_bytes(data)
        if suspect_fp is None:
            continue
        bm = best_match(originals, suspect_fp)
        if bm is None:
            continue
        original_id, match = bm
        if best_overall is None or match.confidence > best_overall[1].confidence:
            best_overall = (original_id, match, img_url)

    if best_overall is None:
        return listing, None, None, None
    original_id, match, img_url = best_overall
    return listing, original_id, match, img_url


def run_plagiarism_scan(
    *,
    profile_url: str | None = None,
    uploaded_images: list[bytes] | None = None,
    query: str,
    extra_queries: list[str] | None = None,
    max_items: int = 60,
    cities: list[str] | None = None,
    output_dir: Path | None = None,
    search_id: str | None = None,
    progress_cb: Any = None,
) -> dict[str, Any]:
    """Pipeline anti-plagio (multi-producto).

    1. Junta MIS fotos originales (de perfil scrapeado o uploads)
    2. Scrapea Marketplace por `query` + `extra_queries` (cualquier producto)
    3. Compara cada listing ajeno contra mis fotos
    4. Reporta plagios con evidencia
    """
    query = (query or "").strip()
    if not query:
        raise ValueError("Se requiere un término de búsqueda (query)")
    search_id = search_id or str(uuid.uuid4())
    if output_dir is None:
        output_dir = Path("./output")
    base_dir = output_dir / "plagiarism" / search_id
    base_dir.mkdir(parents=True, exist_ok=True)

    if progress_cb:
        progress_cb("collecting_originals", {})

    my_ids: list[str] = []
    originals: list[tuple[str, ImageFingerprint]] = []
    # Mapa original_id -> cómo mostrar esa foto original (url remota o ruta local)
    original_display: dict[str, str] = {}

    if profile_url:
        try:
            originals, my_ids = _collect_originals_from_profile(profile_url, max_items=40)
            for oid, _ in originals:
                # oid = "listing_id::https://...jpg"
                if "::" in oid:
                    original_display[oid] = oid.split("::", 1)[1]
        except RuntimeError:
            originals = []

    if uploaded_images:
        upload_originals = _collect_originals_from_uploads(uploaded_images)
        for (oid, _), data in zip(upload_originals, uploaded_images):
            p = base_dir / f"original_{oid}.jpg"
            try:
                p.write_bytes(data)
                original_display[oid] = f"{search_id}/original_{oid}.jpg"
            except OSError:
                pass
        originals += upload_originals

    if not originals:
        return {
            "search_id": search_id,
            "error": "No se pudieron obtener tus fotos originales. "
            "Verificá la URL del perfil o subí tus fotos manualmente.",
            "query": query,
            "originals_count": 0,
            "matches": [],
        }

    if progress_cb:
        progress_cb("originals_ready", {"count": len(originals)})

    # Scrapear marketplace por query + extra_queries × ciudades
    cities = cities or ["buenosaires"]
    all_queries = [query]
    for v in extra_queries or []:
        v = (v or "").strip()
        if v and v.lower() not in {q.lower() for q in all_queries}:
            all_queries.append(v)

    listings: list[Listing] = []
    seen_ids: set[str] = set()
    for q in all_queries:
        for city in cities:
            try:
                for lst in search_marketplace(q, city_slug=city, max_items=max_items):
                    if lst.id and lst.id not in seen_ids:
                        seen_ids.add(lst.id)
                        listings.append(lst)
            except RuntimeError:
                continue

    # Excluir mis propios listings
    listings = [lst for lst in listings if lst.id not in my_ids]

    if progress_cb:
        progress_cb("scanning", {"listings": len(listings)})

    matches_payload: list[dict[str, Any]] = []
    processed = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = {
            pool.submit(_scan_listing, lst, originals): lst for lst in listings
        }
        for fut in as_completed(futs):
            listing, original_id, match, suspect_img = fut.result()
            processed += 1
            if progress_cb:
                progress_cb("scan_progress", {"processed": processed, "total": len(listings)})
            if match is None or not match.is_match:
                continue

            idx = len(matches_payload)
            # Guardar evidencia: foto sospechosa
            suspect_thumb = None
            if suspect_img:
                data = fetch_image(suspect_img)
                if data:
                    p = base_dir / f"suspect_{idx:02d}.jpg"
                    p.write_bytes(data)
                    suspect_thumb = f"/plagiarism-thumbnails/{search_id}/suspect_{idx:02d}.jpg"

            original_show = original_display.get(original_id or "", "")
            # Si es una ruta local servida por /plagiarism-thumbnails
            if original_show and not original_show.startswith("http"):
                original_ref = f"/plagiarism-thumbnails/{original_show}"
            else:
                original_ref = original_show

            matches_payload.append({
                "rank": idx + 1,
                "confidence": match.confidence,
                "reason": match.reason,
                "mirrored": match.mirrored,
                "phash_distance": match.phash_distance,
                "clip_similarity": match.clip_similarity,
                "original_id": original_id,
                "original_image": original_ref,
                "suspect_thumbnail": suspect_thumb,
                "suspect_image_url": suspect_img,
                "title": listing.title,
                "price": listing.price,
                "location": listing.location,
                "url": listing.url,
                "listing_id": listing.id,
                "description": listing.description,
                "all_image_urls": listing.image_urls,
            })

    matches_payload.sort(key=lambda m: m["confidence"], reverse=True)
    for i, m in enumerate(matches_payload):
        m["rank"] = i + 1

    payload = {
        "search_id": search_id,
        "query": query,
        "queries_used": all_queries,
        "originals_count": len(originals),
        "listings_scanned": len(listings),
        "matches": matches_payload,
        "profile_url": profile_url,
    }
    if progress_cb:
        progress_cb("done", payload)
    return payload
