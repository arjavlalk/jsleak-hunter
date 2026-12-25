"""FastAPI application for JSLeak Hunter."""

from __future__ import annotations

import hashlib
import hmac
import logging
from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    HTTPException,
    Request,
    Response,
    UploadFile,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from jsleak_core import __version__
from jsleak_core.collector.local import SUPPORTED_EXTENSIONS, CollectedFile
from jsleak_core.models import ScanResult, ScopeConfig, SourceFile
from jsleak_core.reporter import export_html, export_json
from jsleak_core.scanner import analyze_collected_files
from pydantic import BaseModel, Field
from sqlalchemy import delete, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from jsleak_api.browser_collector import collect_authorized_browser
from jsleak_api.config import get_settings
from jsleak_api.db import ScanRecord, get_session, init_db

logger = logging.getLogger("jsleak_api")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    await init_db()
    yield


app = FastAPI(
    title="JSLeak Hunter API",
    version=__version__,
    description="JavaScript attack-surface and redacted secret-exposure analysis API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-API-Key"],
)


@app.middleware("http")
async def enforce_api_key_and_headers(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    if (
        settings.api_key
        and request.method != "OPTIONS"
        and request.url.path.startswith("/api/v1")
    ):
        provided = request.headers.get("x-api-key", "")
        if not hmac.compare_digest(provided, settings.api_key):
            return JSONResponse(
                status_code=status.HTTP_401_UNAUTHORIZED,
                content={"detail": "Unauthorized"},
            )

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


class ScanListItem(BaseModel):
    """Lightweight scan summary for listing endpoints."""

    scan_id: str
    target: str
    mode: str
    created_at: str
    unique_files: int
    total_assets: int
    total_findings: int
    likely_sensitive_count: int
    review_needed_count: int


class SnippetScanRequest(BaseModel):
    """Request payload for scanning a single pasted JS snippet."""

    filename: str = Field(default="snippet.js", min_length=1, max_length=200)
    content: str = Field(..., min_length=1, max_length=2_000_000)
    include_suppressed: bool = False


class BrowserScanRequest(BaseModel):
    """Request payload for an authorized browser scan."""

    url: str = Field(..., min_length=1, max_length=2048)
    allowed_hosts: list[str] = Field(..., min_length=1)
    allowed_path_prefixes: list[str] = Field(default_factory=lambda: ["/"])
    respect_robots_txt: bool = True
    max_pages: int = Field(default=10, ge=1, le=50)
    include_suppressed: bool = False


async def _persist_scan(session: AsyncSession, result: ScanResult) -> ScanResult:
    record = ScanRecord(
        id=str(result.scan_id),
        target=result.target[:512],
        mode=result.mode,
        created_at=result.created_at,
        unique_files=result.summary.unique_files,
        total_assets=result.summary.total_assets,
        total_findings=result.summary.total_findings,
        likely_sensitive_count=result.summary.likely_sensitive_count,
        review_needed_count=result.summary.review_needed_count,
        result_json=export_json(result, indent=0),
    )
    session.add(record)
    await session.commit()
    logger.info(
        "scan_persisted scan_id=%s mode=%s files=%d assets=%d findings=%d",
        record.id,
        record.mode,
        record.unique_files,
        record.total_assets,
        record.total_findings,
    )
    return result


@app.get("/healthz")
async def healthz() -> dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok", "version": __version__}


@app.get("/api/v1/scans", response_model=list[ScanListItem])
async def list_scans(
    session: Annotated[AsyncSession, Depends(get_session)],
    limit: int = 25,
) -> list[ScanListItem]:
    """List recent scans ordered by newest first."""
    capped_limit = max(1, min(limit, 100))
    stmt = select(ScanRecord).order_by(desc(ScanRecord.created_at)).limit(capped_limit)
    rows = (await session.execute(stmt)).scalars().all()
    return [
        ScanListItem(
            scan_id=r.id,
            target=r.target,
            mode=r.mode,
            created_at=r.created_at.isoformat(),
            unique_files=r.unique_files,
            total_assets=r.total_assets,
            total_findings=r.total_findings,
            likely_sensitive_count=r.likely_sensitive_count,
            review_needed_count=r.review_needed_count,
        )
        for r in rows
    ]


@app.get("/api/v1/scans/{scan_id}", response_model=ScanResult)
async def get_scan(
    scan_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ScanResult:
    """Fetch a complete redacted ScanResult by ID."""
    record = await session.get(ScanRecord, scan_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    return ScanResult.model_validate_json(record.result_json)


@app.delete("/api/v1/scans/{scan_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_scan(
    scan_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    """Delete a stored scan."""
    record = await session.get(ScanRecord, scan_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    await session.delete(record)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.delete("/api/v1/account", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account_and_wipe_data(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    """Wipe all stored scan data for the workspace."""
    await session.execute(delete(ScanRecord))
    await session.commit()
    logger.info("workspace_data_wiped")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/v1/scans/snippet", response_model=ScanResult, status_code=status.HTTP_201_CREATED)
async def scan_snippet(
    payload: SnippetScanRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ScanResult:
    """Analyze a pasted JavaScript snippet and persist the redacted result."""
    raw_bytes = payload.content.encode("utf-8")
    if len(raw_bytes) > settings.max_file_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Snippet exceeds maximum allowed file size",
        )

    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    safe_name = Path(payload.filename).name or "snippet.js"
    collected = CollectedFile(
        source=SourceFile(path=safe_name, sha256=sha256, size_bytes=len(raw_bytes)),
        content=payload.content,
    )
    result = analyze_collected_files(
        [collected],
        target=safe_name,
        mode="snippet",
        total_seen=1,
        include_suppressed=payload.include_suppressed,
    )
    return await _persist_scan(session, result)


@app.post("/api/v1/scans/upload", response_model=ScanResult, status_code=status.HTTP_201_CREATED)
async def scan_upload(
    session: Annotated[AsyncSession, Depends(get_session)],
    files: Annotated[list[UploadFile], File(...)],
    target_label: Annotated[str, Form()] = "uploaded-bundle",
    include_suppressed: Annotated[bool, Form()] = False,
) -> ScanResult:
    """Analyze uploaded .js/.mjs/.cjs/.map files with size limits and SHA-256 deduplication."""
    if len(files) > settings.max_files_per_scan:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Too many files (max {settings.max_files_per_scan})",
        )

    collected_files: list[CollectedFile] = []
    seen_hashes: set[str] = set()
    total_seen = 0
    skipped_duplicates = 0
    skipped_oversized = 0
    total_bytes = 0
    errors: list[str] = []

    for upload in files:
        filename = Path(upload.filename or "bundle.js").name
        if Path(filename).suffix.lower() not in SUPPORTED_EXTENSIONS:
            errors.append(f"Skipped unsupported extension: {filename}")
            continue

        total_seen += 1
        chunks: list[bytes] = []
        file_bytes = 0
        oversized_file = False
        while True:
            chunk = await upload.read(64 * 1024)
            if not chunk:
                break
            file_bytes += len(chunk)
            total_bytes += len(chunk)
            if total_bytes > settings.max_upload_bytes:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail="Total upload payload exceeds maximum allowed size",
                )
            if file_bytes > settings.max_file_bytes:
                oversized_file = True
                break
            chunks.append(chunk)

        if oversized_file:
            skipped_oversized += 1
            continue

        raw_bytes = b"".join(chunks)

        sha256 = hashlib.sha256(raw_bytes).hexdigest()
        if sha256 in seen_hashes:
            skipped_duplicates += 1
            continue
        seen_hashes.add(sha256)

        text = raw_bytes.decode("utf-8", errors="replace")
        collected_files.append(
            CollectedFile(
                source=SourceFile(path=filename, sha256=sha256, size_bytes=len(raw_bytes)),
                content=text,
            )
        )

    result = analyze_collected_files(
        collected_files,
        target=target_label,
        mode="upload",
        total_seen=total_seen,
        skipped_duplicates=skipped_duplicates,
        skipped_oversized=skipped_oversized,
        errors=errors,
        include_suppressed=include_suppressed,
    )
    return await _persist_scan(session, result)


@app.post("/api/v1/scans/browser", response_model=ScanResult, status_code=status.HTTP_201_CREATED)
async def scan_browser(
    payload: BrowserScanRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ScanResult:
    """Collect and analyze JS from an explicitly authorized URL via Playwright."""
    scope = ScopeConfig(
        allowed_hosts=payload.allowed_hosts,
        allowed_path_prefixes=payload.allowed_path_prefixes,
        respect_robots_txt=payload.respect_robots_txt,
        max_pages=payload.max_pages,
        max_file_bytes=settings.max_file_bytes,
    )
    try:
        collected, errors = await collect_authorized_browser(payload.url, scope)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc

    result = analyze_collected_files(
        collected,
        target=payload.url,
        mode="browser",
        total_seen=len(collected),
        errors=errors,
        include_suppressed=payload.include_suppressed,
    )
    return await _persist_scan(session, result)


@app.get("/api/v1/scans/{scan_id}/report.json")
async def download_json_report(
    scan_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    """Download a redacted JSON report."""
    record = await session.get(ScanRecord, scan_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    result = ScanResult.model_validate_json(record.result_json)
    return Response(
        content=export_json(result),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="jsleak-{scan_id}.json"'},
    )


@app.get("/api/v1/scans/{scan_id}/report.html")
async def download_html_report(
    scan_id: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> HTMLResponse:
    """Download an XSS-escaped HTML report."""
    record = await session.get(ScanRecord, scan_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    result = ScanResult.model_validate_json(record.result_json)
    return HTMLResponse(
        content=export_html(result),
        headers={
            "Content-Disposition": f'attachment; filename="jsleak-{scan_id}.html"',
            "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
        },
    )
