# JSLeak Hunter

**JSLeak Hunter** is an open-source JavaScript attack-surface and secret-exposure analyzer for developers and authorized security researchers.

It collects JavaScript bundles (`.js`, `.mjs`, `.cjs`, `.map`) locally or from explicitly authorized web targets, parses them with a `tree-sitter` ECMAScript AST (with conservative regex fallback for malformed/minified bundles), extracts API routes, URLs, domains, and source maps, detects potential credential exposures using context-aware rules and Shannon entropy, suppresses harmless public identifiers, and exports strictly redacted JSON and XSS-escaped HTML reports.

## Architecture

```text
JSLeak Hunter/
├── packages/
│   ├── jsleak-core/      # Standalone AST parser, collector, secret detector, redacted reporters
│   └── jsleak-cli/       # Typer CLI (`jsleak`) with CI `--fail-on` exit codes
├── apps/
│   ├── api/              # FastAPI `/api/v1` backend, SQLAlchemy + Alembic, Playwright collector
│   └── web/              # Next.js + TypeScript + Tailwind CSS + shadcn/ui dashboard
├── examples/fixtures/    # Synthetic JS fixtures (valid, malformed, public-keys, synthetic leaks)
├── docs/                 # False-positive guide & sample redacted report
└── docker/               # Production Dockerfiles & docker-compose.yml
```

`jsleak-core` has **zero** dependencies on FastAPI, Playwright, SQLAlchemy, or Next.js, so the offline CLI and the web backend share the exact same analysis engine.

## Quickstart

### Python CLI & Core

```bash
uv sync --all-packages
uv run jsleak scan examples/fixtures --json-out scan.json --html-out scan.html
uv run jsleak routes examples/fixtures --type api_route
uv run jsleak findings examples/fixtures --fail-on likely-sensitive
```

### FastAPI Backend

```bash
uv run uvicorn jsleak_api.main:app --reload --port 8000
```

### Next.js Dashboard

```bash
cd apps/web
npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

## Security & Authorization Boundaries

- **Strict Redaction:** Raw secret bodies are never persisted, logged, or rendered in JSON/HTML reports—only prefix metadata, length, Shannon entropy, and masked context.
- **Authorized Browser Collection:** `ScopeConfig` enforces explicit `allowed_hosts`, `allowed_path_prefixes`, `robots.txt`, rate limits, and blocks private/loopback/link-local/cloud-metadata (`169.254.169.254`) IPs to prevent SSRF and DNS rebinding.
- **Passive Analysis Only:** JSLeak Hunter never validates, replays, or logs in with discovered tokens.

## License

MIT — see [LICENSE](LICENSE).
