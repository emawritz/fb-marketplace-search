"""Cliente para correr el actor de Apify de Facebook Marketplace."""
from __future__ import annotations

import os
import urllib.parse
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any

from apify_client import ApifyClient

DEFAULT_CITY_SLUG = "buenosaires"
DEFAULT_CACHE_MINUTES = 60


@dataclass
class Listing:
    """Resultado normalizado de un listing de Marketplace."""
    id: str
    title: str
    price: str | None
    currency: str | None
    location: str | None
    url: str | None
    image_urls: list[str] = field(default_factory=list)
    description: str | None = None
    raw: dict[str, Any] = field(default_factory=dict)


def _pick(obj: dict[str, Any], *keys: str, default: Any = None) -> Any:
    """Devuelve el primer valor no-vacio entre varias keys (los actors usan nombres distintos)."""
    for key in keys:
        value = obj.get(key)
        if value not in (None, "", []):
            return value
    return default


def _photo_url(photo: Any) -> str | None:
    """Extrae URL de una entrada de foto del actor FB Marketplace."""
    if not isinstance(photo, dict):
        return photo if isinstance(photo, str) else None
    # Schema del actor apify/facebook-marketplace-scraper:
    #   listingPhotos[].image.uri
    #   primaryListingPhoto.photo_image_url (o image.uri)
    direct = _pick(photo, "photo_image_url", "uri", "url", "src")
    if direct:
        return str(direct)
    image = photo.get("image")
    if isinstance(image, dict):
        nested = _pick(image, "uri", "url", "src")
        if nested:
            return str(nested)
    return None


def _extract_images(item: dict[str, Any]) -> list[str]:
    """Devuelve URLs de imagenes del listing, deduplicadas y preservando orden."""
    candidates: list[str] = []

    photos = item.get("listingPhotos")
    if isinstance(photos, list):
        for entry in photos:
            url = _photo_url(entry)
            if url:
                candidates.append(url)

    primary = item.get("primaryListingPhoto")
    if primary:
        url = _photo_url(primary)
        if url:
            candidates.append(url)

    # Fallbacks por compatibilidad con otros actors
    for key in ("images", "imageUrls", "photos"):
        value = item.get(key)
        if isinstance(value, list):
            for entry in value:
                url = _photo_url(entry)
                if url:
                    candidates.append(url)
        elif isinstance(value, dict):
            url = _photo_url(value)
            if url:
                candidates.append(url)
        elif isinstance(value, str):
            candidates.append(value)

    fallback = _pick(item, "image", "imageUrl", "thumbnail")
    if isinstance(fallback, str):
        candidates.append(fallback)

    seen: set[str] = set()
    unique: list[str] = []
    for url in candidates:
        if url not in seen:
            seen.add(url)
            unique.append(url)
    return unique


def _normalize(item: dict[str, Any]) -> Listing:
    listing_id = str(_pick(item, "id", "listingId", "story_id", default=""))
    title = _pick(item, "listingTitle", "title", "marketplace_listing_title", "name", default="")

    price_value = _pick(item, "listingPrice", "price", "listing_price", "amount")
    price: str | None = None
    currency: str | None = None
    if isinstance(price_value, dict):
        price = _pick(
            price_value,
            "formatted_amount_zeros_stripped",
            "formatted",
            "amount",
            "amount_with_offset_in_currency",
            "text",
        )
        currency = _pick(price_value, "currency", "currency_code")
    elif price_value is not None:
        price = str(price_value)

    # locationText es {"text": "Adrogue, BA"}; location es {latitude, longitude}
    location_text = item.get("locationText")
    if isinstance(location_text, dict):
        location = _pick(location_text, "text", "name")
    elif isinstance(location_text, str):
        location = location_text
    else:
        loc = item.get("location")
        if isinstance(loc, dict):
            location = _pick(loc, "name", "city", "reverse_geocode_detailed")
        else:
            location = loc

    url = _pick(item, "itemUrl", "url", "listingUrl", "permalink")
    description = _pick(item, "description", "redacted_description", "marketplace_listing_seller_description")
    if isinstance(description, dict):
        description = _pick(description, "text")

    return Listing(
        id=listing_id,
        title=str(title) if title else "",
        price=str(price) if price else None,
        currency=str(currency) if currency else None,
        location=str(location) if location else None,
        url=str(url) if url else None,
        image_urls=_extract_images(item),
        description=str(description) if description else None,
        raw=item,
    )


