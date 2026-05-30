"""CLI: buscar en FB Marketplace por imagen + keyword y rankear por similitud visual.

Uso:
    python search.py imagen.jpg
    python search.py imagen.jpg --query "membrana caucho techo" --top 10
    python search.py imagen.jpg --max-items 60 --output ./resultados
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from rich.console import Console
from rich.progress import Progress, SpinnerColumn, TextColumn, BarColumn, TimeElapsedColumn
from rich.table import Table

from api.service import run_search


console = Console()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Busca en FB Marketplace items similares a una imagen.")
    parser.add_argument("image", help="Ruta a la imagen de referencia")
    parser.add_argument("--query", default="membrana caucho", help="Keyword de busqueda en Marketplace")
    parser.add_argument("--top", type=int, default=10, help="Cantidad de resultados a retornar")
    parser.add_argument("--max-items", type=int, default=80, help="Max listings a traer de Apify")
    parser.add_argument("--output", type=Path, default=Path("./output"), help="Directorio de salida")
    parser.add_argument("--workers", type=int, default=8, help="Threads paralelos")
    return parser.parse_args()


class ProgressReporter:
    def __init__(self, console: Console):
        self.console = console
        self.progress: Progress | None = None
        self.task_id = None

    def __call__(self, event: str, payload: dict):
        if event == "query_embedding_start":
            self.console.print("[cyan]Embedding de imagen de referencia con CLIP...[/cyan]")
        elif event == "scraping_start":
            self.console.print(f"[cyan]Scrapeando Apify[/cyan] (query='{payload['query']}', max={payload['max_items']})")
        elif event == "scraping_done":
            self.console.print(f"Recibidos [bold]{payload['count']}[/bold] listings")
        elif event == "embedding_progress" and self.progress is None and payload["total"] > 0:
            self.progress = Progress(
                SpinnerColumn(),
                TextColumn("[progress.description]{task.description}"),
                BarColumn(),
                TextColumn("{task.completed}/{task.total}"),
                TimeElapsedColumn(),
                console=self.console,
            )
            self.progress.start()
            self.task_id = self.progress.add_task("Embedding imagenes", total=payload["total"])
            self.progress.update(self.task_id, completed=payload["processed"])
        elif event == "embedding_progress" and self.progress:
            self.progress.update(self.task_id, completed=payload["processed"])
        elif event == "done" and self.progress:
            self.progress.stop()


def main() -> int:
    load_dotenv()
    args = parse_args()

    image_path = Path(args.image)
    if not image_path.exists():
        console.print(f"[red]No existe la imagen:[/red] {image_path}")
        return 1
    if not os.getenv("APIFY_TOKEN"):
        console.print("[red]Falta APIFY_TOKEN[/red] (copia .env.example a .env y completalo)")
        return 1

    console.rule(f"[bold cyan]Busqueda: '{args.query}'")
    console.print(f"Imagen de referencia: [yellow]{image_path}[/yellow]")

    latitude = float(os.getenv("FB_LATITUDE", "-34.6037"))
    longitude = float(os.getenv("FB_LONGITUDE", "-58.3816"))
    radius_km = int(os.getenv("FB_RADIUS_KM", "100"))

    reporter = ProgressReporter(console)
    payload = run_search(
        image_path=image_path,
        query=args.query,
        max_items=args.max_items,
        top=args.top,
        latitude=latitude,
        longitude=longitude,
        radius_km=radius_km,
        workers=args.workers,
        output_dir=args.output,
        progress_cb=reporter,
    )

    results = payload["results"]
    if not results:
        console.print("[yellow]Sin resultados[/yellow]")
        return 0

    json_path = args.output / "results.json"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    table = Table(title=f"Top {len(results)} similares", show_lines=False)
    table.add_column("#", justify="right", style="cyan")
    table.add_column("Score", justify="right", style="green")
    table.add_column("Titulo", style="white")
    table.add_column("Precio", style="yellow")
    table.add_column("Ubicacion", style="magenta")

    for r in results:
        title = (r["title"] or "")[:60]
        price = r["price"] or "-"
        location = (r["location"] or "-")[:30]
        table.add_row(str(r["rank"]), f"{r['score']:.3f}", title, price, location)

    console.print(table)
    console.print(f"\n[bold green]JSON:[/bold green] {json_path}")
    console.print(f"[bold green]Thumbnails:[/bold green] {args.output / 'searches' / payload['search_id']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
