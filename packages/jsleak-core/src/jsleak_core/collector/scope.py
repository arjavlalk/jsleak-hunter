"""Scope enforcement, SSRF/DNS-rebinding IP blocking, and robots.txt checks."""

from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

from jsleak_core.models import ScopeConfig


def is_ip_blocked(ip_str: str) -> bool:
    """Return True if the IP is private, loopback, link-local, metadata, or reserved."""
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True

    if (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    ):
        return True

    # Explicit cloud metadata range guard (169.254.0.0/16)
    return ip.version == 4 and ip in ipaddress.IPv4Network("169.254.0.0/16")


def resolve_and_check_host(hostname: str) -> tuple[bool, str | None]:
    """Resolve hostname via DNS and reject if any resolved IP is blocked."""
    try:
        # Check if hostname is already an IP literal
        ipaddress.ip_address(hostname)
        if is_ip_blocked(hostname):
            return False, f"Blocked IP literal target: {hostname}"
        return True, None
    except ValueError:
        pass

    try:
        addr_info = socket.getaddrinfo(hostname, None, proto=socket.IPPROTO_TCP)
    except socket.gaierror as exc:
        return False, f"DNS resolution failed for {hostname}: {exc}"

    if not addr_info:
        return False, f"No DNS records returned for {hostname}"

    for entry in addr_info:
        sockaddr = entry[4]
        ip_str = str(sockaddr[0])
        if is_ip_blocked(ip_str):
            return False, f"Hostname {hostname} resolved to blocked IP {ip_str}"

    return True, None


def validate_target_url(
    url: str,
    scope: ScopeConfig,
    *,
    resolve_dns: bool = True,
) -> tuple[bool, str | None]:
    """Validate that a URL is within ScopeConfig allowlists and not an SSRF target."""
    if not scope.allowed_hosts:
        return False, "ScopeConfig.allowed_hosts must not be empty"

    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        return False, f"Unsupported URL scheme: {parsed.scheme}"

    hostname = (parsed.hostname or "").lower()
    if not hostname:
        return False, "URL is missing a hostname"

    if hostname not in scope.allowed_hosts:
        return False, f"Host '{hostname}' is not in allowed_hosts"

    path = parsed.path or "/"
    if not any(path.startswith(prefix) for prefix in scope.allowed_path_prefixes):
        return False, f"Path '{path}' does not match allowed_path_prefixes"

    if resolve_dns:
        return resolve_and_check_host(hostname)

    return True, None


def is_allowed_by_robots(url: str, robots_txt_body: str, user_agent: str = "JSLeakHunter") -> bool:
    """Evaluate robots.txt rules against a target URL."""
    parser = RobotFileParser()
    parser.parse(robots_txt_body.splitlines())
    return parser.can_fetch(user_agent, url)
