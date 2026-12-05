# Spec notes

Ground truth for OpenRoles, from upstream `973af21` (see `UPSTREAM.md`). Evidence tags: `[ran]` I executed it, `[read]` I read it in upstream docs or source, `[assumed]` not yet checked.

## 1. Where the build prompt and upstream disagree

Upstream wins in every row. Rows marked DECISION need your answer (section 11).

| # | Prompt says | Upstream says | What I will do |
|---|---|---|---|
| 1 | Scout names its 3 peers through `links.json` symbolic names | A partner is a full network URL in `tools`. Link slots make the chat ask the visitor for a URL, and the build warns on them. The pizza example's `links.json` has an empty map. `[read]` | Full URLs in Scout's `tools`. Publish `links.json` with an empty map for each network. |
| 2 | Private fields (name, email, phone) are inserted into the company's confirmation window after approval | The visitor types their own details in the partner's window. Agents never carry them. The window is on the company origin, so it cannot read Scout's storage. `[read]` | DECISION 1. |
| 3 | Put allowed profile fields in `sly_data` if the page can supply it | The stock chat UI hardcodes each turn's `sly_data` (`runtime/ui.js:656`), so the page cannot supply it without editing `runtime/`. `[read]` | Private fields stay in page memory and Scout's `localStorage`. Shareable fields reach the model only through the `get_profile_shareable` read action. |
| 4 | `bridge/*` served with `Access-Control-Allow-Origin: *` | `bridge/` needs no CORS header. It must never get `X-Frame-Options` or `frame-ancestors`. `runtime/sandbox-worker.js` needs its own CSP. `[read]` | Follow upstream. Extra CORS header on `bridge/*` is harmless, so I keep it. |
| 5 | Origins live in env vars, never hardcoded | `allowed_peers`, partner URLs in `tools`, `link_labels` keys and bridge `callerOrigins` are exact origins inside published files. `[read]` | No origin in source code. `scripts/build-agents.mjs` renders them from env into the published files at build time. |
| 6 | `start_application` is both the page's own action and the shared write | A shared write takes a name the page has no action for (pizza: local `place_demo_order`, shared `place_order`). `[read]` | Local `start_application` (company page dialog) and shared `apply_from_partner` (company window). Both `irreversible`, both hit the same API. |
| 7 | Over-budget proxy reply is a 429 with a clear message | The chat shows the message as written only when the reply is `Content-Type: text/plain`. Otherwise it shows `LLM HTTP 429: ...`. The proxy must also set `max_tokens`, since the runtime sends none. `[read]` | 429 `text/plain`, short message, CORS headers included. |
| 8 | Footer label "Demo company" with an em dash | Not an upstream rule. Your own writing rules ban em dashes. | DECISION 3. |
| 9 | Default model `claude-opus-5-5` | Per visitor message the runtime allows 4 partner calls, 1 per partner, 24 agent calls and 90 s. Scout's proxy also pays for all 3 peers' model calls. `[read]` | Keep Opus as the default. Measure a full 3-company turn in M2/M3 against the 90 s cap. `ANTHROPIC_MODEL` switches it without a rebuild. |

## 2. Published files (per site, at the site base)

| File | Source | Notes |
|---|---|---|
| `agent-manifest.json` | hand-written template | Public GET, CORS `*`. |
| `<network>.network.json` | built from `<network>.hocon` by `build_network.mjs` | Resolved JSON. Never edit by hand. CORS `*`. |
| `links.json` | hand-written | `{"version":1,"networks":{"<network>":{}}}`. CORS `*`. |
| `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json` | written by the build | Optional discovery copies of manifest parts. CORS `*`. |
| `bridge/action-bridge.html`, `bridge/agent-manifest.json` | written by the build | Other sites load the page in a hidden frame. No frame blocking. |
| `bridge/bridge-actions.js` (+ one module per shared write) | hand-written | Shared reads and writes. Runs on the owning origin. |
| `site-actions.js` | hand-written | The page's own actions. Path is `actions.module`. |
| `runtime/` | copied unchanged | Protocol name is `nsdeploy`. |

The build writes its outputs next to the manifest and takes `--runtime <dir>` `[read]`. So `build-agents.mjs` renders each site's templates into `public/sites/<id>/`, then runs upstream `build_network.mjs <id>/<network>.hocon --manifest <id>/agent-manifest.json --runtime public/runtime`.

Network URL = folder holding `agent-manifest.json` + network name, for example `https://openroles-kestrel.40-160-36-148.sslip.io/kestrel_careers`. A caller refuses any name that is not an exact match.

## 3. Manifest fields the runtime reads

