"""Logica compartida entre CLI y API: scrapeo + scoring."""
from __future__ import annotations

import io
import statistics
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

# Permite ejecucion como `python -m api.server` o `python search.py`
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from PIL import Image  # noqa: E402

from apify_scraper import Listing, search_marketplace  # noqa: E402
from similarity import cosine, embed_pil, embed_url, embed_url_only  # noqa: E402

DEFAULT_CITIES = ["buenosaires"]

# Slugs validos de FB Marketplace para Argentina (no es exhaustivo).
KNOWN_CITY_SLUGS = {
    "buenosaires": "Buenos Aires (CABA + GBA)",
    "laplata": "La Plata",
    "rosario": "Rosario",
    "cordoba": "Cordoba",
    "mendoza": "Mendoza",
    "mardelplata": "Mar del Plata",
    "bahiablanca": "Bahia Blanca",
    "sanjuan": "San Juan",
    "tucuman": "Tucuman",
    "sanluis": "San Luis",
}


@dataclass
class ScoredResult:
    listing: Listing
    score: float
    image_bytes: bytes | None
    image_url: str | None
    per_image_scores: list[float] = field(default_factory=list)
    matched_via_query: str = ""
    matched_via_city: str = ""


def _score_listing(
    listing: Listing,
    query_embedding,
    matched_via: str,
    matched_city: str = "",
    *,
    max_images_per_listing: int = 8,
) -> ScoredResult:
    """Compara hasta max_images_per_listing fotos del listing.

    Devuelve max(scores). Si quedan empates, gana el primero (foto principal).
    Si hay >=2 imagenes, score final = 0.65*max + 0.35*(2nd-max) para robustez.
    """
    scores: list[tuple[float, str, bytes | None]] = []
    best_emb_bytes: dict[str, bytes | None] = {}

    for url in listing.image_urls[:max_images_per_listing]:
        emb, data = embed_url(url)
        if emb is None:
            continue
        s = cosine(query_embedding, emb)
        scores.append((s, url, data))
        best_emb_bytes[url] = data

    if not scores:
        return ScoredResult(
            listing=listing,
            score=-1.0,
            image_bytes=None,
            image_url=None,
            matched_via_query=matched_via,
            matched_via_city=matched_city,
        )

    scores.sort(key=lambda x: x[0], reverse=True)
    best_s, best_url, best_data = scores[0]

    if len(scores) >= 2:
        final = 0.65 * best_s + 0.35 * scores[1][0]
    else:
        final = best_s

    return ScoredResult(
        listing=listing,
        score=final,
        image_bytes=best_data,
        image_url=best_url,
        per_image_scores=[s for s, _, _ in scores],
        matched_via_query=matched_via,
        matched_via_city=matched_city,
    )


def _scrape_one(combo: tuple[str, str], max_items: int) -> tuple[tuple[str, str], list[Listing]]:
    """Wrapper para usar con ThreadPoolExecutor. combo = (query, city_slug)."""
    query, city = combo
    listings = search_marketplace(query, city_slug=city, max_items=max_items)
    return combo, listings


def _dedupe_listings(by_combo: dict[tuple[str, str], list[Listing]]) -> list[tuple[Listing, str, str]]:
    """Dedupea listings por id, manteniendo el primer (query, city) que lo encontro.

    Devuelve [(listing, matched_query, matched_city), ...]
    """
    seen: dict[str, tuple[Listing, str, str]] = {}
    for (q, city), lst in by_combo.items():
        for item in lst:
            if not item.id:
                continue
            if item.id not in seen:
                seen[item.id] = (item, q, city)
    return list(seen.values())


def _is_active(listing: Listing) -> bool:
    """Excluye listings vendidos o pendientes (sale del raw del actor)."""
    raw = listing.raw or {}
    if raw.get("isSold") is True:
        return False
    if raw.get("isPending") is True:
        return False
    if raw.get("isHidden") is True:
        return False
    return True


def _outlier_tier(price_num: float, prices: list[float]) -> str:
    """Clasifica un precio respecto a la mediana del set."""
    if not prices or len(prices) < 4:
        return "normal"
    median = statistics.median(prices)
    mad = statistics.median([abs(p - median) for p in prices]) or 1.0
    z = (price_num - median) / mad
    if z < -1.5:
        return "deal"
    if z > 1.5:
        return "premium"
    if abs(z) > 3:
        return "outlier"
    return "normal"


