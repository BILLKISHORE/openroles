# Lessons

Append-only. Concrete rules for this repo.

- Chrome ignores IPv6 literals such as `http://[::1]:3002` in a Content-Security-Policy source list. Local sites must use `localhost` and `127.0.0.1` only.
- `proxy.ts` runs again on the path it rewrites to. Never block or re-handle the rewrite target there; let the route handler answer.
- After any command that rebuilds agent files, check which model router they point at. `pnpm test:e2e` points them at the scripted router; `pnpm agents:build` points them back at the API.
- The runtime closes a partner's action window as soon as the action returns. Show the receipt first and return the result afterwards.
- A shared write must create its idempotency key on the owning origin. Never take it from the calling site's request id.
- ESLint must ignore `.next-*`, `public/runtime` and `agent-sites`, or it crawls build output and the vendored runtime.
- Do not use `pkill -f` with a broad pattern on this machine. Kill by saved PID.
- Starting Docker Desktop here also starts the user's other containers. Start it once per session and quit it at the end.
- The user wants no emojis anywhere, including text the upstream runtime prints, and no em dashes. `public/assistant/mount.js` strips both from the runtime's output.
- Fonts are Inter and Instrument Serif, matching the user's autoreply site.