| Field | Rule |
|---|---|
| `networks[0].name`, `.front_man`, `.hocon` | Name equals the `.hocon` file name. `hocon` is `./<name>.network.json`. |
| `networks[0].description`, `.sample_queries` | Description is the chat's first line. Sample queries must equal `metadata.sample_queries` in the HOCON or the build fails. |
| `llm_router.base_url` | Default router. With `publisher_funded: true` the runtime calls it with no key and no `Authorization` header. |
| `llm_router.byok_router` | Where a visitor's own key goes. Required. Must differ from `base_url` when publisher-funded, or the build fails. |
| `llm_router.mock` | `false`. |
| `allowed_peers` + `peer_policy.mode: "closed"` | Exact origins of every partner and MCP server. Every other origin is refused. Each hop is checked against the calling network's own manifest. |
| `actions.version`, `.module`, `.bridge`, `.agentTools` | `1`, `./site-actions.js`, `./bridge/action-bridge.html` (only accepted value), and the action names that become `website_<name>` tools. A partner's agents get only names listed here. |
| `deployment.mode` | Must be `"static"`. This describes the agent bundle, not our hosting. |
| `linking`, `agent_mcp` | Required by the build. Protocols `nsdeploy-link/v1` and `nsdeploy-agent-mcp/v1`. `linking.imports` stays empty. |
| `brand`, `theme.primary` | Chat header name and `--ns-primary`. |

`link_labels`, `cruse` and `max_steps` are not manifest fields. They live in the network file (section 4).

## 4. Network file

Only a HOCON subset parses in the browser: comments, quoted or bare keys, triple-quoted strings, objects, arrays. No `include`, no `${}` substitution. Shared text goes in `commondefs.replacement_strings` and expands once, so no nested placeholders. `[read]`

- `llm_config.model_name`: required, or the runtime sends the placeholder `mock-1`.
- `max_steps`: model/tool round trips per agent call, default 12. A partner's agents are capped at the caller's value.
- `cruse: {version: 1}`: turns on the `render_cruse` tool. Component kinds include `table`, `choice`, `form`, `info`, `report`, `chart`. Only the front agent's presentation is shown. So `comparer` returns structured text and `scout` renders the table.
- `link_labels`: `{"<exact partner URL>": "Human name"}`. Shown on the consent card and used in the tool description. Missing label fails the build.
- Agents: `name`, `function.description`, `function.parameters` (one required string named `request`), `instructions`, `tools`. An agent nothing calls fails the build. Do not list `website_*` tools in `tools`. The runtime adds them, and every agent sees every one.
- Keep the template's `{grounding_rules}`, `{partner_rules}` and `{cruse_rules}` unchanged. Budget is about 5,000 characters of instructions per agent.
- A specialist sees only the `request` text, never the chat. Each delegation costs at least one more model call.

## 5. Site actions

`actions.module` exports `registerActions(actions)` and calls `actions.register({name, description, inputSchema, effect, execute})` once per action. `[read]`

- `effect`: `read` and `write` run at once with no dialog. Only `irreversible` waits for the visitor. The model cannot change the mark. Upstream itself notes the `write` gap against spec section 3.1.
- `inputSchema`: object schema, small keyword subset, no `pattern`, extra keys always rejected, `format` only `date` or `email`.
- Refuse by returning `{ok: false, reason}`. A thrown error or timeout becomes a receipt with status `unknown`, which the agent must not retry.
- Receipts: `succeeded` (check `result.ok`), `cancelled`, `unknown`. Each call gets a `requestId` in `execute`'s context, built as `<random UUID>:<index in the call>` (`runner.js:377`, `actions.js`) `[read]`. It is unique per call but not a bare UUID, so the action derives the API's `request_id` (a `uuid` column) from it in M4, or the column becomes text.
- Results are capped at 64 KB and last one turn.
- The runtime imports the module by URL in the browser, so actions are plain ES modules in `public/`, never part of the Next bundle. Company actions call the careers API with `fetch`. Scout actions read and write `localStorage` and fire a DOM event that the React page listens for.

## 6. Private context (`sly_data`)

- Deny by default. A peer gets only the keys named in the calling front agent's `allow.to_downstream.sly_data`. `[ran]`
- This runtime accepts the list form only. The dict form from the Neuro SAN reference throws `allowedKeys.includes is not a function`. `["*"]` passes everything. `[ran]`
- `linking.md` says a partner gets "no sly_data". The code forwards the allowed subset (`runner.js:473`). With no allow rule both agree. `[read]`
- The trace redacts `sly_data` values when a call crosses origins. `[read]`
- The stock chat sends a fixed demo value each turn (row 3 above). The engine API `window.__nsweb.engine.runTurn(text, {slyData})` does accept page-supplied values `[read]`. The `/conformance` page will use that call to show spec check 6: one field allowed, one denied, both inspected at the peer.
- The delegated request text is not filtered. So Scout's instructions and the `get_profile_shareable` result decide what a company sees. Tests will assert that name, email and phone appear in no LLM request body and no peer request.

## 7. Bridge: shared reads and writes