def _parse_price(price_str: str | None) -> float | None:
    """Parsea formato AR/MX/etc: '$130,000' o 'ARS44.000' o '1.234,56'.

    Reglas:
    - Quita todo simbolo no-digito excepto . y ,
    - Si hay coma seguida de exactamente 2 digitos al final: coma = decimal.
    - Si no: comas y puntos son separadores de miles, se ignoran.
    """
    if not price_str:
        return None
    raw = "".join(ch for ch in str(price_str) if ch.isdigit() or ch in ".,")
    if not raw:
        return None
    # ¿Tiene "ddd,DD" al final? -> coma decimal
    if len(raw) >= 3 and raw[-3] == "," and raw[-2:].isdigit():
        integer_part = raw[:-3].replace(".", "").replace(",", "")
        decimal_part = raw[-2:]
        digits = f"{integer_part}.{decimal_part}"
    else:
        digits = raw.replace(".", "").replace(",", "")
    try:
        return float(digits)
    except ValueError:
        return None


def _build_stats(listings: list[Listing]) -> dict[str, Any]:
    """Genera stats agregados de TODOS los listings (no solo el top-N)."""
    prices: list[float] = []
    locations: dict[str, int] = {}
    for lst in listings:
        p = _parse_price(lst.price)
        if p is not None and p > 0:
            prices.append(p)
        loc = (lst.location or "").strip()
        if loc:
            locations[loc] = locations.get(loc, 0) + 1

    stats: dict[str, Any] = {
        "total": len(listings),
        "with_price": len(prices),
    }
    if prices:
        stats["price"] = {
            "min": min(prices),
            "max": max(prices),
            "median": statistics.median(prices),
            "mean": statistics.fmean(prices),
            "stdev": statistics.pstdev(prices) if len(prices) > 1 else 0.0,
        }
    top_locs = sorted(locations.items(), key=lambda x: x[1], reverse=True)[:8]
    stats["top_locations"] = [{"name": n, "count": c} for n, c in top_locs]
    return stats