def build_search_url(query: str, city_slug: str = DEFAULT_CITY_SLUG) -> str:
    """Construye URL de busqueda de FB Marketplace.

    Formato aceptado por el actor apify/facebook-marketplace-scraper:
    https://www.facebook.com/marketplace/<city>/search/?query=<query>
    """
    encoded = urllib.parse.quote(query)
    return f"https://www.facebook.com/marketplace/{city_slug}/search/?query={encoded}"


def scrape_url(
    url: str,
    *,
    token: str | None = None,
    actor_id: str | None = None,
    max_items: int = 50,
    include_details: bool = True,
    use_cache: bool = True,
    cache_minutes: int = DEFAULT_CACHE_MINUTES,
) -> list[Listing]:
    """Scrapea una URL de Marketplace ARBITRARIA (ej: perfil de vendedor).

    Sirve para extraer las publicaciones del propio usuario dada la URL de
    su perfil de Marketplace, ej:
    https://www.facebook.com/marketplace/profile/100012345/
    """
    token = token or os.getenv("APIFY_TOKEN")
    if not token:
        raise RuntimeError("Falta APIFY_TOKEN")

    actor_id = actor_id or os.getenv("APIFY_ACTOR_ID", "apify/facebook-marketplace-scraper")
    client = ApifyClient(token)

    dataset_id: str | None = None
    if use_cache:
        dataset_id = _find_cached_run(client, actor_id, url, cache_minutes)

    if dataset_id is None:
        run_input: dict[str, Any] = {
            "startUrls": [{"url": url}],
            "resultsLimit": max_items,
            "includeListingDetails": include_details,
        }
        run = _call_actor_with_retry(client, actor_id, run_input)
        dataset_id = run["defaultDatasetId"]

    listings: list[Listing] = []
    for item in client.dataset(dataset_id).iterate_items():
        listings.append(_normalize(item))
    return listings[:max_items]


def _parse_dt(value: Any) -> datetime | None:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    return None


MIN_CACHED_ITEMS = 5  # un dataset con menos items = scrape parcial/fallido, no reusar


def _find_cached_run(client: ApifyClient, actor_id: str, search_url: str, max_age_min: int) -> str | None:
    """Busca el ultimo run SUCCEEDED del actor con el mismo search_url Y
    con un dataset de tamaño razonable (>= MIN_CACHED_ITEMS).

    Un run "exitoso" con 1 solo item suele ser un scrape que FB ratelimiteó.
    Reusar eso rompe las búsquedas siguientes, así que se descarta.
    """
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=max_age_min)
    runs = client.actor(actor_id).runs().list(limit=15, desc=True)
    for run in runs.items:
        if run.get("status") != "SUCCEEDED":
            continue
        started = _parse_dt(run.get("startedAt") or run.get("finishedAt"))
        if started and started < cutoff:
            continue
        kvs_id = run.get("defaultKeyValueStoreId")
        dataset_id = run.get("defaultDatasetId")
        if not kvs_id or not dataset_id:
            continue
        try:
            record = client.key_value_store(kvs_id).get_record("INPUT")
            run_input = (record or {}).get("value") or {}
            if not isinstance(run_input, dict):
                continue
            urls = run_input.get("startUrls") or []
            url_match = any(
                isinstance(e, dict) and e.get("url") == search_url for e in urls
            )
            if not url_match:
                continue
            # Validar tamaño del dataset (descarta scrapes parciales)
            info = client.dataset(dataset_id).get()
            item_count = (info or {}).get("itemCount", 0)
            if item_count < MIN_CACHED_ITEMS:
                continue
            return dataset_id
        except Exception:
            continue
    return None


