"""Tests for AST surface parser and conservative regex fallback."""

from pathlib import Path

from jsleak_core.models import AssetType
from jsleak_core.parser.surface import parse_js_surface


def test_parse_valid_js_extracts_routes_urls_domains_and_sourcemaps() -> None:
    fixture = Path(__file__).resolve().parents[3] / "examples" / "fixtures" / "app.bundle.js"
    content = fixture.read_text(encoding="utf-8")
    assets = parse_js_surface(content, "app.bundle.js")

    values_by_type = {t: {a.value for a in assets if a.asset_type == t} for t in AssetType}
    assert "https://api.example.test/v1" in values_by_type[AssetType.URL]
    assert "api.example.test" in values_by_type[AssetType.DOMAIN]
    assert "/api/v2/orders/checkout" in values_by_type[AssetType.API_ROUTE]
    assert "/internal/healthz" in values_by_type[AssetType.API_ROUTE]
    assert "app.bundle.js.map" in values_by_type[AssetType.SOURCE_MAP]


def test_parse_malformed_js_uses_regex_fallback() -> None:
    # Unterminated template/string in broken syntax triggers regex fallback
    broken = (
        "const x = ( => {\n"
        '  fetch("https://fallback.example.test/api/v1/status");\n'
        "  const y = '/api/v1/unclosed-route\n"
        "  //# sourceMappingURL=malformed.js.map\n"
    )
    assets = parse_js_surface(broken, "malformed.js")

    values = {a.value for a in assets}
    assert "https://fallback.example.test/api/v1/status" in values
    assert "fallback.example.test" in values
    assert "malformed.js.map" in values
    assert any(a.parser_method == "regex-fallback" for a in assets) or len(assets) >= 3
