# Devpost description (draft)

## OpenRoles: a hiring network with no job board in the middle

### What it does

Job boards sit between candidates and companies. They own the listings, the search and your CV.

OpenRoles removes the middle. Every company publishes its own careers agents on its own website. A candidate opens OpenRoles Scout, fills a short profile and asks one question:

> Remote React roles that sponsor visas, above $80k

Scout asks each company's agents directly. Before it contacts a company, a card names that company and shows the exact request. The candidate allows or declines each one. The answers come back as one comparison table: role, pay range, remote, visa sponsorship, fit score and missing skills. To apply, the company's own window opens, the candidate checks the details and confirms there.

Four live sites, four origins:

- OpenRoles Scout: https://openroles-scout.40-160-36-148.sslip.io
- Northwind Labs Careers: https://openroles-northwind.40-160-36-148.sslip.io
- Kestrel Health Careers: https://openroles-kestrel.40-160-36-148.sslip.io
- Brightline Fintech Careers: https://openroles-brightline.40-160-36-148.sslip.io

The three companies are fictional demos.

### The privacy promise

Your name, email, phone and CV never reach a company agent or an AI model.

- The profile is stored in two halves in your browser. The agents' actions can read only the shareable half: skills, years, location and visa need.
- "Fill from CV" reads the PDF on your device. Nothing is uploaded.
- When you apply, you type your details into the company's own form, on the company's own origin. Scout gets back a reference number and nothing else.
- Our end-to-end tests assert that no model request contains those values.

### How we built it

- Each site publishes a two-agent network as data (HOCON, built to JSON) with a manifest, and runs it with the challenge's browser runtime, copied unchanged.
- Scout names the three companies as peers. Its peer policy is closed: exactly those three origins.
- Each company shares three read actions and one write with Scout through the action bridge. Reads run in a hidden frame on the company's origin. The application opens the company's own window.
- Visitors chat with no key. Our default router is a small FastAPI proxy that accepts the OpenAI chat format, calls Claude through the official Anthropic SDK and streams the reply back. It has an origin allowlist, a per-visitor rate limit and a daily token budget. Visitors can switch to their own key at any time, and that key never touches our proxy.
- Fit scores are deterministic Python, not a model's opinion: the same profile always gets the same score.
- One Next.js app serves all four sites. FastAPI and Postgres back them. Everything runs on one VPS.

### Conformance

Scout has a live page, `/conformance`, with one button for each interoperability check in section 6 of the MVP profile. All seven pass, and each shows what the runtime actually did: the consent decision, the files fetched from the second origin, where the key went, which private field crossed, and the errors for an invalid network, a cycle, an over-budget call and a denied origin.

### Challenges

- The runtime gives a visitor message 90 seconds, including the time spent reading consent cards. We keep each company's answer to one or two model calls.
- The spec has no channel for passing personal details between sites, by design. So we turned that into the product's promise: details are typed only on the company's own origin.
- A strict Content-Security-Policy with a nonce, on a framework site, while still letting partner sites frame the action bridge.

### What we learned

Publishing agents as data changes who owns the conversation. The company's instructions, the company's data and the company's confirmation step all stay on the company's site. The caller brings only the visitor and the visitor's consent.

### What's next

- A bridge for real applicant tracking systems, so any company with a public job feed can publish a careers network.
- An MCP endpoint for role search.
- A model compatibility declaration per network.

### Built with

Next.js, TypeScript, Tailwind CSS, shadcn/ui, FastAPI, PostgreSQL, the Anthropic Python SDK, Playwright, the Open Agentic Web browser runtime, Docker, Dokploy.
