"""Local directory and file collector with SHA-256 deduplication and size caps."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from pathlib import Path

from jsleak_core.models import SourceFile

SUPPORTED_EXTENSIONS: frozenset[str] = frozenset({".js", ".mjs", ".cjs", ".map"})
DEFAULT_MAX_FILE_BYTES: int = 5 * 1024 * 1024  # 5 MiB
IGNORED_DIR_NAMES: frozenset[str] = frozenset(
    {".git", ".venv", "venv", "node_modules", "__pycache__", ".mypy_cache", ".ruff_cache"}
)


@dataclass(slots=True)
class CollectedFile:
    """In-memory representation of a collected, deduplicated file."""

    source: SourceFile
    content: str


@dataclass(slots=True)
class LocalCollectionResult:
    """Outcome of collecting local JS/map files."""

    files: list[CollectedFile] = field(default_factory=list)
    total_seen: int = 0
    skipped_duplicates: int = 0
    skipped_oversized: int = 0
    errors: list[str] = field(default_factory=list)


def _normalize_relative_path(file_path: Path, root_path: Path) -> str:
    """Return a stable POSIX-style relative path."""
    try:
        rel = file_path.resolve().relative_to(root_path.resolve())
        return rel.as_posix()
    except ValueError:
        return file_path.name


def collect_local_files(
    target: str | Path,
    *,
    max_file_bytes: int = DEFAULT_MAX_FILE_BYTES,
    extensions: frozenset[str] = SUPPORTED_EXTENSIONS,
) -> LocalCollectionResult:
    """Walk a local file or directory, enforce size caps, and deduplicate by SHA-256."""
    root = Path(target)
    result = LocalCollectionResult()

    if not root.exists():
        result.errors.append(f"Target path does not exist: {root}")
        return result

    candidates: list[Path] = []
    if root.is_file():
        if root.suffix.lower() in extensions:
            candidates.append(root)
        else:
            result.errors.append(f"Unsupported file extension: {root.suffix}")
            return result
        base_root = root.parent
    else:
        base_root = root
        for item in sorted(root.rglob("*")):
            if any(part in IGNORED_DIR_NAMES for part in item.parts):
                continue
            if item.is_file() and item.suffix.lower() in extensions:
                candidates.append(item)

    seen_hashes: set[str] = set()

    for path in candidates:
        result.total_seen += 1
        try:
            size_bytes = path.stat().st_size
        except OSError as exc:
            result.errors.append(f"Failed to stat {path}: {exc}")
            continue

        if size_bytes > max_file_bytes:
            result.skipped_oversized += 1
            continue

        try:
            raw_bytes = path.read_bytes()
        except OSError as exc:
            result.errors.append(f"Failed to read {path}: {exc}")
            continue

        sha256 = hashlib.sha256(raw_bytes).hexdigest()
        if sha256 in seen_hashes:
            result.skipped_duplicates += 1
            continue
        seen_hashes.add(sha256)

        text = raw_bytes.decode("utf-8", errors="replace")
        norm_path = _normalize_relative_path(path, base_root)
        source_file = SourceFile(
            path=norm_path,
            sha256=sha256,
            size_bytes=size_bytes,
        )
        result.files.append(CollectedFile(source=source_file, content=text))

    return result