def run_search(
    *,
    image_bytes: bytes | None = None,
    image_path: str | Path | None = None,
    query: str,
    extra_queries: list[str] | None = None,
    max_items: int = 80,
    top: int = 10,
    latitude: float = -34.6037,
    longitude: float = -58.3816,
    radius_km: int = 100,
    workers: int = 8,
    cities: list[str] | None = None,
    output_dir: Path | None = None,
    search_id: str | None = None,
    progress_cb: Any = None,
) -> dict[str, Any]:
    """Pipeline completa: embed reference, scrape (queries × cities), score, persist.

    `query` es el término principal (cualquier producto). `extra_queries` son
    términos adicionales que el usuario define para buscar en paralelo
    (ej: ["taladro percutor", "taladro inalámbrico"]). No hay variantes
    hardcodeadas — la herramienta es multi-producto.

    `progress_cb` opcional: callable(event_type, payload). Eventos:
    'query_embedding_start', 'scraping_start', 'scraping_done', 'embedding_progress', 'done'.
    """
    if not image_bytes and not image_path:
        raise ValueError("Se requiere image_bytes o image_path")
    query = (query or "").strip()
    if not query:
        raise ValueError("Se requiere un término de búsqueda (query)")

    _ = (latitude, longitude, radius_km)  # ignorados, scope geo via city slug

    if progress_cb:
        progress_cb("query_embedding_start", {})

    if image_bytes:
        ref_image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    else:
        ref_image = Image.open(image_path).convert("RGB")
    query_embedding = embed_pil(ref_image)

    queries = [query]
    for v in extra_queries or []:
        v = (v or "").strip()
        if v and v.lower() not in {q.lower() for q in queries}:
            queries.append(v)

    cities_used = cities or DEFAULT_CITIES
    cities_used = [c.strip() for c in cities_used if c and c.strip()]
    if not cities_used:
        cities_used = DEFAULT_CITIES

    combos = [(q, city) for q in queries for city in cities_used]

    if progress_cb:
        progress_cb("scraping_start", {
            "queries": queries,
            "cities": cities_used,
            "combos": len(combos),
            "max_items": max_items,
        })

    by_combo: dict[tuple[str, str], list[Listing]] = {}
    if len(combos) == 1:
        q, city = combos[0]
        by_combo[combos[0]] = search_marketplace(q, city_slug=city, max_items=max_items)
    else:
        per_combo_max = max(20, max_items // max(1, len(combos) // max(1, len(cities_used))))
        with ThreadPoolExecutor(max_workers=min(6, len(combos))) as pool:
            futs = {pool.submit(_scrape_one, combo, per_combo_max): combo for combo in combos}
            for fut in as_completed(futs):
                combo, lst = fut.result()
                by_combo[combo] = lst

    deduped = _dedupe_listings(by_combo)
    deduped = [(lst, q, city) for lst, q, city in deduped if _is_active(lst)]

    if progress_cb:
        progress_cb("scraping_done", {
            "count": len(deduped),
            "per_combo": {f"{q}@{city}": len(v) for (q, city), v in by_combo.items()},
        })

    if not deduped:
        return {
            "search_id": search_id or str(uuid.uuid4()),
            "query": query,
            "queries_used": queries,
            "cities_used": cities_used,
            "total_listings": 0,
            "scored_listings": 0,
            "results": [],
            "stats": {"total": 0, "with_price": 0, "top_locations": []},
        }

    scored: list[ScoredResult] = []
    total = len(deduped)
    processed = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {
            pool.submit(_score_listing, lst, query_embedding, matched_via_q, matched_via_city): lst
            for lst, matched_via_q, matched_via_city in deduped
        }
        for future in as_completed(futures):
            scored.append(future.result())
            processed += 1
            if progress_cb:
                progress_cb("embedding_progress", {"processed": processed, "total": total})

    scored = [s for s in scored if s.score > -1.0]
    scored.sort(key=lambda x: x.score, reverse=True)
    top_results = scored[:top]

    search_id = search_id or str(uuid.uuid4())
    if output_dir is None:
        output_dir = Path("./output")
    base_dir = output_dir / "searches" / search_id
    base_dir.mkdir(parents=True, exist_ok=True)

    # Stats sobre TODOS los listings activos
    listings_all = [lst for lst, _, _ in deduped]
    stats = _build_stats(listings_all)
    prices_for_tier = []
    if stats.get("price"):
        prices_for_tier = [
            p for p in (
                _parse_price(lst.price) for lst in listings_all
            ) if p is not None and p > 0
        ]

    results_payload: list[dict[str, Any]] = []
    for index, item in enumerate(top_results):
        thumb_rel: str | None = None
        if item.image_bytes:
            thumb_path = base_dir / f"{index:02d}.jpg"
            thumb_path.write_bytes(item.image_bytes)
            thumb_rel = f"{search_id}/{index:02d}.jpg"

        price_num = _parse_price(item.listing.price)
        tier = _outlier_tier(price_num, prices_for_tier) if price_num else "normal"
        raw = item.listing.raw or {}

        results_payload.append({
            "rank": index + 1,
            "score": round(item.score, 4),
            "per_image_scores": [round(s, 4) for s in item.per_image_scores],
            "matched_via_query": item.matched_via_query,
            "matched_via_city": item.matched_via_city,
            "title": item.listing.title,
            "price": item.listing.price,
            "price_numeric": price_num,
            "currency": item.listing.currency,
            "price_tier": tier,
            "location": item.listing.location,
            "url": item.listing.url,
            "matched_image_url": item.image_url,
            "thumbnail": thumb_rel,
            "all_image_urls": item.listing.image_urls,
            "description": item.listing.description,
            "listing_id": item.listing.id,
            "condition": raw.get("condition"),
            "timestamp": raw.get("timestamp"),
            "delivery_types": raw.get("deliveryTypes") or [],
            "lat": (raw.get("location") or {}).get("latitude") if isinstance(raw.get("location"), dict) else None,
            "lng": (raw.get("location") or {}).get("longitude") if isinstance(raw.get("location"), dict) else None,
        })

    payload = {
        "search_id": search_id,
        "query": query,
        "queries_used": queries,
        "cities_used": cities_used,
        "total_listings": len(deduped),
        "scored_listings": len(scored),
        "results": results_payload,
        "stats": stats,
    }

    if progress_cb:
        progress_cb("done", payload)

    return payload


# Mantener embed_url_only importable para precomputo opcional
__all__ = ["run_search", "embed_url_only"]
