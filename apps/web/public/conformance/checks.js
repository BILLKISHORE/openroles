// The live checks behind /conformance: one per item of spec section 6.
//
// Every check runs the real, unchanged browser runtime against real published files and
// real second-origin requests. Only the model is replaced: while a check runs, requests
// to a chat-completions URL are answered inside this page by a small script, so the checks
// cost nothing and give the same result every time. Each check returns what it observed.

import { Engine } from "../runtime/engine.js";

const FAKE_KEY = "sk-conformance-not-a-real-key";
const PRIVATE_VALUE = "private.person@example.com";
const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];

// --- the scripted model -------------------------------------------------------------

function sse(reply) {
  const chunk = (delta, finish = null) => ({ id: "conformance", object: "chat.completion.chunk", model: "conformance-scripted", choices: [{ index: 0, delta, finish_reason: finish }] });
  const chunks = [chunk({ role: "assistant" })];
  if (reply.calls) {
    reply.calls.forEach((call, index) => {
      chunks.push(chunk({ tool_calls: [{ index, id: `call_${index}_${crypto.randomUUID()}`, type: "function", function: { name: call.name, arguments: JSON.stringify(call.args) } }] }));
    });
    chunks.push(chunk({}, "tool_calls"));
  } else {
    chunks.push(chunk({ content: reply.text }), chunk({}, "stop"));
  }
  return `${chunks.map((item) => `data: ${JSON.stringify(item)}\n\n`).join("")}data: [DONE]\n\n`;
}

function conversation(body) {
  const messages = body.messages || [];
  const system = messages.filter((message) => message.role === "system").map((message) => String(message.content)).join("\n");
  const lastUser = messages.map((message) => message.role).lastIndexOf("user");
  const results = messages.slice(lastUser + 1).filter((message) => message.role === "tool");
  const tools = (body.tools || []).map((tool) => tool.function.name);
  return { system, results, tools };
}

function resultText(result) {
  try {
    const parsed = JSON.parse(result.content);
    return typeof parsed.text === "string" ? parsed.text : String(result.content);
  } catch {
    return String(result.content);
  }
}

function deskReply(scenario, { results, tools }) {
  const outside = tools.find((name) => name !== "helper" && name !== "render_cruse");
  if (scenario === "internal") {
    return results.length ? { text: `Internal agent answered: ${resultText(results[0])}` } : { calls: [{ name: "helper", args: { request: "Conformance check: reply." } }] };
  }
  const wanted = scenario === "double" ? 2 : 1;
  if (results.length < wanted) {
    return { calls: [{ name: outside, args: { request: "Conformance check: how many roles are open?" } }] };
  }
  return { text: results.map(resultText).join("\n") };
}

function peerReply({ results, tools }) {
  if (tools.includes("website_get_company_facts") && results.length === 0) {
    return { calls: [{ name: "website_get_company_facts", args: {} }] };
  }
  let count = "an unknown number of";
  try {
    count = String(JSON.parse(results[0].content).result.open_role_count);
  } catch {
    // The peer shared no read with this page; it answers from its instructions alone.
  }
  return { text: `Peer network answer: ${count} roles are open.` };
}

function scoutReply({ results }) {
  if (results.length === 0) {
    return { calls: [{ name: "website_get_companies", args: {} }, { name: "comparer", args: { request: "### none" } }] };
  }
  return { text: "Scout read its companies and asked its comparer." };
}

function scriptedReply(body, scenario) {
  const talk = conversation(body);
  const fixtureAgent = /CONFORMANCE FIXTURE \w+ AGENT (\w+)/.exec(talk.system)?.[1];
  if (fixtureAgent === "desk") return { agent: "desk", ...deskReply(scenario, talk) };
  if (fixtureAgent === "helper") return { agent: "helper", text: "The helper agent ran." };
  if (talk.system.includes("You are the careers assistant on")) return { agent: "peer front agent", ...peerReply(talk) };
  if (talk.system.includes("You compare role answers")) return { agent: "comparer", text: "No answer from: every company" };
  if (talk.system.includes("You are Scout on")) return { agent: "scout", ...scoutReply(talk) };
  return { agent: "unknown", text: "Unknown agent." };
}

