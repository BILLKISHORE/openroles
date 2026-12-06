# Deploying to the VPS with Dokploy

Everything runs on one VPS behind Dokploy's Traefik, which issues the HTTPS certificates. There is no Vercel, Render, Fly or Neon.

## Current deployment (2026-12-06)

Live on the Dokploy server at `51.79.254.198`, project `openroles`, built from https://github.com/BILLKISHORE/openroles (branch `main`, plain git URL, no auto-deploy).

| Service | URL |
|---|---|
| Scout | https://openroles-scout.51-79-254-198.sslip.io |
| Northwind Labs | https://openroles-northwind.51-79-254-198.sslip.io |
| Kestrel Health | https://openroles-kestrel.51-79-254-198.sslip.io |
| Brightline Fintech | https://openroles-brightline.51-79-254-198.sslip.io |
| API | https://openroles-api.51-79-254-198.sslip.io/health |
| Postgres 16 | internal only, no public port |

The frontend is one image deployed as four apps, because the spec needs four origins and each container serves one site. `DAILY_TOKEN_BUDGET` is 1,000,000 tokens, about 18 three-company searches a day.

Verified after deploy: `node scripts/check-all.mjs` with these origins, all seven checks on `/conformance`, and one real three-company search (28 seconds). To redeploy after a push, select Deploy on the app in Dokploy, or call `application.deploy` with its id.

## What gets deployed

| Dokploy app | Image | Domain | Key env |
|---|---|---|---|
| `openroles-api` | `apps/api/Dockerfile` | `openroles-api.51-79-254-198.sslip.io` | secrets, see below |
| `openroles-scout` | `apps/web/Dockerfile` | `openroles-scout.51-79-254-198.sslip.io` | `SITE_ID=scout` |
| `openroles-northwind` | `apps/web/Dockerfile` | `openroles-northwind.51-79-254-198.sslip.io` | `SITE_ID=northwind` |
| `openroles-kestrel` | `apps/web/Dockerfile` | `openroles-kestrel.51-79-254-198.sslip.io` | `SITE_ID=kestrel` |
| `openroles-brightline` | `apps/web/Dockerfile` | `openroles-brightline.51-79-254-198.sslip.io` | `SITE_ID=brightline` |
| `openroles-db` | Dokploy Postgres 16 service | none, internal only | generated password |

The four sites are the same image. Build it once and reuse it, or let each app build it from the same repo: the result is identical because the origins are build arguments.

## 1. Postgres

1. In Dokploy, create a project named `openroles`.
2. Add a database: PostgreSQL, version 16, name `openroles-db`, database `openroles`, user `openroles`. Let Dokploy generate the password.
3. Do not set an external port. The database must be reachable only on Dokploy's internal network.
4. Copy the internal connection host that Dokploy shows (for example `openroles-db-abc123:5432`).
5. Under Backups, add a daily backup at a quiet hour to a destination you own (an S3-compatible bucket, or a local volume). Keep at least 7 days.

## 2. The API

1. Add an application named `openroles-api`. Source: this GitHub repo, branch `main`.
2. Build type: Dockerfile. Dockerfile path `apps/api/Dockerfile`. Build context `.` (the repo root).
3. Environment:

```bash
DATABASE_URL=postgresql+asyncpg://openroles:<password>@<internal host>:5432/openroles
ORIGIN_SCOUT=https://openroles-scout.51-79-254-198.sslip.io
ORIGIN_NORTHWIND=https://openroles-northwind.51-79-254-198.sslip.io
ORIGIN_KESTREL=https://openroles-kestrel.51-79-254-198.sslip.io
ORIGIN_BRIGHTLINE=https://openroles-brightline.51-79-254-198.sslip.io
SEED_ON_START=true
ANTHROPIC_API_KEY=<your key, as a secret>
ANTHROPIC_MODEL=claude-opus-5-5
ANTHROPIC_EFFORT=low
IP_HASH_SALT=<32 or more random characters>
DAILY_TOKEN_BUDGET=2000000
LLM_RATE_LIMIT_PER_MINUTE=20
LLM_MAX_TOKENS=4096
TRUSTED_PROXY_HOPS=1
PUBLISHED_MODEL_NAMES=alibaba/qwen3.8-flash
```