def _call_actor_with_retry(
    client: ApifyClient,
    actor_id: str,
    run_input: dict[str, Any],
    max_attempts: int = 3,
    base_delay: float = 4.0,
) -> dict[str, Any]:
    """Llama al actor con reintentos exponenciales en errores transitorios."""
    import time

    last_exc: Exception | None = None
    for attempt in range(1, max_attempts + 1):
        try:
            run = client.actor(actor_id).call(run_input=run_input)
            if run is None:
                raise RuntimeError(f"Actor '{actor_id}' devolvio None")
            status = run.get("status")
            if status != "SUCCEEDED":
                raise RuntimeError(f"Actor '{actor_id}' status={status}")
            return run
        except Exception as exc:
            last_exc = exc
            if attempt >= max_attempts:
                break
            time.sleep(base_delay * (2 ** (attempt - 1)))
    raise RuntimeError(f"Apify actor '{actor_id}' fallo tras {max_attempts} intentos: {last_exc}")


def _parse_cookies_env() -> list[dict[str, Any]] | None:
    """Parsea FB_COOKIES env var. Formato esperado: JSON array de cookies.

    Se exporta con la extension "Cookie-Editor" (chrome.google.com) → Export → JSON.
    """
    raw = os.getenv("FB_COOKIES", "").strip()
    if not raw:
        return None
    import json
    try:
        data = json.loads(raw)
        if isinstance(data, list) and data:
            return data
    except (json.JSONDecodeError, ValueError):
        return None
    return None


def search_marketplace(
    query: str,
    *,
    token: str | None = None,
    actor_id: str | None = None,
    city_slug: str | None = None,
    max_items: int = 80,
    include_details: bool = True,
    use_cache: bool = True,
    cache_minutes: int = DEFAULT_CACHE_MINUTES,
    cookies: list[dict[str, Any]] | None = None,
    extra_input: dict[str, Any] | None = None,
) -> list[Listing]:
    """Corre el actor de Apify y devuelve listings normalizados.

    Si `use_cache=True` (default), busca un run SUCCEEDED reciente con el mismo
    `search_url` y reusa su dataset (sin gastar creditos Apify).

    Si `cookies` esta presente, se manda al actor para scraping autenticado
    (sortea limites de FB anonimo). Tambien se puede pasar via env FB_COOKIES.
    """
    token = token or os.getenv("APIFY_TOKEN")
    if not token:
        raise RuntimeError("Falta APIFY_TOKEN en el entorno o argumento token")

    actor_id = actor_id or os.getenv("APIFY_ACTOR_ID", "apify/facebook-marketplace-scraper")
    city_slug = city_slug or os.getenv("FB_CITY_SLUG", DEFAULT_CITY_SLUG)
    search_url = build_search_url(query, city_slug)

    if cookies is None:
        cookies = _parse_cookies_env()

    client = ApifyClient(token)

    dataset_id: str | None = None
    # No cachear cuando hay cookies: los resultados pueden diferir por sesion.
    if use_cache and not cookies:
        dataset_id = _find_cached_run(client, actor_id, search_url, cache_minutes)

    if dataset_id is None:
        run_input: dict[str, Any] = {
            "startUrls": [{"url": search_url}],
            "resultsLimit": max_items,
            "includeListingDetails": include_details,
        }
        if cookies:
            # Algunos actors aceptan 'cookies', otros 'initialCookies', otros nada.
            # Lo mandamos por las dudas; el actor ignora keys que no usa.
            run_input["cookies"] = cookies
            run_input["initialCookies"] = cookies
            run_input["proxy"] = {"useApifyProxy": True}
        if extra_input:
            run_input.update(extra_input)

        run = _call_actor_with_retry(client, actor_id, run_input)
        dataset_id = run["defaultDatasetId"]

    listings: list[Listing] = []
    for item in client.dataset(dataset_id).iterate_items():
        listings.append(_normalize(item))
    return listings[:max_items]
