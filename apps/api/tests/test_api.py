"""Tests for JSLeak Hunter FastAPI endpoints."""

from __future__ import annotations

from collections.abc import AsyncGenerator
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from jsleak_api.db import Base, get_session
from jsleak_api.main import app
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


@pytest.fixture()
async def api_client(tmp_path: Path) -> AsyncGenerator[AsyncClient, None]:
    db_path = tmp_path / "test_jsleak.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}", echo=False)
    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async def override_session() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()
    await engine.dispose()


async def test_healthz(api_client: AsyncClient) -> None:
    res = await api_client.get("/healthz")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


async def test_snippet_scan_persistence_and_reports(api_client: AsyncClient) -> None:
    payload = {
        "filename": "app.js",
        "content": (
            'const url = "https://api.example.test/v1/items";\n'
            'const key = "sk_test_51TestSyntheticKeyValue9876543210abc";\n'
        ),
    }
    create_res = await api_client.post("/api/v1/scans/snippet", json=payload)
    assert create_res.status_code == 201
    data = create_res.json()
    scan_id = data["scan_id"]
    assert data["summary"]["likely_sensitive_count"] == 1
    assert "sk_test_51TestSyntheticKeyValue9876543210abc" not in create_res.text

    list_res = await api_client.get("/api/v1/scans")
    assert list_res.status_code == 200
    assert any(item["scan_id"] == scan_id for item in list_res.json())

    html_res = await api_client.get(f"/api/v1/scans/{scan_id}/report.html")
    assert html_res.status_code == 200
    assert "JSLeak Hunter" in html_res.text
    assert "sk_test_51TestSyntheticKeyValue9876543210abc" not in html_res.text


async def test_upload_scan_deduplicates(api_client: AsyncClient) -> None:
    js_bytes = b'fetch("/api/v1/orders");\n'
    files = [
        ("files", ("a.js", js_bytes, "application/javascript")),
        ("files", ("b.js", js_bytes, "application/javascript")),
    ]
    res = await api_client.post(
        "/api/v1/scans/upload",
        files=files,
        data={"target_label": "upload-test"},
    )
    assert res.status_code == 201
    body = res.json()
    assert body["summary"]["unique_files"] == 1
    assert body["summary"]["skipped_duplicates"] == 1


async def test_browser_scan_blocks_ssrf_metadata_ip(api_client: AsyncClient) -> None:
    res = await api_client.post(
        "/api/v1/scans/browser",
        json={
            "url": "http://169.254.169.254/latest/meta-data/",
            "allowed_hosts": ["169.254.169.254"],
        },
    )
    assert res.status_code == 400
    assert "Blocked IP" in res.json()["detail"]


async def test_api_key_enforcement(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from jsleak_api import main as api_main
    from jsleak_api.config import Settings

    monkeypatch.setattr(api_main, "settings", Settings(api_key="test-secret-key"))
    # /healthz stays open
    h_res = await api_client.get("/healthz")
    assert h_res.status_code == 200

    # /api/v1 requires X-API-Key
    unauth = await api_client.get("/api/v1/scans")
    assert unauth.status_code == 401

    auth = await api_client.get("/api/v1/scans", headers={"X-API-Key": "test-secret-key"})
    assert auth.status_code == 200


async def test_delete_account_wipes_all_scans(api_client: AsyncClient) -> None:
    await api_client.post(
        "/api/v1/scans/snippet",
        json={"filename": "wipe.js", "content": 'fetch("/api/v1/wipe");'},
    )
    before = await api_client.get("/api/v1/scans")
    assert len(before.json()) >= 1

    wipe = await api_client.delete("/api/v1/account")
    assert wipe.status_code == 204

    after = await api_client.get("/api/v1/scans")
    assert after.json() == []


