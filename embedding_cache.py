"""Cache persistente de embeddings CLIP en SQLite.

Evita re-descargar y re-encodear las mismas image_urls entre busquedas.
Las re-busquedas son ~10x mas rapidas.
"""
from __future__ import annotations

import io
import sqlite3
import threading
from pathlib import Path

import torch

_LOCK = threading.Lock()
_DEFAULT_PATH = Path(__file__).resolve().parent / "output" / "embeddings.db"


def _connect(path: Path = _DEFAULT_PATH) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), check_same_thread=False)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS embeddings (
            image_url TEXT PRIMARY KEY,
            embedding BLOB NOT NULL,
            created_at REAL NOT NULL DEFAULT (strftime('%s','now'))
        )
        """
    )
    conn.execute("CREATE INDEX IF NOT EXISTS idx_emb_created ON embeddings(created_at)")
    conn.commit()
    return conn


_CONN: sqlite3.Connection | None = None


def _conn() -> sqlite3.Connection:
    global _CONN
    if _CONN is None:
        _CONN = _connect()
    return _CONN


def _serialize(tensor: torch.Tensor) -> bytes:
    buf = io.BytesIO()
    torch.save(tensor.detach().cpu(), buf)
    return buf.getvalue()


def _deserialize(blob: bytes) -> torch.Tensor:
    return torch.load(io.BytesIO(blob), map_location="cpu", weights_only=True)


def get(image_url: str) -> torch.Tensor | None:
    """Devuelve el embedding cacheado o None."""
    with _LOCK:
        row = _conn().execute(
            "SELECT embedding FROM embeddings WHERE image_url = ?",
            (image_url,),
        ).fetchone()
    if not row:
        return None
    try:
        return _deserialize(row[0])
    except Exception:
        return None


def put(image_url: str, tensor: torch.Tensor) -> None:
    """Guarda o reemplaza el embedding."""
    blob = _serialize(tensor)
    with _LOCK:
        _conn().execute(
            "INSERT OR REPLACE INTO embeddings (image_url, embedding) VALUES (?, ?)",
            (image_url, blob),
        )
        _conn().commit()


def stats() -> dict[str, int]:
    with _LOCK:
        row = _conn().execute("SELECT COUNT(*) FROM embeddings").fetchone()
    return {"cached": int(row[0]) if row else 0}
