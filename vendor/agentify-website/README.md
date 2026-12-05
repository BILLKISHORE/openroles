# Vendored upstream build tools

`scripts/` and `templates/` are copied unchanged from
`skills/agentify-website/` in https://github.com/cognizant-ai-labs/agentic-web
(Apache 2.0, see `LICENSE`). The pinned commit is in `docs/UPSTREAM.md`.

They are here so the agent files can be built inside a container, where the sibling
clone does not exist. Do not edit them. `node scripts/check-upstream.mjs` compares this
folder and `apps/web/public/runtime/` with the clone in `../agentic-web`.
