"""Tests for redacted JSON and XSS-escaped HTML reporters."""

from pathlib import Path

from jsleak_core.models import AssetType, ExtractedAsset, ScanResult
from jsleak_core.reporter import export_html, export_json
from jsleak_core.scanner import scan_local


def test_html_report_escapes_xss_payloads() -> None:
    xss_target = '<script>alert("xss")</script>'
    result = ScanResult(
        target=xss_target,
        assets=[
            ExtractedAsset(
                asset_type=AssetType.API_ROUTE,
                value="/api/test?q=<img src=x onerror=alert(1)>",
                source_file="evil<script>.js",
                line=1,
            )
        ],
    )
    rendered = export_html(result)
    assert "<script>alert" not in rendered
    assert "<img src=x" not in rendered
    assert "&lt;script&gt;alert" in rendered


def test_reports_never_contain_raw_secrets() -> None:
    fixtures_dir = Path(__file__).resolve().parents[3] / "examples" / "fixtures"
    result = scan_local(fixtures_dir)
    json_str = export_json(result)
    html_str = export_html(result)

    for raw in [
        "AKIAIOSFODNN7EXAMPLE",
        "sk_test_51TestSyntheticKeyValue9876543210abc",
        "ghp_SyntheticTestTokenValue1234567890abcd",
        "whsec_9fK2mP8qR4vW7xZ1nB5cL3jH6tY0dA2e",
    ]:
        assert raw not in json_str
        assert raw not in html_str
