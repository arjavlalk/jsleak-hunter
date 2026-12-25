"""High-level scan orchestration combining collection, parsing, and detection."""

from __future__ import annotations

from pathlib import Path

from jsleak_core.collector.local import DEFAULT_MAX_FILE_BYTES, CollectedFile, collect_local_files
from jsleak_core.detector.engine import detect_secrets
from jsleak_core.models import Category, ExtractedAsset, Finding, ScanResult, ScanSummary
from jsleak_core.parser.surface import parse_js_surface


def analyze_collected_files(
    files: list[CollectedFile],
    *,
    target: str,
    mode: str = "local",
    total_seen: int | None = None,
    skipped_duplicates: int = 0,
    skipped_oversized: int = 0,
    errors: list[str] | None = None,
    include_suppressed: bool = False,
) -> ScanResult:
    """Analyze a list of CollectedFile instances and return a complete ScanResult."""
    all_assets: list[ExtractedAsset] = []
    all_findings: list[Finding] = []

    for item in files:
        all_assets.extend(parse_js_surface(item.content, item.source.path))
        all_findings.extend(
            detect_secrets(
                item.content,
                item.source.path,
                include_suppressed=include_suppressed,
            )
        )

    active_findings = [f for f in all_findings if not f.suppressed]
    summary = ScanSummary(
        total_files=total_seen if total_seen is not None else len(files),
        unique_files=len(files),
        skipped_duplicates=skipped_duplicates,
        skipped_oversized=skipped_oversized,
        total_assets=len(all_assets),
        total_findings=len(active_findings),
        likely_sensitive_count=sum(
            1 for f in active_findings if f.category == Category.LIKELY_SENSITIVE
        ),
        review_needed_count=sum(
            1 for f in active_findings if f.category == Category.REVIEW_NEEDED
        ),
        informational_count=sum(
            1 for f in active_findings if f.category == Category.INFORMATIONAL
        ),
    )

    return ScanResult(
        target=target,
        mode=mode,
        files=[f.source for f in files],
        assets=all_assets,
        findings=all_findings,
        summary=summary,
        errors=list(errors or []),
    )


def scan_local(
    target: str | Path,
    *,
    max_file_bytes: int = DEFAULT_MAX_FILE_BYTES,
    include_suppressed: bool = False,
) -> ScanResult:
    """Collect and analyze local JavaScript files from a path."""
    collected = collect_local_files(target, max_file_bytes=max_file_bytes)
    return analyze_collected_files(
        collected.files,
        target=str(target),
        mode="local",
        total_seen=collected.total_seen,
        skipped_duplicates=collected.skipped_duplicates,
        skipped_oversized=collected.skipped_oversized,
        errors=collected.errors,
        include_suppressed=include_suppressed,
    )
