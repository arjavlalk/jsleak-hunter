"""Tests for context-aware secret detection, suppression, and strict redaction."""

from pathlib import Path

from jsleak_core.detector.engine import detect_secrets
from jsleak_core.detector.redaction import redact_secret, shannon_entropy
from jsleak_core.scanner import scan_local


def test_redaction_never_exposes_raw_secret() -> None:
    raw = "sk_test_51TestSyntheticKeyValue9876543210abc"
    redacted = redact_secret(raw, prefix="sk_test_")
    assert raw not in redacted
    assert redacted.startswith("sk_test_****")
    assert len(redacted) < len(raw)


def test_shannon_entropy_distinguishes_random_vs_repetitive() -> None:
    assert shannon_entropy("aaaaaaaaaaaaaaaaaaaa") == 0.0
    assert shannon_entropy("whsec_9fK2mP8qR4vW7xZ1nB5cL3jH6tY0dA2e") > 4.0


def test_public_identifiers_are_suppressed() -> None:
    fixture = Path(__file__).resolve().parents[3] / "examples" / "fixtures" / "public-keys.js"
    content = fixture.read_text(encoding="utf-8")
    findings = detect_secrets(content, "public-keys.js")
    assert findings == []


def test_synthetic_secrets_detected_and_redacted() -> None:
    fixture = Path(__file__).resolve().parents[3] / "examples" / "fixtures" / "leaks-synthetic.js"
    content = fixture.read_text(encoding="utf-8")
    findings = detect_secrets(content, "leaks-synthetic.js")

    rule_ids = {f.rule_id for f in findings}
    assert "aws-access-key-id" in rule_ids
    assert "stripe-secret-key" in rule_ids
    assert "github-token" in rule_ids
    assert "stripe-webhook-secret" in rule_ids
    assert "bearer-jwt-literal" in rule_ids

    # Ensure raw values never appear in Finding fields
    raw_markers = [
        "AKIAIOSFODNN7EXAMPLE",
        "sk_test_51TestSyntheticKeyValue9876543210abc",
        "ghp_SyntheticTestTokenValue1234567890abcd",
        "whsec_9fK2mP8qR4vW7xZ1nB5cL3jH6tY0dA2e",
    ]
    for f in findings:
        dumped = f.model_dump_json()
        for raw in raw_markers:
            assert raw not in dumped


def test_scan_local_end_to_end_on_fixtures() -> None:
    fixtures_dir = Path(__file__).resolve().parents[3] / "examples" / "fixtures"
    result = scan_local(fixtures_dir)
    assert result.summary.skipped_duplicates >= 1
    assert result.summary.total_assets >= 4
    assert result.summary.likely_sensitive_count >= 4
