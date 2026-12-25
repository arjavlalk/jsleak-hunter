"""Tests for local collector and SHA-256 deduplication."""

from pathlib import Path

from jsleak_core.collector.local import collect_local_files


def test_collect_local_files_deduplicates_and_normalizes(tmp_path: Path) -> None:
    sub = tmp_path / "dist"
    sub.mkdir()
    (sub / "a.js").write_text("console.log('hello');", encoding="utf-8")
    (sub / "b.js").write_text("console.log('hello');", encoding="utf-8")  # duplicate
    (sub / "c.mjs").write_text("export const x = 1;", encoding="utf-8")
    (sub / "ignored.txt").write_text("not js", encoding="utf-8")

    res = collect_local_files(tmp_path)
    assert res.total_seen == 3
    assert len(res.files) == 2
    assert res.skipped_duplicates == 1
    assert res.skipped_oversized == 0
    paths = [f.source.path for f in res.files]
    assert "dist/a.js" in paths
    assert "dist/c.mjs" in paths


def test_collect_local_files_enforces_size_cap(tmp_path: Path) -> None:
    (tmp_path / "small.js").write_text("const a = 1;", encoding="utf-8")
    (tmp_path / "huge.js").write_text("x" * 2048, encoding="utf-8")

    res = collect_local_files(tmp_path, max_file_bytes=1024)
    assert res.total_seen == 2
    assert len(res.files) == 1
    assert res.skipped_oversized == 1
    assert res.files[0].source.path == "small.js"


def test_collect_local_files_missing_target(tmp_path: Path) -> None:
    res = collect_local_files(tmp_path / "does-not-exist")
    assert len(res.files) == 0
    assert res.errors
