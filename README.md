# OpenRoles

A hiring network with no job board in the middle. Built for the Cognizant Open Agentic Web Challenge.

Every company publishes its own careers agents on its own website. A candidate opens OpenRoles Scout, fills a profile and asks a question such as "Remote React roles that sponsor visas, above $80k". Scout asks each company's agents, with one consent card per company, and builds a comparison table: role, pay range, remote, visa sponsorship, fit score and gaps. The candidate applies in the company's own window.

Name, email, phone and the CV never reach a company agent or an AI model. See `docs/ARCHITECTURE.md` for how that is enforced.

## The four sites

| Site | Role | Local URL |
|---|---|---|
| OpenRoles Scout | the candidate's site, calls the others | http://localhost:3000 |
| Northwind Labs Careers | fictional company | http://127.0.0.1:3001 |
| Kestrel Health Careers | fictional company | http://127.0.0.1:3002 |
| Brightline Fintech Careers | fictional company | http://127.0.0.1:3003 |
| API | careers data and the model proxy | http://localhost:8000/health |

All company data is fictional. The host names differ on purpose: `docs/SPEC_NOTES.md` section 10 explains why.

## Requirements

- Node.js 22 or newer and pnpm 12
- uv (it installs Python 3.12 for the API)
- Docker, for local Postgres

## Run it locally

```bash
pnpm install
(cd apps/api && uv sync)
pnpm db:up        # Postgres 16 on 127.0.0.1:5433
pnpm db:migrate
pnpm db:seed      # 3 companies, 8 roles each
pnpm dev          # builds the agent files, then starts the API and the four sites
```

`pnpm dev` reads `.env`, or `.env.example` when there is no `.env`.

To chat, the API needs a model key: copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY` and a long `IP_HASH_SALT`. Without a key the chat says the free assistant is not set up, and you can still add your own provider key under "AI model settings" in the chat.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test   # web unit tests
pnpm test:api                              # API tests, needs pnpm db:up and db:migrate
node scripts/check-all.mjs                 # upstream build and partner checks, needs pnpm dev running
pnpm test:e2e                              # browser tests
```

### End-to-end tests

The browser tests use a scripted model router, so they spend no tokens. `pnpm test:e2e` rebuilds the agent files to point at it and starts what is not running. To start the stack yourself:

```bash
node tests/e2e/mock-router.mjs
LLM_ROUTER_URL=http://127.0.0.1:8787/v1 pnpm dev          # or: pnpm start:prod
```

After the tests, run `pnpm agents:build` to point the sites back at the real API.

## Layout

```text
apps/web            Next.js app for all four sites, chosen by SITE_ID
  agents/           authored agent networks, manifests and action modules
  agent-sites/      generated agent files per site (not committed)
  public/runtime/   the upstream browser runtime, copied unchanged
apps/api            FastAPI: careers API, model proxy, Alembic migrations
scripts             agent build, checks, dev runner, seed
vendor              upstream build tools, copied unchanged
tests/e2e           Playwright tests and the scripted model router
docs                spec notes, architecture, conformance map, deploy guide, submission drafts
```

## Documents

- `docs/SPEC_NOTES.md`: what the challenge spec and runtime require, and where the plan had to change.
- `docs/ARCHITECTURE.md`: how the pieces fit, the privacy design and known limits.
- `docs/CONFORMANCE.md`: each spec requirement mapped to code and a test.
- `docs/DEPLOY.md`: step-by-step deployment to a VPS with Dokploy.
- `docs/UPSTREAM.md`: the pinned challenge repo commit and how to re-check it.
