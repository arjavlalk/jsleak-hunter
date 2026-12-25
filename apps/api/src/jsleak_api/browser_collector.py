"""Authorized Playwright browser collector gated behind ScopeConfig."""

from __future__ import annotations

import asyncio
import hashlib
from urllib.parse import urlparse

import httpx
from jsleak_core.collector.local import SUPPORTED_EXTENSIONS, CollectedFile
from jsleak_core.collector.scope import is_allowed_by_robots, validate_target_url
from jsleak_core.models import ScopeConfig, SourceFile
from playwright.async_api import Response, Route, async_playwright


async def collect_authorized_browser(
    url: str, scope: ScopeConfig
) -> tuple[list[CollectedFile], list[str]]:
    """Collect JS/source-map responses from an explicitly authorized URL using Playwright.

    Enforces ScopeConfig allowlists, private/metadata IP blocking, robots.txt,
    rate limits, timeouts, and per-file size caps. Never replays or validates
    discovered tokens.
    """
    errors: list[str] = []
    ok, reason = validate_target_url(url, scope, resolve_dns=True)
    if not ok:
        raise ValueError(reason or "Target URL failed scope validation")

    if scope.respect_robots_txt:
        parsed = urlparse(url)
        robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
        try:
            async with httpx.AsyncClient(timeout=5.0, follow_redirects=False) as client:
                r_resp = await client.get(robots_url)
                if r_resp.status_code == 200 and not is_allowed_by_robots(url, r_resp.text):
                    raise ValueError(f"Blocked by robots.txt at {robots_url}")
        except httpx.HTTPError:
            pass  # Missing/unreachable robots.txt is treated as no disallow rules

    collected: list[CollectedFile] = []
    seen_hashes: set[str] = set()
    min_interval = 1.0 / scope.rate_limit_rps
    pending_tasks: set[asyncio.Task[None]] = set()

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(ignore_https_errors=False)
        page = await context.new_page()

        async def handle_route(route: Route) -> None:
            req_url = route.request.url
            allowed, _ = validate_target_url(req_url, scope, resolve_dns=True)
            if not allowed:
                await route.abort()
                return
            await asyncio.sleep(min_interval)
            await route.continue_()

        await page.route("**/*", handle_route)

        async def handle_response(response: Response) -> None:
            resp_url = response.url
            status_code = response.status
            headers = response.headers
            content_type = str(headers.get("content-type", ""))

            path_lower = urlparse(resp_url).path.lower()
            is_js = (
                any(path_lower.endswith(ext) for ext in SUPPORTED_EXTENSIONS)
                or "javascript" in content_type.lower()
            )
            if not is_js or status_code >= 400:
                return

            try:
                body = await response.body()
            except Exception as exc:  # noqa: BLE001
                errors.append(f"Failed to read response body for {resp_url}: {exc}")
                return

            if len(body) > scope.max_file_bytes:
                errors.append(f"Skipped oversized response ({len(body)} bytes): {resp_url}")
                return

            sha256 = hashlib.sha256(body).hexdigest()
            if sha256 in seen_hashes:
                return
            seen_hashes.add(sha256)

            rel_path = urlparse(resp_url).path.lstrip("/") or "index.js"
            collected.append(
                CollectedFile(
                    source=SourceFile(
                        path=rel_path,
                        sha256=sha256,
                        size_bytes=len(body),
                        source_url=resp_url,
                        http_status=status_code,
                        content_type=content_type or None,
                    ),
                    content=body.decode("utf-8", errors="replace"),
                )
            )

        def on_response(response: Response) -> None:
            task = asyncio.create_task(handle_response(response))
            pending_tasks.add(task)
            task.add_done_callback(pending_tasks.discard)

        page.on("response", on_response)

        try:
            await page.goto(
                url,
                wait_until="networkidle",
                timeout=int(scope.timeout_seconds * 1000),
            )
            if pending_tasks:
                await asyncio.gather(*list(pending_tasks), return_exceptions=True)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"Browser navigation error: {exc}")
        finally:
            await context.close()
            await browser.close()

    return collected, errors
