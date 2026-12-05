# OpenRoles

A hiring network with no job board in the middle. Entry for the Cognizant Open Agentic Web Challenge.

Four sites run from one Next.js app, chosen by `SITE_ID`: OpenRoles Scout (the candidate's site) and three fictional company careers sites (Northwind Labs, Kestrel Health, Brightline Fintech). A FastAPI service backs them with Postgres.

Status: Milestone 0 (skeleton). See `docs/SPEC_NOTES.md` for the spec summary and `docs/UPSTREAM.md` for the pinned challenge repo commit.

## Requirements

- Node.js 22 or newer, pnpm 12
- uv (it installs Python 3.12 for the API)
- Docker, for local Postgres

## Run it locally

```bash
pnpm install
cd apps/api && uv sync && cd ../..
pnpm db:up        # Postgres 16 on 127.0.0.1:5433
pnpm db:migrate   # Alembic
pnpm db:seed      # 3 companies, 8 roles each
pnpm dev          # API and the four sites
```

`pnpm dev` reads `.env`, or `.env.example` when there is no `.env`.

| Site | Local URL |
|---|---|
| OpenRoles Scout | http://localhost:3000 |
| Northwind Labs | http://127.0.0.1:3001 |
| Kestrel Health | http://127.0.0.1:3002 |
| Brightline Fintech | http://127.0.0.1:3003 |
| API health | http://localhost:8000/health |

The host names differ on purpose. `docs/SPEC_NOTES.md` section 10 says why.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm test:api     # needs pnpm db:up and pnpm db:migrate first
```

## Layout

```text
apps/web    Next.js app for all four sites
apps/api    FastAPI, SQLAlchemy, Alembic
scripts     dev runner and seed script
docs        spec notes and upstream pin
```

All company data is fictional.
