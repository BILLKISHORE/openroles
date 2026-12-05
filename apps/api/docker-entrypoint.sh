#!/bin/sh
# Migrate, optionally seed the fictional data, then serve.
set -eu

alembic upgrade head

if [ "${SEED_ON_START:-false}" = "true" ]; then
  # Safe to run on every start: the seed upserts.
  python /srv/scripts/seed.py
fi

# TRUSTED_PROXY_HOPS tells the app how many reverse proxies to trust for the client IP.
exec uvicorn app.main:app --factory --host 0.0.0.0 --port 8000 --no-server-header
