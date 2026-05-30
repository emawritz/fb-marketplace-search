# FB Marketplace — Visual Search

Buscador visual para Facebook Marketplace. Subís una foto + un keyword, scrapea
Marketplace via Apify, descarga las imágenes de cada listing y rankea por
**similitud visual** contra tu foto de referencia usando embeddings CLIP locales.

Incluye **CLI**, **API REST** (FastAPI) y **front web** (Vite + React 19 + Tailwind v4).

> Why I built this: necesitaba encontrar materiales específicos en Marketplace
> (membranas de caucho, en mi caso) y el buscador nativo devolvía resultados
> tangenciales — match por texto, no por lo que el producto realmente *es*.
> Esta herramienta resuelve eso corriendo CLIP en local: el ranking lo decide
> la imagen, no el título que pusieron en el listing.
>
> — [Emanuel Cejas](https://emanuelcejas.vercel.app) · Senior Product Engineer

## Estructura

```
fb_marketplace_search/
├── apify_scraper.py        # Cliente Apify + normalización
├── similarity.py           # CLIP local (MPS / CUDA / CPU)
├── search.py               # CLI
├── plagiarism.py           # Detección de re-uso de imágenes (perceptual hash + CLIP)
├── embedding_cache.py      # Cache SQLite de embeddings
├── api/
│   ├── service.py          # Lógica compartida CLI + API
│   ├── plagiarism_service.py
│   └── server.py           # FastAPI app
├── web/                    # Frontend Vite + React 19 + Tailwind v4
├── scripts/dev.sh          # Backend + frontend en paralelo
├── docs/                   # Notas de investigación y diseño
├── output/                 # Generado en runtime (gitignored)
├── requirements.txt
├── .env.example
└── LICENSE
```

## Setup

### 1. Backend Python

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# editar .env con tu APIFY_TOKEN
```

Token Apify: <https://console.apify.com/account/integrations>

### 2. Frontend

```bash
cd web && npm install
```

### 3. Dev (los dos en paralelo)

```bash
./scripts/dev.sh
```

O manual, en dos terminales:

```bash
# backend
source .venv/bin/activate
uvicorn api.server:app --reload --port 8000

# frontend
cd web && npm run dev
```

Abrir <http://localhost:5173>.

## Modo CLI (sin front)

```bash
python search.py imagen.jpg
python search.py imagen.jpg --query "membrana caucho techo" --top 15
python search.py imagen.jpg --max-items 120 --workers 12
```

## Build prod (todo en un solo proceso)

```bash
cd web && npm run build && cd ..
uvicorn api.server:app --port 8000
# http://localhost:8000  — FastAPI sirve el build de Vite
```

## API REST

### `POST /api/search`

Multipart:

| Campo | Tipo | Default |
|-------|------|---------|
| `image` | File | (requerido) |
| `query` | string | `membrana caucho` |
| `max_items` | int | 60 |
| `top` | int | 12 |

Response:

```json
{
  "search_id": "uuid",
  "query": "membrana caucho",
  "total_listings": 80,
  "scored_listings": 76,
  "results": [
    {
      "rank": 1,
      "score": 0.83,
      "title": "Membrana líquida caucho 20kg",
      "price": "$24.500",
      "currency": "ARS",
      "location": "Avellaneda, BA",
      "url": "https://www.facebook.com/marketplace/item/...",
      "thumbnail": "uuid/00.jpg",
      "description": "...",
      "listing_id": "..."
    }
  ]
}
```

### `GET /thumbnails/<search_id>/<index>.jpg`

Sirve los thumbnails generados.

### `GET /api/health`

Verifica estado y si hay `APIFY_TOKEN` cargado.

## Stack técnico

| Capa | Tooling |
|------|---------|
| Scraping | Apify (`apify/facebook-marketplace-scraper`) |
| Vision | open_clip ViT-B-32 laion2b — auto MPS / CUDA / CPU |
| API | FastAPI + Uvicorn |
| Front | Vite 5 + React 19 + TypeScript |
| Estilo | Tailwind CSS v4 (CSS-first, `@theme`) |
| Motion | Framer Motion 11 |
| Upload | react-dropzone |

## Diseño del front

- Dark industrial con acento lima (`oklch` ≈ `#d4ff4f`)
- Tipografía: Instrument Serif (display) + Inter (body) + JetBrains Mono (datos)
- Layout editorial: hero magazine, dropzone + controles, grid fluido
- Motion: Framer Motion con easing expo, stagger en grid
- Estados: idle / loading (stages rotativos + skeleton) / error / success
- Sort: similitud, precio asc, precio desc

## Decisiones técnicas

- **CLIP local, no API**: corriendo en MPS (M-series) una búsqueda completa
  toma ~5–10s de embedding. Sin costo por query, sin enviar imágenes a un
  tercero, y permite cachear embeddings agresivamente.
- **Apify para scraping**: FB endurece muchísimo el anti-bot en Marketplace.
  Mantener un scraper propio es un trabajo a tiempo completo. Apify lo
  resuelve por ~$0.10–0.30 USD por corrida de 80 listings — razonable para uso
  personal o auditoría puntual.
- **El cliente Apify manda un superset de keys** (`query`, `keyword`,
  `searchQueries`, `latitude`, …) para tolerar cambios de schema entre actores.
  Ver `APIFY_ACTOR_ID` en `.env.example` para alternativas.
- **Cache de embeddings en SQLite**: re-rankings sucesivos sobre la misma
  corrida son instantáneos.

## Tips de búsqueda

- Score > 0.7 → match visual fuerte (mismo producto / muy similar)
- Score 0.5–0.7 → zona gris (probable mismo tipo pero variante)
- Score < 0.5 → generalmente otra cosa
- Si vienen pocos resultados, subir `max_items` o cambiar keyword
- Imágenes nítidas con fondo simple dan mejores embeddings

## Costos

- Apify: ~$0.10–0.30 USD por corrida de 80 listings
- CLIP: gratis, local. ~5–10s en Apple Silicon vía MPS
- Total por búsqueda: ~30–60s end-to-end

## Estado

Funcionando end-to-end (CLI + API + web). Sin tests automatizados todavía —
proyecto personal en uso real.

## Licencia

[MIT](LICENSE) · © 2026 Emanuel Cejas
