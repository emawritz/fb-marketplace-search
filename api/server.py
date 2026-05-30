"""FastAPI: API REST + serve build estatico del frontend.

Run:
    cd fb_marketplace_search
    uvicorn api.server:app --reload --port 8000
"""
from __future__ import annotations

import os
import sys
import uuid
from pathlib import Path

from dotenv import load_dotenv
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from api.service import run_search  # noqa: E402
from api.plagiarism_service import run_plagiarism_scan  # noqa: E402

load_dotenv()

ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = ROOT / "output"
SEARCHES_DIR = OUTPUT_DIR / "searches"
SEARCHES_DIR.mkdir(parents=True, exist_ok=True)

WEB_DIST = ROOT / "web" / "dist"

app = FastAPI(title="FB Marketplace Visual Search", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "has_apify_token": "yes" if os.getenv("APIFY_TOKEN") else "no"}


@app.get("/api/cities")
def cities() -> dict[str, Any]:
    from api.service import KNOWN_CITY_SLUGS
    return {"cities": [{"slug": k, "label": v} for k, v in KNOWN_CITY_SLUGS.items()]}


@app.post("/api/search")
async def search(
    image: UploadFile = File(...),
    query: str = Form(...),
    extra_queries: str = Form(""),
    max_items: int = Form(60),
    top: int = Form(12),
    cities: str = Form("buenosaires"),
) -> JSONResponse:
    if not os.getenv("APIFY_TOKEN"):
        raise HTTPException(status_code=400, detail="APIFY_TOKEN no configurado en el servidor")

    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="El archivo debe ser una imagen")

    if not query.strip():
        raise HTTPException(status_code=400, detail="Falta el término de búsqueda")

    data = await image.read()
    if not data:
        raise HTTPException(status_code=400, detail="Imagen vacia")

    if len(data) > 20 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Imagen demasiado grande (max 20MB)")

    city_list = [c.strip() for c in cities.split(",") if c.strip()] or ["buenosaires"]
    extra_list = [q.strip() for q in extra_queries.split(",") if q.strip()]

    try:
        result = run_search(
            image_bytes=data,
            query=query.strip(),
            extra_queries=extra_list,
            max_items=max(1, min(max_items, 200)),
            top=max(1, min(top, 50)),
            cities=city_list,
            output_dir=OUTPUT_DIR,
            search_id=str(uuid.uuid4()),
        )
    except RuntimeError as err:
        raise HTTPException(status_code=502, detail=str(err)) from err

    return JSONResponse(result)


@app.post("/api/plagiarism")
async def plagiarism(
    query: str = Form(...),
    extra_queries: str = Form(""),
    profile_url: str = Form(""),
    max_items: int = Form(60),
    cities: str = Form("buenosaires"),
    images: list[UploadFile] = File(default=[]),
) -> JSONResponse:
    if not os.getenv("APIFY_TOKEN"):
        raise HTTPException(status_code=400, detail="APIFY_TOKEN no configurado")

    if not query.strip():
        raise HTTPException(status_code=400, detail="Falta el término de búsqueda")

    profile_url = profile_url.strip()
    uploaded: list[bytes] = []
    for img in images:
        if img.content_type and img.content_type.startswith("image/"):
            data = await img.read()
            if data and len(data) <= 20 * 1024 * 1024:
                uploaded.append(data)

    if not profile_url and not uploaded:
        raise HTTPException(
            status_code=400,
            detail="Necesitás dar la URL de tu perfil de Marketplace o subir tus fotos originales",
        )

    city_list = [c.strip() for c in cities.split(",") if c.strip()] or ["buenosaires"]
    extra_list = [q.strip() for q in extra_queries.split(",") if q.strip()]

    try:
        result = run_plagiarism_scan(
            profile_url=profile_url or None,
            uploaded_images=uploaded or None,
            query=query.strip(),
            extra_queries=extra_list,
            max_items=max(1, min(max_items, 200)),
            cities=city_list,
            output_dir=OUTPUT_DIR,
            search_id=str(uuid.uuid4()),
        )
    except RuntimeError as err:
        raise HTTPException(status_code=502, detail=str(err)) from err

    return JSONResponse(result)


# Sirve thumbnails generados
app.mount("/thumbnails", StaticFiles(directory=str(SEARCHES_DIR)), name="thumbnails")
PLAGIARISM_DIR = OUTPUT_DIR / "plagiarism"
PLAGIARISM_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/plagiarism-thumbnails", StaticFiles(directory=str(PLAGIARISM_DIR)), name="plagiarism-thumbnails")

# Sirve el frontend buildeado si existe
if WEB_DIST.exists():
    app.mount("/", StaticFiles(directory=str(WEB_DIST), html=True), name="web")
