# FastAPI service: careers API and the publisher-funded LLM proxy.
# Build from the repo root:  docker build -f apps/api/Dockerfile -t openroles-api .

FROM python:3.12-slim AS run
COPY --from=ghcr.io/astral-sh/uv:0.12.23 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1 PATH="/srv/apps/api/.venv/bin:$PATH"
WORKDIR /srv/apps/api
COPY apps/api/pyproject.toml apps/api/uv.lock apps/api/.python-version ./
RUN uv sync --frozen --no-dev --no-install-project
COPY apps/api/alembic.ini ./
COPY apps/api/alembic alembic
COPY apps/api/app app
COPY apps/api/docker-entrypoint.sh ./
COPY scripts/seed.py /srv/scripts/seed.py
RUN useradd --system --no-create-home app && chmod +x docker-entrypoint.sh
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4).status == 200 else 1)"
ENTRYPOINT ["./docker-entrypoint.sh"]
