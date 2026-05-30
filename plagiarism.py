"""Motor de detección de plagio de imágenes.

Detecta si una imagen sospechosa es una COPIA de una imagen original,
aunque haya sido: recomprimida, redimensionada, recortada levemente,
espejada horizontalmente, o tenga texto/precio encima.

Combina tres señales:
1. Perceptual hash (pHash + dHash) → robusto a recompresión/resize
2. CLIP cosine de alta similitud → robusto a recorte/edición fuerte
3. Chequeo de versión espejada (flip horizontal = truco #1 del plagiador)

A diferencia de similarity.py (que busca productos PARECIDOS, ~0.6),
acá buscamos la MISMA foto (umbral alto).
"""
from __future__ import annotations

import io
from dataclasses import dataclass

import imagehash
import torch
from PIL import Image, ImageOps

from similarity import embed_pil, cosine

# Umbrales calibrados para "es la misma imagen"
PHASH_MAX_DISTANCE = 12      # Hamming distance pHash (0=idéntica, <12 = misma foto)
DHASH_MAX_DISTANCE = 14      # dHash complementa pHash
CLIP_MIN_SIMILARITY = 0.86   # CLIP cosine alto = misma imagen (no solo mismo producto)
HASH_SIZE = 16               # resolución del hash (16 = 256 bits, más preciso)


@dataclass
class ImageFingerprint:
    """Huella de una imagen para comparación rápida."""
    phash: imagehash.ImageHash
    dhash: imagehash.ImageHash
    phash_mirror: imagehash.ImageHash
    dhash_mirror: imagehash.ImageHash
    clip: torch.Tensor
    clip_mirror: torch.Tensor  # CLIP de la versión espejada (CLIP no es flip-invariante)

    @property
    def clip_list(self) -> list[float]:
        return self.clip.tolist()


@dataclass
class PlagiarismMatch:
    """Resultado de comparar una imagen sospechosa contra una original."""
    is_match: bool
    confidence: float           # 0-1, qué tan seguro es que es plagio
    phash_distance: int
    dhash_distance: int
    clip_similarity: float
    mirrored: bool              # True si matcheó la versión espejada
    reason: str


def _open(data: bytes) -> Image.Image:
    return Image.open(io.BytesIO(data)).convert("RGB")


def fingerprint_pil(image: Image.Image) -> ImageFingerprint:
    """Genera la huella completa de una imagen PIL."""
    mirror = ImageOps.mirror(image)
    return ImageFingerprint(
        phash=imagehash.phash(image, hash_size=HASH_SIZE),
        dhash=imagehash.dhash(image, hash_size=HASH_SIZE),
        phash_mirror=imagehash.phash(mirror, hash_size=HASH_SIZE),
        dhash_mirror=imagehash.dhash(mirror, hash_size=HASH_SIZE),
        clip=embed_pil(image),
        clip_mirror=embed_pil(mirror),
    )


def fingerprint_bytes(data: bytes) -> ImageFingerprint | None:
    try:
        return fingerprint_pil(_open(data))
    except Exception:
        return None


def compare(original: ImageFingerprint, suspect: ImageFingerprint) -> PlagiarismMatch:
    """Compara una huella sospechosa contra una original.

    Devuelve PlagiarismMatch con veredicto + confianza + razón explicable.
    """
    # Distancia directa
    phash_d = original.phash - suspect.phash
    dhash_d = original.dhash - suspect.dhash

    # Distancia contra versión espejada del sospechoso
    phash_d_mirror = original.phash - suspect.phash_mirror
    dhash_d_mirror = original.dhash - suspect.dhash_mirror

    mirrored = (phash_d_mirror + dhash_d_mirror) < (phash_d + dhash_d)
    if mirrored:
        phash_d = min(phash_d, phash_d_mirror)
        dhash_d = min(dhash_d, dhash_d_mirror)

    # CLIP no es invariante a espejado: comparar contra ambas orientaciones
    # del sospechoso y quedarse con la mayor similitud.
    clip_direct = cosine(original.clip, suspect.clip)
    clip_flipped = cosine(original.clip, suspect.clip_mirror)
    clip_sim = max(clip_direct, clip_flipped)
    if clip_flipped > clip_direct:
        mirrored = True

    # Decisión multi-señal
    hash_hit = phash_d <= PHASH_MAX_DISTANCE or dhash_d <= DHASH_MAX_DISTANCE
    clip_hit = clip_sim >= CLIP_MIN_SIMILARITY

    is_match = (
        (hash_hit and clip_sim >= 0.70)
        or (clip_hit and phash_d <= PHASH_MAX_DISTANCE * 3)
        or clip_sim >= 0.93
    )

    # Confianza compuesta
    phash_score = max(0.0, 1.0 - phash_d / (HASH_SIZE * HASH_SIZE))
    dhash_score = max(0.0, 1.0 - dhash_d / (HASH_SIZE * HASH_SIZE))
    hash_score = max(phash_score, dhash_score)
    confidence = round(0.55 * hash_score + 0.45 * max(0.0, clip_sim), 4)

    if is_match:
        if phash_d <= 4:
            reason = "Foto idéntica (perceptual hash casi exacto)"
        elif mirrored:
            reason = "Foto espejada (volteada horizontalmente para evadir detección)"
        elif hash_hit:
            reason = "Misma foto recomprimida o redimensionada"
        else:
            reason = "Misma foto recortada o con texto/precio encima"
    else:
        reason = "Producto similar pero foto distinta (no es plagio de imagen)"

    return PlagiarismMatch(
        is_match=is_match,
        confidence=confidence,
        phash_distance=int(phash_d),
        dhash_distance=int(dhash_d),
        clip_similarity=round(clip_sim, 4),
        mirrored=bool(mirrored),
        reason=reason,
    )


def best_match(
    originals: list[tuple[str, ImageFingerprint]],
    suspect: ImageFingerprint,
) -> tuple[str, PlagiarismMatch] | None:
    """Compara un sospechoso contra TODAS mis fotos originales.

    Devuelve (id_original, match) del mejor match si hay plagio, sino None.
    `originals` = [(original_id, fingerprint), ...]
    """
    best: tuple[str, PlagiarismMatch] | None = None
    for original_id, fp in originals:
        m = compare(fp, suspect)
        if not m.is_match:
            continue
        if best is None or m.confidence > best[1].confidence:
            best = (original_id, m)
    return best
