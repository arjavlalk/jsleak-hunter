FROM python:3.11-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends libatomic1 \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir uv

COPY pyproject.toml uv.lock* ./
COPY packages/jsleak-core/pyproject.toml packages/jsleak-core/
COPY packages/jsleak-cli/pyproject.toml packages/jsleak-cli/
COPY apps/api/pyproject.toml apps/api/

COPY packages/ packages/
COPY apps/api/ apps/api/

RUN uv sync --package jsleak-api --no-dev \
    && uv run --package jsleak-api playwright install chromium --with-deps

EXPOSE 8000

CMD ["sh", "-c", "uv run --package jsleak-api uvicorn jsleak_api.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
