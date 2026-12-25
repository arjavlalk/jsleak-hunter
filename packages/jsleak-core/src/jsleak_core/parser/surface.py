"""AST-based JavaScript attack-surface extractor with conservative regex fallback."""

from __future__ import annotations

import re
from urllib.parse import urlparse

import tree_sitter_javascript as tsjs
from tree_sitter import Language, Node, Parser

from jsleak_core.models import AssetType, ExtractedAsset

_JS_LANGUAGE = Language(tsjs.language())

_URL_RE = re.compile(r"""(?:https?|wss?)://[^\s"'`<>()\\,;]+""", re.IGNORECASE)
_SOURCE_MAP_RE = re.compile(r"""[#@]\s*sourceMappingURL=([^\s*]+)""")
_API_ROUTE_LITERAL_RE = re.compile(
    r"""["'`](/(?:api|v\d+|graphql|internal|auth|oauth|admin|webhooks?)/[A-Za-z0-9_./:${}-]*)["'`]"""
)
_CALL_ROUTE_RE = re.compile(
    r"""\b(?:fetch|axios(?:\.(?:get|post|put|patch|delete|request))?|open)\s*\(\s*(?:["'`]([^"'`]+)["'`])"""
)

_HTTP_CLIENT_FUNCS = frozenset({"fetch"})
_AXIOS_METHODS = frozenset({"get", "post", "put", "patch", "delete", "head", "options", "request"})


def _make_parser() -> Parser:
    return Parser(_JS_LANGUAGE)


def _line_context(lines: list[str], line_no: int, max_len: int = 160) -> str:
    if 1 <= line_no <= len(lines):
        snippet = lines[line_no - 1].strip()
        if len(snippet) > max_len:
            return f"{snippet[: max_len - 3]}..."
        return snippet
    return ""


def _unquote(text: str) -> str:
    if len(text) >= 2 and text[0] in {"'", '"', "`"} and text[-1] == text[0]:
        return text[1:-1]
    return text


def _is_candidate_route(value: str) -> bool:
    if not value or len(value) > 300:
        return False
    if value.startswith(("http://", "https://", "ws://", "wss://")):
        return True
    if value.startswith("/") and not value.startswith("//"):
        # Avoid trivial single slash or obvious static image extensions
        if len(value) < 2:
            return False
        lowered = value.lower()
        return not lowered.endswith(
            (".png", ".jpg", ".jpeg", ".gif", ".svg", ".css", ".woff2", ".ico")
        )
    return False


def _add_asset(
    assets: list[ExtractedAsset],
    seen: set[tuple[AssetType, str, int]],
    asset_type: AssetType,
    value: str,
    source_file: str,
    line: int,
    column: int,
    lines: list[str],
    parser_method: str,
) -> None:
    cleaned = value.strip().rstrip(".,;)")
    if not cleaned:
        return
    key = (asset_type, cleaned, line)
    if key in seen:
        return
    seen.add(key)
    assets.append(
        ExtractedAsset(
            asset_type=asset_type,
            value=cleaned,
            source_file=source_file,
            line=line,
            column=column,
            context=_line_context(lines, line),
            parser_method=parser_method,
        )
    )


def _record_url_and_domain(
    assets: list[ExtractedAsset],
    seen: set[tuple[AssetType, str, int]],
    url_str: str,
    source_file: str,
    line: int,
    column: int,
    lines: list[str],
    parser_method: str,
) -> None:
    _add_asset(
        assets, seen, AssetType.URL, url_str, source_file, line, column, lines, parser_method
    )
    parsed = urlparse(url_str)
    if parsed.hostname:
        _add_asset(
            assets,
            seen,
            AssetType.DOMAIN,
            parsed.hostname.lower(),
            source_file,
            line,
            column,
            lines,
            parser_method,
        )


