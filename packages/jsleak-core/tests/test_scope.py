"""Tests for ScopeConfig enforcement, SSRF/DNS-rebinding blocking, and robots.txt."""

from jsleak_core.collector.scope import (
    is_allowed_by_robots,
    is_ip_blocked,
    validate_target_url,
)
from jsleak_core.models import ScopeConfig


def test_blocks_private_loopback_and_metadata_ips() -> None:
    assert is_ip_blocked("127.0.0.1") is True
    assert is_ip_blocked("10.0.0.5") is True
    assert is_ip_blocked("172.16.0.1") is True
    assert is_ip_blocked("192.168.1.10") is True
    assert is_ip_blocked("169.254.169.254") is True
    assert is_ip_blocked("::1") is True
    assert is_ip_blocked("93.184.216.34") is False


def test_validate_target_url_enforces_allowlist_and_prefixes() -> None:
    scope = ScopeConfig(
        allowed_hosts=["app.example.test"],
        allowed_path_prefixes=["/app"],
    )
    ok, reason = validate_target_url(
        "https://app.example.test/app/main.js", scope, resolve_dns=False
    )
    assert ok is True
    assert reason is None

    bad_host, _ = validate_target_url(
        "https://evil.example.test/app/main.js", scope, resolve_dns=False
    )
    assert bad_host is False

    bad_path, _ = validate_target_url(
        "https://app.example.test/admin/secret.js", scope, resolve_dns=False
    )
    assert bad_path is False


def test_validate_target_url_blocks_metadata_ip_even_if_allowlisted() -> None:
    scope = ScopeConfig(allowed_hosts=["169.254.169.254"])
    ok, reason = validate_target_url(
        "http://169.254.169.254/latest/meta-data/", scope, resolve_dns=True
    )
    assert ok is False
    assert reason is not None


def test_robots_txt_enforcement() -> None:
    robots = "User-agent: *\nDisallow: /private/\nAllow: /public/\n"
    assert is_allowed_by_robots("https://app.example.test/public/app.js", robots) is True
    assert is_allowed_by_robots("https://app.example.test/private/admin.js", robots) is False
