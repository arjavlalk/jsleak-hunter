"""Typer CLI for JSLeak Hunter."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated

import typer
from jsleak_core import __version__
from jsleak_core.models import AssetType, Category, ScanResult
from jsleak_core.reporter import export_html, export_json
from jsleak_core.scanner import scan_local
from rich.console import Console
from rich.table import Table

app = typer.Typer(
    name="jsleak",
    help="JSLeak Hunter — JavaScript attack-surface and secret-exposure analyzer.",
    no_args_is_help=True,
)
console = Console()

_SEVERITY_RANK: dict[Category, int] = {
    Category.INFORMATIONAL: 1,
    Category.REVIEW_NEEDED: 2,
    Category.LIKELY_SENSITIVE: 3,
}


def _should_fail(result: ScanResult, fail_on: Category | None) -> bool:
    if fail_on is None:
        return False
    threshold = _SEVERITY_RANK[fail_on]
    return any(
        not f.suppressed and _SEVERITY_RANK[f.category] >= threshold for f in result.findings
    )


def _render_summary(result: ScanResult) -> None:
    s = result.summary
    table = Table(title=f"JSLeak Hunter Scan Summary ({result.target})")
    table.add_column("Metric", style="cyan")
    table.add_column("Value", style="bold")
    table.add_row("Unique Files", str(s.unique_files))
    table.add_row("Skipped Duplicates", str(s.skipped_duplicates))
    table.add_row("Skipped Oversized", str(s.skipped_oversized))
    table.add_row("Extracted Assets", str(s.total_assets))
    table.add_row("Likely Sensitive", str(s.likely_sensitive_count))
    table.add_row("Review Needed", str(s.review_needed_count))
    table.add_row("Informational", str(s.informational_count))
    console.print(table)


@app.command()
def scan(
    target: Annotated[Path, typer.Argument(help="Local JS file or directory to scan.")],
    json_out: Annotated[
        Path | None, typer.Option("--json-out", help="Write redacted JSON.")
    ] = None,
    html_out: Annotated[Path | None, typer.Option("--html-out", help="Write HTML report.")] = None,
    fail_on: Annotated[
        Category | None,
        typer.Option("--fail-on", help="Exit non-zero if findings meet/exceed category."),
    ] = None,
    include_suppressed: Annotated[
        bool, typer.Option("--include-suppressed", help="Include suppressed public identifiers.")
    ] = False,
) -> None:
    """Scan local JavaScript files for attack-surface assets and secret exposures."""
    result = scan_local(target, include_suppressed=include_suppressed)
    _render_summary(result)

    if json_out is not None:
        json_out.parent.mkdir(parents=True, exist_ok=True)
        json_out.write_text(export_json(result), encoding="utf-8")
        console.print(f"[green]Wrote redacted JSON report:[/green] {json_out}")

    if html_out is not None:
        html_out.parent.mkdir(parents=True, exist_ok=True)
        html_out.write_text(export_html(result), encoding="utf-8")
        console.print(f"[green]Wrote HTML report:[/green] {html_out}")

    if result.errors:
        for err in result.errors:
            console.print(f"[red]Error:[/red] {err}")

    if _should_fail(result, fail_on):
        raise typer.Exit(code=2)


@app.command()
def routes(
    target: Annotated[Path, typer.Argument(help="Local JS file or directory to inspect.")],
    asset_type: Annotated[
        AssetType | None, typer.Option("--type", help="Filter by asset type.")
    ] = None,
) -> None:
    """List extracted URLs, API routes, domains, and source maps."""
    result = scan_local(target)
    filtered = [
        a for a in result.assets if asset_type is None or a.asset_type == asset_type
    ]
    table = Table(title=f"Extracted Attack Surface ({len(filtered)})")
    table.add_column("Type", style="cyan")
    table.add_column("Value")
    table.add_column("Location", style="dim")
    table.add_column("Parser", style="magenta")
    for asset in filtered:
        table.add_row(
            asset.asset_type.value,
            asset.value,
            f"{asset.source_file}:{asset.line}",
            asset.parser_method,
        )
    console.print(table)


@app.command()
def findings(
    target: Annotated[Path, typer.Argument(help="Local JS file or directory to inspect.")],
    category: Annotated[
        Category | None, typer.Option("--category", help="Filter by finding category.")
    ] = None,
    fail_on: Annotated[
        Category | None,
        typer.Option("--fail-on", help="Exit non-zero if findings meet/exceed category."),
    ] = None,
) -> None:
    """List redacted secret-exposure findings."""
    result = scan_local(target)
    filtered = [
        f
        for f in result.findings
        if not f.suppressed and (category is None or f.category == category)
    ]
    table = Table(title=f"Redacted Findings ({len(filtered)})")
    table.add_column("Category", style="red")
    table.add_column("Rule")
    table.add_column("Location", style="dim")
    table.add_column("Redacted Match", style="yellow")
    for f in filtered:
        table.add_row(
            f.category.value,
            f.rule_id,
            f"{f.source_file}:{f.line}",
            f.redacted_match,
        )
    console.print(table)
    if _should_fail(result, fail_on):
        raise typer.Exit(code=2)


@app.command()
def report(
    scan_json: Annotated[Path, typer.Argument(help="Path to a redacted ScanResult JSON file.")],
    html_out: Annotated[Path, typer.Option("--html-out", help="Output HTML report path.")],
) -> None:
    """Render an HTML report from an existing redacted JSON scan file."""
    raw = scan_json.read_text(encoding="utf-8")
    result = ScanResult.model_validate_json(raw)
    html_out.parent.mkdir(parents=True, exist_ok=True)
    html_out.write_text(export_html(result), encoding="utf-8")
    console.print(f"[green]Wrote HTML report:[/green] {html_out}")


@app.command()
def version() -> None:
    """Show JSLeak Hunter version."""
    console.print(f"jsleak-hunter {__version__}")


if __name__ == "__main__":
    app()