def _extract_call_target_strings(node: Node, source_bytes: bytes) -> list[tuple[str, int, int]]:
    """Extract string/template arguments from fetch/axios/xhr.open calls."""
    results: list[tuple[str, int, int]] = []
    func_node = node.child_by_field_name("function")
    args_node = node.child_by_field_name("arguments")
    if func_node is None or args_node is None:
        return results

    func_text = source_bytes[func_node.start_byte : func_node.end_byte].decode(
        "utf-8", errors="replace"
    )
    is_http_call = (
        func_text in _HTTP_CLIENT_FUNCS
        or func_text == "axios"
        or (func_text.startswith("axios.") and func_text.split(".", 1)[1] in _AXIOS_METHODS)
    )
    arg_index = 0
    if func_text.endswith(".open"):
        # XMLHttpRequest.open(method, url)
        is_http_call = True
        arg_index = 1

    if not is_http_call:
        return results

    named_args = [c for c in args_node.named_children if c.type != "comment"]
    if arg_index >= len(named_args):
        return results

    target_arg = named_args[arg_index]
    if target_arg.type in {"string", "template_string"}:
        raw = source_bytes[target_arg.start_byte : target_arg.end_byte].decode(
            "utf-8", errors="replace"
        )
        val = _unquote(raw)
        if _is_candidate_route(val):
            results.append((val, target_arg.start_point[0] + 1, target_arg.start_point[1] + 1))

    return results


def parse_js_surface(content: str, source_file: str) -> list[ExtractedAsset]:
    """Parse JS with tree-sitter AST and fall back conservatively on syntax errors."""
    assets: list[ExtractedAsset] = []
    seen: set[tuple[AssetType, str, int]] = set()
    lines = content.splitlines()
    source_bytes = content.encode("utf-8", errors="replace")

    parser = _make_parser()
    tree = parser.parse(source_bytes)
    root = tree.root_node

    # Iterative DFS over AST nodes
    stack: list[Node] = [root]
    while stack:
        node = stack.pop()
        node_type = node.type

        if node_type == "comment":
            text = source_bytes[node.start_byte : node.end_byte].decode("utf-8", errors="replace")
            for match in _SOURCE_MAP_RE.finditer(text):
                _add_asset(
                    assets,
                    seen,
                    AssetType.SOURCE_MAP,
                    match.group(1),
                    source_file,
                    node.start_point[0] + 1,
                    node.start_point[1] + 1,
                    lines,
                    "ast",
                )

        elif node_type == "call_expression":
            for val, ln, col in _extract_call_target_strings(node, source_bytes):
                if val.startswith(("http://", "https://", "ws://", "wss://")):
                    _record_url_and_domain(assets, seen, val, source_file, ln, col, lines, "ast")
                else:
                    _add_asset(
                        assets, seen, AssetType.API_ROUTE, val, source_file, ln, col, lines, "ast"
                    )

        elif node_type in {"string", "template_string"}:
            raw = source_bytes[node.start_byte : node.end_byte].decode("utf-8", errors="replace")
            val = _unquote(raw)
            ln = node.start_point[0] + 1
            col = node.start_point[1] + 1

            for url_match in _URL_RE.finditer(val):
                _record_url_and_domain(
                    assets, seen, url_match.group(0), source_file, ln, col, lines, "ast"
                )

            if val.startswith(("/api/", "/v1/", "/v2/", "/v3/", "/graphql", "/internal/")):
                _add_asset(
                    assets, seen, AssetType.API_ROUTE, val, source_file, ln, col, lines, "ast"
                )

        # Push children in reverse order for natural top-down traversal
        for child in reversed(node.children):
            stack.append(child)

    # Conservative regex fallback when tree-sitter encounters syntax errors or malformed bundles
    if root.has_error:
        for line_idx, line_text in enumerate(lines, start=1):
            for sm_match in _SOURCE_MAP_RE.finditer(line_text):
                _add_asset(
                    assets,
                    seen,
                    AssetType.SOURCE_MAP,
                    sm_match.group(1),
                    source_file,
                    line_idx,
                    sm_match.start() + 1,
                    lines,
                    "regex-fallback",
                )
            for url_match in _URL_RE.finditer(line_text):
                _record_url_and_domain(
                    assets,
                    seen,
                    url_match.group(0),
                    source_file,
                    line_idx,
                    url_match.start() + 1,
                    lines,
                    "regex-fallback",
                )
            for route_match in _API_ROUTE_LITERAL_RE.finditer(line_text):
                _add_asset(
                    assets,
                    seen,
                    AssetType.API_ROUTE,
                    route_match.group(1),
                    source_file,
                    line_idx,
                    route_match.start() + 1,
                    lines,
                    "regex-fallback",
                )
            for call_match in _CALL_ROUTE_RE.finditer(line_text):
                val = call_match.group(1)
                if _is_candidate_route(val) and not val.startswith(
                    ("http://", "https://", "ws://", "wss://")
                ):
                    _add_asset(
                        assets,
                        seen,
                        AssetType.API_ROUTE,
                        val,
                        source_file,
                        line_idx,
                        call_match.start() + 1,
                        lines,
                        "regex-fallback",
                    )

    return assets