4. Domain: `openroles-api.51-79-254-198.sslip.io`, container port `8000`, HTTPS on, certificate provider Let's Encrypt.
5. Deploy. The container runs the Alembic migration, seeds the three fictional companies, then serves.
6. Check: `curl https://openroles-api.51-79-254-198.sslip.io/health` returns `{"success":true,...}`.

Notes:
- `TRUSTED_PROXY_HOPS=1` makes the rate limit use the visitor's address from Traefik. Leave it at `0` only when nothing sits in front of the API.
- Also set a monthly spending limit on the Anthropic key itself. The daily budget here is a second line of defence.
- Generate a salt with `openssl rand -hex 32`. The API refuses to start with a key and a short salt.

## 3. The four sites

Repeat for `scout`, `northwind`, `kestrel` and `brightline`.

1. Add an application named `openroles-<site>`. Source: this repo, branch `main`.
2. Build type: Dockerfile. Dockerfile path `apps/web/Dockerfile`. Build context `.`.
3. Build arguments (the same five for every site):

```bash
ORIGIN_SCOUT=https://openroles-scout.51-79-254-198.sslip.io
ORIGIN_NORTHWIND=https://openroles-northwind.51-79-254-198.sslip.io
ORIGIN_KESTREL=https://openroles-kestrel.51-79-254-198.sslip.io
ORIGIN_BRIGHTLINE=https://openroles-brightline.51-79-254-198.sslip.io
API_ORIGIN=https://openroles-api.51-79-254-198.sslip.io
```

4. Environment: `SITE_ID=<site>`. The five origins above are already in the image; set them again here only if you change a domain without rebuilding.
5. Domain: `openroles-<site>.51-79-254-198.sslip.io`, container port `3000`, HTTPS on, Let's Encrypt.
6. Deploy.

If a certificate fails to issue, wait and retry: sslip.io names share Let's Encrypt's limits with every other sslip.io user.

## 4. Verify the deployment

Run these from your laptop, in the repo:

```bash
export ORIGIN_SCOUT=https://openroles-scout.51-79-254-198.sslip.io
export ORIGIN_NORTHWIND=https://openroles-northwind.51-79-254-198.sslip.io
export ORIGIN_KESTREL=https://openroles-kestrel.51-79-254-198.sslip.io
export ORIGIN_BRIGHTLINE=https://openroles-brightline.51-79-254-198.sslip.io
export API_ORIGIN=https://openroles-api.51-79-254-198.sslip.io
node scripts/check-all.mjs
```

It must end with `OK: every check passed.` That covers the upstream `build_network.mjs --check` for all four sites and `check_partner.mjs` for Scout calling each company on the deployed URLs.

Then, in a browser:
1. Open each of the five URLs and confirm the padlock.
2. On Scout, open `/conformance` and select "Run all seven checks". All seven must pass.
3. On Scout, open `/ask`, expand "AI model settings" and confirm the first line says the site pays and no key is needed. Ask "Remote React roles that sponsor visas, above $80k" and allow the three cards.
4. With the real model, time that turn. The runtime gives a visitor message 90 seconds. If the third company is skipped, set `ANTHROPIC_MODEL` to a faster model on `openroles-api` and redeploy only the API.

Once: `cd apps/api && PROXY_URL=https://openroles-api.51-79-254-198.sslip.io/v1 PROXY_ORIGIN=https://openroles-scout.51-79-254-198.sslip.io uv run python scripts/live_proxy_check.py` sends a two-turn tool conversation through the proxy and prints PASS or FAIL per step.

## 5. Firewall and upkeep

- Open only ports 80, 443 and your SSH port on the VPS. Postgres has no public port.
- Keep all six services running until the results are announced (around Jan 19, 2027). Judges open the live URLs.
- To update, push to `main` and redeploy the affected apps. A change to any origin needs a rebuild of the web image, because the agent files name exact origins.
- Restore test: once, restore the latest backup into a scratch database and count the `roles` rows (24).
