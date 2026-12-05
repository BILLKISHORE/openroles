# Upstream

Challenge repo: https://github.com/cognizant-ai-labs/agentic-web

Local clone: `../agentic-web` (sibling of this repo).

## Pinned commit

| Field | Value |
|---|---|
| Commit | `973af218c654c3da30b013b7361a5f002bad2f94` |
| Commit date | 2026-12-05 10:56:41 -0800 |
| Recorded | 2026-12-06 (M0) |
| Spec | MVP Profile 0.3, 18 November 2026 |
| Runtime base | nsdeploy `53a787c` (2026-11-11) plus the skill's edits, see `skills/agentify-website/runtime/README.md` |

## History

| Milestone | Commit | Diff against previous pin | Effect on us |
|---|---|---|---|
| Plan time | `ffae6f28aeb936b8ed05708c0b88a411736d1f34` | n/a | n/a |
| M0 | `973af218c654c3da30b013b7361a5f002bad2f94` | `docs/agentic_websites.md` only, 4 lines added (three new site listings) | None. Spec, runtime, scripts and templates are unchanged. |

## How to re-check at each milestone

```bash
git -C ../agentic-web pull
git -C ../agentic-web diff --stat <pinned commit> HEAD
git -C ../agentic-web diff <pinned commit> HEAD -- docs/worldwide_agentic_web_mvp_spec.md skills/ README.md
```

If `skills/agentify-website/runtime/` changed, copy it again into `apps/web/public/runtime/` unchanged and rerun `node scripts/check-all.mjs`.

The official validation script is not published yet. The README says it will be in the repo before the deadline. Check for it at every milestone.