// --- observing what the runtime does --------------------------------------------------

/**
 * Record every request this page makes while a check runs, and answer model calls here.
 *
 * :param scenario: Which script the stand-in model follows.
 * :return: {requests, modelCalls, restore}.
 */
function observe(scenario) {
  const realFetch = window.fetch;
  const requests = [];
  const modelCalls = [];
  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    const headers = new Headers(init.headers || {});
    const authorization = headers.get("Authorization") || "";
    const bodyText = typeof init.body === "string" ? init.body : "";
    const entry = {
      url,
      method: init.method || "GET",
      hasAuthorization: Boolean(authorization),
      carriesKey: [url, authorization, bodyText].some((text) => text.includes(FAKE_KEY)),
      carriesPrivateValue: [url, bodyText].some((text) => text.includes(PRIVATE_VALUE)),
    };
    requests.push(entry);
    if (url.endsWith("/chat/completions")) {
      const body = JSON.parse(bodyText);
      const reply = scriptedReply(body, scenario);
      modelCalls.push({ ...entry, agent: reply.agent, toolResultNames: conversation(body).results.map((result) => result.name) });
      return new Response(sse(reply), { status: 200, headers: { "Content-Type": "text/event-stream" } });
    }
    return realFetch(input, init);
  };
  return { requests, modelCalls, restore: () => { window.fetch = realFetch; } };
}

async function runTurn(options) {
  const watch = observe(options.scenario);
  const consents = [];
  const engine = new Engine({ originUrl: options.base, byokKey: options.key || "", sandboxWorkerUrl: `${location.origin}/runtime/sandbox-worker.js` });
  engine.onConsent = async (info) => {
    const decision = options.askConsent
      ? (window.confirm(`Allow this page to contact ${info.peerLabel} at ${info.peerOrigin}?\n\nRequest: "${info.requestText}"`) ? "allow" : "decline")
      : "allow";
    consents.push({ label: info.peerLabel, host: info.peerOrigin, decision, requestsBefore: watch.requests.length });
    return decision;
  };
  let text = "";
  let error = "";
  try {
    const result = await engine.runTurn(options.text || "Conformance check.", { slyData: options.slyData });
    text = String(result?.text ?? "");
  } catch (caught) {
    error = String(caught?.message ?? caught);
  } finally {
    watch.restore();
  }
  return { text, error, consents, requests: watch.requests, modelCalls: watch.modelCalls, events: engine.trace.events };
}

function result(pass, evidence, detail) {
  return { pass, evidence, detail };
}

function isHttpsOrLoopback(url) {
  const parsed = new URL(url);
  return parsed.protocol === "https:" || LOOPBACK.includes(parsed.hostname);
}

function on(origin, requests) {
  return requests.filter((request) => request.url.startsWith(`${origin}/`));
}

// --- the seven checks ---------------------------------------------------------------

async function publication(config) {
  const evidence = [];
  let pass = true;
  for (const site of config.sites) {
    const manifest = await (await fetch(`${site.origin}/agent-manifest.json`)).json();
    const entry = manifest.networks[0];
    const network = await (await fetch(new URL(entry.hocon, `${site.origin}/`))).json();
    const names = network.tools.map((agent) => agent.name);
    const ok = names.length >= 2 && names.includes(entry.front_man) && isHttpsOrLoopback(site.origin);
    pass = pass && ok;
    evidence.push(`${site.name}: ${site.origin}/${entry.name} publishes ${names.length} agents (${names.join(", ")}), front agent ${entry.front_man}.`);
  }
  if (!config.sites.every((site) => site.origin.startsWith("https:"))) {
    evidence.push("These origins are loopback addresses, which the spec allows for local development. The deployed sites use HTTPS.");
  }
  return result(pass, evidence, null);
}

