"""Embeddings CLIP y similitud coseno (Apple Silicon MPS / CUDA / CPU)."""
from __future__ import annotations

import io
from functools import lru_cache
from pathlib import Path

import httpx
import open_clip
import torch
from PIL import Image

import embedding_cache


CLIP_MODEL = "ViT-B-32"
CLIP_PRETRAINED = "laion2b_s34b_b79k"


def _pick_device() -> torch.device:
    if torch.backends.mps.is_available():
        return torch.device("mps")
    if torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")


@lru_cache(maxsize=1)
def _load_model() -> tuple[torch.nn.Module, object, torch.device]:
    device = _pick_device()
    model, _, preprocess = open_clip.create_model_and_transforms(
        CLIP_MODEL, pretrained=CLIP_PRETRAINED
    )
    model = model.to(device).eval()
    return model, preprocess, device


def _open_image_from_bytes(data: bytes) -> Image.Image:
    return Image.open(io.BytesIO(data)).convert("RGB")


def fetch_image(url: str, timeout: float = 15.0) -> bytes | None:
    try:
        with httpx.Client(timeout=timeout, follow_redirects=True) as client:
            resp = client.get(url, headers={"User-Agent": "Mozilla/5.0"})
            resp.raise_for_status()
            return resp.content
    except (httpx.HTTPError, httpx.InvalidURL):
        return None


def embed_pil(image: Image.Image) -> torch.Tensor:
    model, preprocess, device = _load_model()
    tensor = preprocess(image).unsqueeze(0).to(device)
    with torch.no_grad():
        features = model.encode_image(tensor)
    features = features / features.norm(dim=-1, keepdim=True)
    return features.squeeze(0).cpu()


def embed_path(path: str | Path) -> torch.Tensor:
    return embed_pil(Image.open(path).convert("RGB"))


def embed_url(url: str, use_cache: bool = True) -> tuple[torch.Tensor | None, bytes | None]:
    """Devuelve (embedding, bytes_imagen) o (None, None) si fallo la descarga.

    Con `use_cache=True` revisa SQLite primero. Si hay hit, evita descarga + encode.
    En cache hit, `bytes_imagen` se descarga igual porque el caller los necesita
    para thumbnails. Si solo querés el embedding, usa `embed_url_only`.
    """
    if use_cache:
        cached = embedding_cache.get(url)
        if cached is not None:
            data = fetch_image(url)
            return cached, data

    data = fetch_image(url)
    if data is None:
        return None, None
    try:
        image = _open_image_from_bytes(data)
    except Exception:
        return None, None
    emb = embed_pil(image)
    if use_cache:
        embedding_cache.put(url, emb)
    return emb, data


def embed_url_only(url: str, use_cache: bool = True) -> torch.Tensor | None:
    """Como embed_url pero no devuelve bytes. Si hay cache hit, evita HTTP."""
    if use_cache:
        cached = embedding_cache.get(url)
        if cached is not None:
            return cached
    data = fetch_image(url)
    if data is None:
        return None
    try:
        image = _open_image_from_bytes(data)
    except Exception:
        return None
    emb = embed_pil(image)
    if use_cache:
        embedding_cache.put(url, emb)
    return emb


def cosine(a: torch.Tensor, b: torch.Tensor) -> float:
    return float(torch.dot(a, b).item())
