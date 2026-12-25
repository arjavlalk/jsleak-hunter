"""Tests for the Typer CLI."""

from pathlib import Path

from jsleak_cli.main import app
from typer.testing import CliRunner

runner = CliRunner()


def test_cli_version() -> None:
    res = runner.invoke(app, ["version"])
    assert res.exit_code == 0
    assert "0.1.0" in res.stdout


def test_cli_scan_fail_on_and_exports(tmp_path: Path) -> None:
    fixtures_dir = Path(__file__).resolve().parents[3] / "examples" / "fixtures"
    json_out = tmp_path / "scan.json"
    html_out = tmp_path / "scan.html"

    res = runner.invoke(
        app,
        [
            "scan",
            str(fixtures_dir),
            "--json-out",
            str(json_out),
            "--html-out",
            str(html_out),
            "--fail-on",
            "likely-sensitive",
        ],
    )
    assert res.exit_code == 2
    assert json_out.exists()
    assert html_out.exists()

    # Re-render report from JSON
    html_out_2 = tmp_path / "scan2.html"
    rep = runner.invoke(app, ["report", str(json_out), "--html-out", str(html_out_2)])
    assert rep.exit_code == 0
    assert html_out_2.exists()


def test_cli_routes_and_findings() -> None:
    fixtures_dir = Path(__file__).resolve().parents[3] / "examples" / "fixtures"
    r_res = runner.invoke(app, ["routes", str(fixtures_dir), "--type", "api_route"])
    assert r_res.exit_code == 0

    f_res = runner.invoke(app, ["findings", str(fixtures_dir)])
    assert f_res.exit_code == 0
