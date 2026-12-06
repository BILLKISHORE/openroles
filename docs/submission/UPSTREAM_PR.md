# Pull request for the upstream site list (draft, not opened)

Target: https://github.com/cognizant-ai-labs/agentic-web, file `docs/agentic_websites.md`.

Open this only after the sites are deployed and `node scripts/check-all.mjs` passes on the deployed URLs. Match the table columns of the file as it stands on the day: it changes often.

## Title

Add OpenRoles (Scout and three careers sites) to agentic_websites.md

## Body

Adds four linked sites that form a small hiring network.

- OpenRoles Scout is the caller. It asks each company's careers network, with one consent card per company, and compares the answers.
- Northwind Labs, Kestrel Health and Brightline Fintech are fictional demo companies. Each publishes a two-agent careers network and shares three reads and one application write with Scout through the action bridge.

All four use the skill's runtime unchanged and pass `build_network.mjs --check` and `check_partner.mjs`. Scout has a live page for the seven section 6 checks at `/conformance`.

## Rows to add

| Site | URL | Network URL | What it does |
|---|---|---|---|
| OpenRoles Scout | https://openroles-scout.51-79-254-198.sslip.io | https://openroles-scout.51-79-254-198.sslip.io/openroles_scout | Asks several companies' careers agents at once, compares roles by pay, remote work, visa sponsorship and fit, and starts an application in the company's own window. |
| Northwind Labs Careers (demo) | https://openroles-northwind.51-79-254-198.sslip.io | https://openroles-northwind.51-79-254-198.sslip.io/northwind_careers | Careers network of a fictional company: role search, fit check and applications. |
| Kestrel Health Careers (demo) | https://openroles-kestrel.51-79-254-198.sslip.io | https://openroles-kestrel.51-79-254-198.sslip.io/kestrel_careers | Careers network of a fictional company: role search, fit check and applications. |
| Brightline Fintech Careers (demo) | https://openroles-brightline.51-79-254-198.sslip.io | https://openroles-brightline.51-79-254-198.sslip.io/brightline_careers | Careers network of a fictional company: role search, fit check and applications. |
