"""Redacted JSON and XSS-escaped HTML report exporters."""

from __future__ import annotations

import html

from jsleak_core.models import Category, ScanResult


def export_json(result: ScanResult, *, indent: int = 2) -> str:
    """Serialize a ScanResult to redacted JSON."""
    return result.model_dump_json(indent=indent)


def _badge_class(category: Category) -> str:
    if category == Category.LIKELY_SENSITIVE:
        return "badge-danger"
    if category == Category.REVIEW_NEEDED:
        return "badge-warn"
    return "badge-info"


def _esc(value: object) -> str:
    return html.escape(str(value), quote=True)


def export_html(result: ScanResult) -> str:
    """Render a standalone, XSS-escaped HTML report from a ScanResult."""
    esc = _esc

    finding_rows: list[str] = []
    for f in result.findings:
        badge = _badge_class(f.category)
        finding_rows.append(
            "<tr>"
            f"<td><span class='badge {badge}'>{esc(f.category.value)}</span></td>"
            f"<td><strong>{esc(f.title)}</strong><br><small>{esc(f.rule_id)}</small></td>"
            f"<td><code>{esc(f.source_file)}:{f.line}:{f.column}</code></td>"
            f"<td><code>{esc(f.redacted_match)}</code> (len={f.secret_length}, H={f.entropy})</td>"
            f"<td><pre class='ctx'>{esc(f.redacted_context)}</pre></td>"
            "</tr>"
        )

    asset_rows: list[str] = []
    for a in result.assets:
        asset_rows.append(
            "<tr>"
            f"<td><span class='badge badge-info'>{esc(a.asset_type.value)}</span></td>"
            f"<td><code>{esc(a.value)}</code></td>"
            f"<td><code>{esc(a.source_file)}:{a.line}</code></td>"
            f"<td>{esc(a.parser_method)}</td>"
            "</tr>"
        )

    findings_html = (
        "\n".join(finding_rows)
        if finding_rows
        else "<tr><td colspan='5'>No findings detected.</td></tr>"
    )
    assets_html = (
        "\n".join(asset_rows)
        if asset_rows
        else "<tr><td colspan='4'>No attack-surface assets extracted.</td></tr>"
    )

    s = result.summary
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>JSLeak Hunter Report — {esc(result.target)}</title>
  <style>
    body {{
      font-family: system-ui, -apple-system, sans-serif;
      margin: 2rem; background: #0b0f17; color: #e2e8f0;
    }}
    h1, h2 {{ color: #f8fafc; }}
    .meta {{ color: #94a3b8; margin-bottom: 1.5rem; }}
    .grid {{
      display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 1rem; margin-bottom: 2rem;
    }}
    .card {{
      background: #111827; border: 1px solid #1f2937;
      border-radius: 8px; padding: 1rem;
    }}
    .card .num {{ font-size: 1.75rem; font-weight: 700; color: #38bdf8; }}
    table {{
      width: 100%; border-collapse: collapse; margin-bottom: 2rem; background: #111827;
    }}
    th, td {{
      border: 1px solid #1f2937; padding: 0.65rem; text-align: left;
      vertical-align: top; font-size: 0.9rem;
    }}
    th {{ background: #1e293b; color: #f1f5f9; }}
    code, pre {{
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.82rem;
    }}
    .ctx {{ margin: 0; white-space: pre-wrap; word-break: break-all; color: #cbd5e1; }}
    .badge {{
      display: inline-block; padding: 0.2rem 0.5rem; border-radius: 4px;
      font-size: 0.75rem; font-weight: 600;
    }}
    .badge-danger {{ background: #7f1d1d; color: #fecaca; }}
    .badge-warn {{ background: #78350f; color: #fde68a; }}
    .badge-info {{ background: #1e3a8a; color: #bfdbfe; }}
  </style>
</head>
<body>
  <h1>JSLeak Hunter — Redacted Security Report</h1>
  <p class="meta">
    Target: <code>{esc(result.target)}</code> |
    Mode: <code>{esc(result.mode)}</code> |
    Scan ID: <code>{esc(result.scan_id)}</code> |
    Generated: <code>{esc(result.created_at.isoformat())}</code>
  </p>
  <div class="grid">
    <div class="card"><div>Unique Files</div><div class="num">{s.unique_files}</div></div>
    <div class="card">
      <div>Duplicates Skipped</div><div class="num">{s.skipped_duplicates}</div>
    </div>
    <div class="card"><div>Extracted Assets</div><div class="num">{s.total_assets}</div></div>
    <div class="card">
      <div>Likely Sensitive</div><div class="num">{s.likely_sensitive_count}</div>
    </div>
    <div class="card"><div>Review Needed</div><div class="num">{s.review_needed_count}</div></div>
  </div>
  <h2>Redacted Findings</h2>
  <table>
    <thead>
      <tr>
        <th>Category</th><th>Rule</th><th>Location</th>
        <th>Redacted Match</th><th>Redacted Context</th>
      </tr>
    </thead>
    <tbody>
      {findings_html}
    </tbody>
  </table>
  <h2>Extracted Attack Surface</h2>
  <table>
    <thead>
      <tr><th>Type</th><th>Value</th><th>Location</th><th>Parser</th></tr>
    </thead>
    <tbody>
      {assets_html}
    </tbody>
  </table>
</body>
</html>
"""