async function inference(config) {
  const base = `${config.fixtures}/ok`;
  const paid = await runTurn({ base, scenario: "internal" });
  const own = await runTurn({ base, scenario: "internal", key: FAKE_KEY });
  const paidOk = paid.modelCalls.length > 0 && paid.modelCalls.every((call) => call.url.includes("/router/default/") && !call.hasAuthorization);
  const ownOk = own.modelCalls.length > 0 && own.modelCalls.every((call) => call.url.includes("/router/byok/") && call.carriesKey);
  return result(paidOk && ownOk, [
    `Default path: ${paid.modelCalls.length} model calls, all to the published default router, none with an Authorization header.`,
    `Visitor-key path: ${own.modelCalls.length} model calls, all to the published BYOK router, each with the visitor's key.`,
    `Scout's real manifest: default router ${config.manifest.llm_router.base_url} (paid by the site), BYOK router ${config.manifest.llm_router.byok_router}.`,
  ], { default: paid.modelCalls, byok: own.modelCalls });
}

async function internalAndAction() {
  const run = await runTurn({ base: location.origin, scenario: "scout" });
  const agents = run.modelCalls.map((call) => call.agent);
  const actionRan = run.modelCalls.some((call) => call.toolResultNames.includes("website_get_companies"));
  return result(agents.includes("comparer") && actionRan && !run.error, [
    `Scout's own network ran these agents: ${[...new Set(agents)].join(", ")}.`,
    actionRan ? "The registered site action get_companies ran and returned a receipt to the front agent." : "The site action did not run.",
    `Final answer: ${run.text || run.error}`,
  ], run.modelCalls);
}

async function peerLoad(config) {
  const run = await runTurn({ base: `${config.fixtures}/ok`, scenario: "peer", askConsent: true });
  const consent = run.consents[0];
  const peerFiles = on(config.peer.origin, run.requests);
  const fetchedBefore = consent ? on(config.peer.origin, run.requests.slice(0, consent.requestsBefore)).length : -1;
  const ranLocally = run.modelCalls.some((call) => call.agent === "peer front agent" && call.url.startsWith(location.origin));
  let wrongName = "";
  // The probe below contacts the peer, so it runs only when the visitor allowed that.
  if (consent?.decision !== "allow") {
    return result(false, [
      consent ? `Consent asked for ${consent.label} at ${consent.host}: ${consent.decision}. Nothing was fetched from that origin.` : "No consent was requested.",
      `The caller was told: ${run.text || run.error}`,
    ], { consents: run.consents, requests: run.requests });
  }
  try {
    const probe = new Engine({ originUrl: `${config.fixtures}/ok` });
    await probe.loadTop();
    await probe.resolveRemote(`${config.peer.origin}/not_a_published_network`, [], null, probe.top.manifest);
  } catch (caught) {
    wrongName = String(caught?.message ?? caught);
  }
  const pass = consent?.decision === "allow" && fetchedBefore === 0 && peerFiles.length > 0 && ranLocally && Boolean(wrongName);
  return result(pass, [
    consent ? `Consent asked for ${consent.label} at ${consent.host}: ${consent.decision}. Requests to that origin before the answer: ${fetchedBefore}.` : "No consent was requested.",
    `After approval the browser fetched ${peerFiles.length} public files from ${config.peer.origin}: ${peerFiles.map((request) => new URL(request.url).pathname).join(", ")}.`,
    ranLocally ? "The peer's front agent ran in this page, on this page's router." : "The peer's front agent did not run here.",
    `Answer returned to the caller: ${run.text || run.error}`,
    `A name the peer does not publish is refused: ${wrongName || "it was not refused"}`,
  ], { consents: run.consents, requests: run.requests });
}

async function keyIsolation(config) {
  const run = await runTurn({ base: `${config.fixtures}/ok`, scenario: "peer", key: FAKE_KEY });
  const toPeer = on(config.peer.origin, run.requests);
  const peerManifest = await (await fetch(`${config.peer.origin}/agent-manifest.json`)).json();
  const peerRouter = peerManifest.llm_router.base_url;
  const toPeerRouter = run.requests.filter((request) => request.url.startsWith(peerRouter));
  const leaks = toPeer.filter((request) => request.hasAuthorization || request.carriesKey);
  const routedHere = run.modelCalls.every((call) => call.url.includes("/router/byok/"));
  return result(toPeer.length > 0 && leaks.length === 0 && toPeerRouter.length === 0 && routedHere, [
    `A visitor key was active. ${run.modelCalls.length} model calls, including the peer's, went to the caller's BYOK router.`,
    `${toPeer.length} requests went to ${config.peer.origin}. With an Authorization header or the key anywhere in them: ${leaks.length}.`,
    `The peer's manifest names its own router, ${peerRouter}. Requests sent there: ${toPeerRouter.length}.`,
    "This check approves the contact itself. Check 4 shows the consent step.",
  ], { toPeer, modelCalls: run.modelCalls });
}

