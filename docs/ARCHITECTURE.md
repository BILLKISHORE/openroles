# Architecture

OpenRoles is four websites on four origins and one API. The agents run in the visitor's browser. No server runs an agent loop.

## The pieces

```text
Browser (the visitor's tab)
├─ Scout page                      https://openroles-scout...
│  ├─ runtime/ (upstream, unchanged)   parses, validates and runs agent networks
│  ├─ openroles_scout network          agents: scout (front), comparer
│  ├─ Scout's own actions              profile (shareable half), comparison, shortlist
│  └─ after consent, per company:
│     ├─ fetches the company's manifest and network file (public, CORS *)
│     ├─ runs the company's agents here, on Scout's router
│     ├─ hidden frame on the company origin  shared reads (roles, fit)
│     └─ company's own window                shared write (application form)
│
├─ Company page                    https://openroles-<company>...
│  ├─ the same runtime
│  ├─ <company>_careers network        agents: careers_assistant (front), fit_reviewer
│  └─ the company's own actions        roles, fit, start_application (own dialog)

API (FastAPI)                      https://openroles-api...
├─ /api/companies/...              roles, fit check (deterministic), applications (idempotent)
├─ /v1/chat/completions            publisher-funded proxy: OpenAI format in, Anthropic out
└─ Postgres                        companies, roles, applications, llm_usage
```

## One app, four sites

`apps/web` is one Next.js app. The `SITE_ID` env var, read per request in `lib/current-site.ts`, decides which site a process serves. One image runs as four containers.

Site data lives once, in `apps/web/agents/sites.json`. The app (`lib/site.ts`) and the agent build (`scripts/build-agents.mjs`) both read it.

## Agent files

Authored sources are in `apps/web/agents/`:

| Folder | What it holds |
|---|---|
| `company/` | One set of templates and modules for all three companies. Only `site-config.js` differs per company, and it is generated. |
| `scout/` | Scout's network, manifest and actions. |

`scripts/build-agents.mjs` renders them with origins from the environment into `apps/web/agent-sites/<id>/`, then runs the vendored upstream `build_network.mjs`, which writes the network JSON, the bridge page and the discovery files.

The spec wants `agent-manifest.json` at the site base. `proxy.ts` rewrites those paths to `app/agent-file/[...path]/route.ts`, which reads only the current site's folder. So one site can never serve another site's files. The same route sets `Access-Control-Allow-Origin: *` on the public files and leaves the bridge page frameable.

`apps/web/public/runtime/` is the upstream runtime, byte for byte. `scripts/check-upstream.mjs` proves it. The runtime, the mount script and the action modules are native ES modules loaded by URL. They never pass through the Next.js bundler.

## Privacy by construction

The promise is that name, email, phone and the CV never reach a company agent or a model. Three mechanisms hold it:

1. **Split storage.** The profile is stored under two `localStorage` keys. Scout's actions module reads only the shareable key (`agents/scout/agent/storage-keys.js`). No action can return a private field, so no agent can hold one.
2. **CV parsing in the browser.** `components/scout/CvImport.tsx` reads the PDF with pdf.js on the device. Heuristics in `lib/scout/cv-parse.ts` pre-fill the form. The file and its text are never uploaded.
3. **Details typed on the company's origin.** An application opens the company's own window (or dialog, on the company's own page). The candidate types name and email there. The agent passes only the role slug and shareable facts, and gets back only a reference number.

The request text Scout sends a company is ordinary text, as the spec says. Scout's instructions forbid personal details in it, and the consent card shows it before anything is sent. The end-to-end test asserts that no model request and no chat text contains the private values.

## Applications and idempotency

`POST /api/companies/{slug}/applications` requires a `request_id` (UUID). A repeat returns the first receipt. The route checks that the `Origin` header is the company's own origin. That is a browser-level guard, not authentication.

- On the company's page, the key is the UUID part of the runtime's request id for that confirmed call.
- In the partner window, the key is created on the company's origin, once per window, and reused when the candidate retries. A calling site cannot choose it.
- A network failure after sending shows "could not confirm" and offers a retry with the same key, so an unknown outcome cannot become a double application.

## Inference

The default router is our own proxy (`apps/api/app/llm_proxy/`), marked `publisher_funded` in every manifest. The browser calls it with no key. The proxy:

- accepts the OpenAI chat-completions format and translates to the Anthropic Messages API with the official `anthropic` SDK, imported in exactly one module (`anthropic_client.py`);
- ignores the browser's model name and uses `ANTHROPIC_MODEL`;
- never reads or forwards a browser `Authorization` header, and CORS does not allow that header, so a browser cannot send a key to it;
- streams back OpenAI-format SSE, with thinking blocks left out;
- enforces an origin allowlist, a per-IP rate limit, a request size cap and a daily token budget from the `llm_usage` table, and answers limits as `text/plain` so the chat shows the message as written.

A visitor who adds a key moves to the BYOK router (hosted Otari by default). When Scout loads a company network, it runs on Scout's router, so Scout pays for those calls too.

## Security headers

`proxy.ts` sends a nonce-based Content-Security-Policy on every page. Scripts need the nonce. `connect-src` lists the API, the known BYOK providers and, on Scout only, the three company origins. `frame-src` is the three company origins on Scout and `'none'` elsewhere. Pages cannot be framed. The bridge page has its own policy without `frame-ancestors`, because partners frame it. `runtime/sandbox-worker.js` gets the policy upstream prescribes.

## Known limits

From upstream, which we do not patch because the runtime must stay unchanged:

- `write` actions run without a dialog. Ours (`render_comparison`, `save_shortlist`) only change this browser's own storage and can be undone on the page.
- Per visitor message: four company calls, one per company, 24 agent calls, 90 seconds including the time spent reading consent cards.
- A company that accepts the connection but never answers leaves the chat waiting until reload.
- "Always allow" on a consent card lasts until reload and covers that host.
- An automated review flagged four issues inside the runtime: shared sandbox worker for coded tools, the LangChain runner's step limit, link-slot origins, and the MCP client cache. Our networks use no coded tools, no link slots, no MCP servers and the default runner, so those paths do not run here.

Our own:

- The careers API's origin check on applications is not authentication. A script can forge the header. The data is fictional.
- The proxy's rate limit is per process and in memory. The token budget is checked before a call, so concurrent calls can overshoot it slightly.
- The proxy was checked against the real Anthropic API on 2026-12-06 with `apps/api/scripts/live_proxy_check.py`: a replayed tool turn without thinking blocks is accepted. A real three-company search took 39 seconds locally and 28 seconds deployed.
- The chat's settings panel names the BYOK model (`alibaba/qwen3.8-flash`) even while the site's paid router answers with Claude. The runtime prints the published model name and the proxy ignores it.
- The upstream skill's Node test template (DOM stand-ins) is not adapted. The same behaviours are covered by Playwright against the real pages.