- After the visitor allows a peer, the caller loads the peer's `bridge/action-bridge.html` in a hidden frame and asks which actions it shares with the visitor's page origin. `[read]`
- Shared action = registered in `bridge/bridge-actions.js` with `availability: "bridge"`, the caller's exact origin in `callerOrigins`, and its name in the peer's `actions.agentTools`.
- A shared read runs in the hidden frame on the peer's origin. Ours call the careers API from there, so the API sees the company origin.
- A shared write (`write` or `irreversible`) opens the peer's own top-level window after an Open button in the chat. With `confirmsInWindow: true` the peer's own form is the confirmation. It has 3 minutes. It returns a reference and what was done, never what the visitor typed. Never `"*"` in a write's `callerOrigins`.
- The write window is plain DOM built by the bridge module, not a Next page. It can load the site's stylesheet.
- The bridge rejects a repeated `requestId`. `[read]`

## 8. Peer calls and limits

1. Consent card first: label, host, first 140 characters of the request. Nothing is fetched before Allow. "Always allow" lasts until reload.
2. Then the caller fetches the peer's manifest, network file and `links.json`, loads the bridge, and runs the peer's front agent with only the request text.
3. The peer runs on the caller's router and model. The peer's `llm_router` is ignored. A visitor key goes only to the caller's router.
4. Limits per visitor message: 4 partner calls, 1 per partner network, 24 agent calls, 90 s (checked when a call starts), depth 5. A cycle or over-limit call comes back as `Skipped <label>: ...`. A denied origin comes back as `Error from tool ...: Policy: <host> is not in ...'s allowed_peers`. `[read]`
5. One call per partner per message means search and apply are separate messages. That fits our flow.

## 9. Inference

Request from `runtime/llm.js` `[read]`: `POST <base_url>/chat/completions`, body `{model, messages, stream: true}` plus `tools` and `tool_choice: "auto"` when the agent has tools. No `max_tokens`. No `Authorization` header on a publisher-funded router.

Response it parses `[read]`: SSE lines starting with `data:`. It reads `choices[0].delta.content`, `choices[0].delta.tool_calls[]` (`index`, `id`, `function.name`, `function.arguments` pieces), `choices[0].finish_reason`, and top-level `model` and `usage`. `data: [DONE]` ends it. A non-200 `text/plain` body is shown to the visitor as written (first 300 characters).

Model name: the runtime sends the visitor's model, else the agent's, else the network's `llm_config.model_name`. Our proxy ignores it and uses `ANTHROPIC_MODEL`. The same name goes to `byok_router` when a visitor adds only a key, so it must be valid there. See DECISION 2.

## 10. Hosting headers and local dev

- CORS `*` on the public agent files in section 2. Not on business endpoints.
- `runtime/sandbox-worker.js`: `Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'`.
- Page CSP: allow our API and the BYOK routers in `connect-src`, and each partner origin in `connect-src` and `frame-src`. The runtime works under Trusted Types with the policy name `agentify-website`. Whether Next.js itself runs under `require-trusted-types-for 'script'` is `[assumed]` no. I will test it in M1 and report.
- The build accepts `http` only on `localhost`, `127.0.0.1` and `[::1]`. On loopback the runtime also copies a saved key into a host cookie shared across ports. Local plan: Scout on `http://localhost:3000`, Northwind, Kestrel and Brightline on `http://127.0.0.1:3001`, `:3002` and `:3003`, API on `http://localhost:8000`. Scout never shares a host name with a company. The three companies share one, which only matters in dev. `[::1]` cannot be used: Chrome ignores IPv6 literals in a CSP source list `[ran]`.
- One image with `SITE_ID` at runtime: one `next build` started with `SITE_ID=kestrel` and then `SITE_ID=brightline` rendered each site, and an unknown id returned HTTP 500 `[ran]`. Pages read `SITE_ID` per request (`lib/current-site.ts`). `next.config` rewrites are fixed at build time `[assumed]`, so the per-site agent file mapping in M1 goes through `proxy.ts` (Next 16's name for middleware) or a route handler.

## 11. Decisions I need from you

1. **Applicant details in the company window.** Recommended: follow upstream. The candidate types name, email and phone in the company's own window, with browser autofill hints. Nothing private ever leaves Scout. The alternative (Scout hands the stored fields to the company window with `postMessage` after the click) saves typing but adds a cross-origin channel for personal data and custom code around the runtime's window prompt.
2. **BYOK default.** Recommended: `byok_router` = hosted Otari (`https://api.otari.ai/api/v1`) and `llm_config.model_name` = `alibaba/qwen3.8-flash`, the upstream default. Visitors can still pick OpenRouter in the settings panel. The paid proxy ignores the name and runs Claude.
3. **Footer label.** Recommended: "Demo company: fictional data".
4. **Approve these notes** so M1 can start.
