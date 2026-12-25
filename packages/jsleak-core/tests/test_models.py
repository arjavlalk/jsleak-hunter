"""Tests for jsleak_core Pydantic v2 models."""

import pytest
from jsleak_core.models import (
    AssetType,
    Category,
    Confidence,
    ExtractedAsset,
    Finding,
    ScanResult,
    ScopeConfig,
    SourceFile,
)
from pydantic import ValidationError


def test_source_file_validates_sha256() -> None:
    digest = "A" * 64
    sf = SourceFile(path="dist/app.js", sha256=digest, size_bytes=1024)
    assert sf.sha256 == "a" * 64

    with pytest.raises(ValidationError):
        SourceFile(path="dist/app.js", sha256="not-a-hex-digest", size_bytes=1024)


def test_finding_and_scan_result_roundtrip() -> None:
    finding = Finding(
        rule_id="generic-bearer-token",
        title="Hardcoded Bearer Token",
        category=Category.LIKELY_SENSITIVE,
        confidence=Confidence.HIGH,
        source_file="src/api.js",
        line=12,
        column=5,
        redacted_match="sk_live_****90ab",
        redacted_context='const key = "sk_live_****90ab";',
        prefix="sk_live_",
        secret_length=24,
        entropy=4.1,
    )
    asset = ExtractedAsset(
        asset_type=AssetType.API_ROUTE,
        value="/api/v1/users",
        source_file="src/api.js",
        line=8,
        column=10,
        context='fetch("/api/v1/users")',
    )
    result = ScanResult(
        target="./examples/fixtures",
        assets=[asset],
        findings=[finding],
    )
    serialized = result.model_dump_json()
    restored = ScanResult.model_validate_json(serialized)
    assert restored.findings[0].category == Category.LIKELY_SENSITIVE
    assert restored.assets[0].asset_type == AssetType.API_ROUTE


def test_scope_config_normalization() -> None:
    cfg = ScopeConfig(
        allowed_hosts=[" App.Example.Test ", ""],
        allowed_path_prefixes=["api", "/admin"],
    )
    assert cfg.allowed_hosts == ["app.example.test"]
    assert cfg.allowed_path_prefixes == ["/api", "/admin"]