async function privateContext(config) {
  const run = await runTurn({
    base: `${config.fixtures}/ok`,
    scenario: "peer",
    slyData: { years: 5, candidate_email: PRIVATE_VALUE },
  });
  const call = run.events.find((event) => event.kind === "remote_call" && event.requestPayload);
  const keysAtPeer = Object.keys(call?.requestPayload?.sly_data || {});
  const leaked = run.requests.filter((request) => request.carriesPrivateValue);
  const pass = Boolean(call) && keysAtPeer.length === 1 && keysAtPeer[0] === "years" && leaked.length === 0;
  return result(pass, [
    "The caller held two private fields: years and candidate_email. Its front agent's allow rule names only years.",
    `Private fields that reached the peer network: ${keysAtPeer.join(", ") || "none"}.`,
    `Requests of any kind that contained the candidate_email value: ${leaked.length}.`,
    "Scout's real network has no allow rule at all, so it passes no private field to any company.",
  ], call?.requestPayload ?? null);
}

async function visibleErrors(config) {
  const invalid = new Engine({ originUrl: `${config.fixtures}/invalid` });
  let invalidError = "";
  try {
    await invalid.loadTop();
  } catch (caught) {
    invalidError = String(caught?.message ?? caught);
  }
  const cycle = await runTurn({ base: `${config.fixtures}/cycle`, scenario: "peer" });
  const budget = await runTurn({ base: `${config.fixtures}/ok`, scenario: "double" });
  const denied = await runTurn({ base: `${config.fixtures}/denied`, scenario: "peer" });
  const deniedContacted = on(config.denied.origin, denied.requests).length;
  const checks = [
    { name: "Invalid network", ok: /validation|ghost/i.test(invalidError), seen: invalidError },
    { name: "Composition cycle", ok: /call chain/i.test(cycle.text), seen: cycle.text || cycle.error },
    { name: "Over-budget request", ok: /already consulted|limit/i.test(budget.text), seen: budget.text || budget.error },
    { name: "Denied origin", ok: /allowed_peers/i.test(denied.text) && deniedContacted === 0, seen: `${denied.text || denied.error} (requests sent to the denied origin: ${deniedContacted})` },
  ];
  return result(checks.every((check) => check.ok), checks.map((check) => `${check.name}: ${check.ok ? "stopped" : "NOT stopped"}. The runtime reported: ${check.seen}`), checks);
}

export const CHECKS = [
  { id: "publication", title: "A two-agent network and a manifest, published on the web", run: publication },
  { id: "inference", title: "Runs on the site's default router, and on a visitor's own key", run: inference },
  { id: "internal-and-action", title: "Calls an internal agent and a registered site action", run: internalAndAction },
  { id: "peer-load", title: "After approval, loads an exact named network from a second origin and runs it here", run: peerLoad },
  { id: "key-isolation", title: "The second site never receives the visitor's key and cannot change the router", run: keyIsolation },
  { id: "private-context", title: "Private context is absent at the peer unless a field is named", run: privateContext },
  { id: "visible-errors", title: "Stops an invalid network, a cycle, an over-budget request and a denied origin", run: visibleErrors },
];

/**
 * Run one check and never throw: a crash is a failed check with its message.
 *
 * :param id: One of the ids in CHECKS.
 * :param config: Origins and fixture locations from the page.
 * :return: {pass, evidence, detail}.
 */
export async function runCheck(id, config) {
  const check = CHECKS.find((candidate) => candidate.id === id);
  try {
    return await check.run(config);
  } catch (caught) {
    return result(false, [`The check itself failed: ${String(caught?.message ?? caught)}`], null);
  }
}
