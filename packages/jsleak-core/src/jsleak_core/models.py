"""Pydantic v2 domain models for JSLeak Hunter."""

from __future__ import annotations

from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, field_validator


class Category(StrEnum):
    """Risk classification for findings."""

    INFORMATIONAL = "informational"
    REVIEW_NEEDED = "review-needed"
    LIKELY_SENSITIVE = "likely-sensitive"


class Confidence(StrEnum):
    """Detection confidence level."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class AssetType(StrEnum):
    """Type of attack-surface asset extracted from JavaScript."""

    URL = "url"
    API_ROUTE = "api_route"
    DOMAIN = "domain"
    SOURCE_MAP = "source_map"


class SourceFile(BaseModel):
    """Metadata for a collected JavaScript or source-map file."""

    path: str = Field(..., min_length=1, description="Normalized relative or source path")
    sha256: str = Field(..., min_length=64, max_length=64, description="SHA-256 hex digest")
    size_bytes: int = Field(..., ge=0, description="File size in bytes")
    source_url: str | None = Field(
        default=None, description="Origin URL if collected from an authorized browser session"
    )
    http_status: int | None = Field(default=None, ge=100, le=599)
    content_type: str | None = Field(default=None)
    collected_at: datetime = Field(default_factory=lambda: datetime.now(UTC))

    @field_validator("sha256")
    @classmethod
    def validate_sha256_hex(cls, value: str) -> str:
        lowered = value.lower()
        if any(ch not in "0123456789abcdef" for ch in lowered):
            raise ValueError("sha256 must be a valid 64-character hex string")
        return lowered


class ExtractedAsset(BaseModel):
    """An attack-surface asset discovered in a JavaScript file."""

    asset_type: AssetType
    value: str = Field(..., min_length=1)
    source_file: str = Field(..., min_length=1)
    line: int = Field(..., ge=1)
    column: int = Field(default=1, ge=1)
    context: str = Field(default="", description="Short surrounding code snippet")
    parser_method: str = Field(
        default="ast", description="Extraction method: 'ast' or 'regex-fallback'"
    )


class Finding(BaseModel):
    """A redacted secret-exposure or sensitive-indicator finding."""

    id: UUID = Field(default_factory=uuid4)
    rule_id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    category: Category
    confidence: Confidence
    source_file: str = Field(..., min_length=1)
    line: int = Field(..., ge=1)
    column: int = Field(default=1, ge=1)
    redacted_match: str = Field(
        ..., min_length=1, description="Masked token/secret representation (never raw secret)"
    )
    redacted_context: str = Field(
        ..., description="Surrounding line/snippet with secret values redacted"
    )
    prefix: str = Field(default="", description="Non-sensitive prefix metadata")
    secret_length: int = Field(..., ge=1, description="Original matched value length")
    entropy: float = Field(..., ge=0.0, description="Shannon entropy of matched value")
    suppressed: bool = Field(default=False)
    suppression_reason: str | None = Field(default=None)
    remediation: str = Field(default="")


class ScopeConfig(BaseModel):
    """Explicit authorization scope for browser/remote collection."""

    allowed_hosts: list[str] = Field(
        default_factory=list,
        description="Explicitly authorized hostnames (e.g. 'app.example.test')",
    )
    allowed_path_prefixes: list[str] = Field(
        default_factory=lambda: ["/"],
        description="Allowed URL path prefixes on authorized hosts",
    )
    respect_robots_txt: bool = Field(default=True)
    rate_limit_rps: float = Field(default=2.0, gt=0.0, le=20.0)
    timeout_seconds: float = Field(default=15.0, gt=0.0, le=60.0)
    max_pages: int = Field(default=20, ge=1, le=200)
    max_file_bytes: int = Field(default=5 * 1024 * 1024, ge=1024, le=25 * 1024 * 1024)

    @field_validator("allowed_hosts")
    @classmethod
    def normalize_hosts(cls, hosts: list[str]) -> list[str]:
        return [h.strip().lower() for h in hosts if h.strip()]

    @field_validator("allowed_path_prefixes")
    @classmethod
    def normalize_prefixes(cls, prefixes: list[str]) -> list[str]:
        normalized: list[str] = []
        for prefix in prefixes:
            cleaned = prefix.strip()
            if not cleaned:
                continue
            if not cleaned.startswith("/"):
                cleaned = f"/{cleaned}"
            normalized.append(cleaned)
        return normalized or ["/"]


class ScanSummary(BaseModel):
    """Aggregated counts for a scan."""

    total_files: int = 0
    unique_files: int = 0
    skipped_duplicates: int = 0
    skipped_oversized: int = 0
    total_assets: int = 0
    total_findings: int = 0
    likely_sensitive_count: int = 0
    review_needed_count: int = 0
    informational_count: int = 0


class ScanResult(BaseModel):
    """Complete result of a JSLeak Hunter scan."""

    scan_id: UUID = Field(default_factory=uuid4)
    target: str = Field(..., min_length=1)
    mode: str = Field(default="local", description="'local' or 'browser'")
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    files: list[SourceFile] = Field(default_factory=list)
    assets: list[ExtractedAsset] = Field(default_factory=list)
    findings: list[Finding] = Field(default_factory=list)
    summary: ScanSummary = Field(default_factory=ScanSummary)
    errors: list[str] = Field(default_factory=list)
