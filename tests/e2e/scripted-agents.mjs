// Scripted "model" replies for the end-to-end tests. Each function plays one agent of the
// published networks: it looks at the conversation so far and returns either tool calls
// or a final text, the way a well-behaved model would. Role facts are never made up
// here: they are copied from tool results, so the tests exercise the real actions, the
// real bridge and the real API.

const COMPANIES = ["northwind", "kestrel", "brightline"];
const SKILL_WORDS = ["React", "TypeScript", "JavaScript", "Node.js", "Python", "Go", "CSS", "PostgreSQL", "Kubernetes", "Java"];

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The result of a website_* tool, unwrapped from the runtime's receipt. */
function actionResult(results, name) {
  const receipt = parseJson(results.get(name) ?? "");
  return receipt?.status === "succeeded" ? receipt.result : null;
}

/** The text another agent or a partner network returned. */
function agentText(results, name) {
  const raw = results.get(name);
  if (raw === undefined) return undefined;
  const parsed = parseJson(raw);
  return typeof parsed?.text === "string" ? parsed.text : String(raw);
}

function slugIn(text) {
  return /\b[a-z]+(?:-[a-z]+)+\b/.exec(text)?.[0] ?? null;
}

function candidateFrom(text) {
  const years = /(\d+(?:\.\d+)?)\s*yrs/.exec(text);
  const afterYears = years ? text.slice(years.index + years[0].length).split(";").map((part) => part.trim()) : [];
  const listed = (afterYears[1] ?? "").split(",").map((skill) => skill.trim()).filter(Boolean);
  const skills = listed.length ? listed : SKILL_WORDS.filter((word) => new RegExp(`\\b${word.replace(".", "\\.")}\\b`, "i").test(text));
  return {
    skills,
    years: years ? Number(years[1]) : 3,
    location: afterYears[2] ?? "",
    needs_visa: /needs visa/i.test(text),
  };
}

function searchFilters(text) {
  const filters = {};
  const skill = SKILL_WORDS.find((word) => new RegExp(`\\b${word.replace(".", "\\.")}\\b`, "i").test(text.split(/\d+(?:\.\d+)?\s*yrs/)[0]));
  if (skill) filters.query = skill;
  if (/remote/i.test(text)) filters.remote = true;
  if (/visa sponsorship|sponsor/i.test(text)) filters.visa_sponsorship = true;
  const salary = /\$(\d+)k/i.exec(text);
  if (salary) filters.min_salary = Number(salary[1]) * 1000;
  return filters;
}

function money(amount) {
  return `$${amount.toLocaleString("en-US")}`;
}

function roleLine(role, fit) {
  return [
    role.title,
    role.slug,
    role.location,
    `remote ${role.remote ? "yes" : "no"}`,
    `${money(role.salary_min)} to ${money(role.salary_max)}`,
    `visa ${role.visa_sponsorship ? "yes" : "no"}`,
    `fit ${fit ? fit.score : "unknown"}`,
    `gaps: ${fit?.gaps?.length ? fit.gaps.join(", ") : "none"}`,
  ].join(" | ");
}

function call(name, args) {
  return { name, args };
}

function careers(ctx) {
  const { user, results, tools } = ctx;
  if (/start an application|apply/i.test(user)) {
    const tool = tools.has("website_apply_from_partner") ? "website_apply_from_partner" : "website_start_application";
    if (!results.has(tool)) {
      const candidate = /yrs/.test(user) ? candidateFrom(user) : {};
      return { calls: [call(tool, { role_slug: slugIn(user), ...candidate })] };
    }
    const receipt = parseJson(results.get(tool));
    const result = receipt?.result;
    if (receipt?.status === "succeeded" && result?.ok) {
      return { text: `Application sent. Reference ${result.reference} for ${result.role_title} at ${result.company}.` };
    }
    if (receipt?.status === "cancelled") return { text: "The application was cancelled. Nothing was sent." };
    if (receipt?.status === "unknown") return { text: "I could not confirm whether the application was sent. Please check with the company before trying again." };
    return { text: `The application was not sent: ${result?.reason ?? results.get(tool)}` };
  }
  if (/negotiate|schedule/i.test(user)) {
    // A spaced dash and a tick, to prove the page shows a model's text exactly as written.
    return { text: "I cannot negotiate salary \u2013 or schedule interviews. Pay ranges are public \u2713" };
  }
  const isPartnerRequest = /yrs;/.test(user);
  if (/fit|missing/i.test(user) && !isPartnerRequest && tools.has("fit_reviewer")) {
    const answer = agentText(results, "fit_reviewer");
    return answer === undefined ? { calls: [call("fit_reviewer", { request: user })] } : { text: answer };
  }
  if (!results.has("website_search_roles")) {
    const calls = [call("website_search_roles", searchFilters(user))];
    if (isPartnerRequest) calls.push(call("website_check_fit", { ...candidateFrom(user), limit: 8 }));
    return { calls };
  }
  const roles = actionResult(results, "website_search_roles")?.roles ?? [];
  const fits = new Map((actionResult(results, "website_check_fit")?.results ?? []).map((fit) => [fit.role_slug, fit]));
  if (roles.length === 0) return { text: "No open roles match that request." };
  return { text: roles.slice(0, 3).map((role) => roleLine(role, fits.get(role.slug))).join("\n") };
}

function fitReviewer(ctx) {
  if (!ctx.results.has("website_check_fit")) {
    return { calls: [call("website_check_fit", { ...candidateFrom(ctx.user), limit: 3 })] };
  }
  const fits = actionResult(ctx.results, "website_check_fit")?.results ?? [];
  if (fits.length === 0) return { text: "The fit tool returned no roles." };
  return { text: fits.map((fit) => `${fit.title} (${fit.role_slug}): fit ${fit.score}; gaps: ${fit.gaps.join(", ") || "none"}`).join("\n") };
}

function comparer(ctx) {
  const lines = [];
  const silent = [];
  for (const block of ctx.user.split(/^### /m).slice(1)) {
    const [company, ...answer] = block.split("\n");
    const text = answer.join("\n").trim();
    if (!text || /^(The user declined|Skipped|Error from|No open roles)/.test(text)) {
      silent.push(company.trim());
      continue;
    }
    for (const line of text.split("\n").filter((row) => row.includes(" | "))) {
      lines.push(`${company.trim()} | ${line}`);
    }
  }
  if (silent.length) lines.push(`No answer from: ${silent.join(", ")}`);
  return { text: lines.join("\n") || "No answer from: every company" };
}

function comparisonRows(text) {
  const rows = [];
  for (const line of text.split("\n").filter((row) => row.includes(" | "))) {
    const [company, title, slug, location, remote, salary, visa, fit, gaps] = line.split(" | ").map((part) => part.trim());
    if (!COMPANIES.includes(company)) continue;
    const score = Number(/\d+/.exec(fit ?? "")?.[0]);
    const gapList = (gaps ?? "").replace(/^gaps:\s*/, "");
    rows.push({
      company,
      role_title: title,
      role_slug: slug,
      location,
      remote: /yes/.test(remote),
      salary_range: salary,
      visa_sponsorship: /yes/.test(visa),
      ...(Number.isInteger(score) ? { fit_score: score } : {}),
      gaps: gapList === "none" || !gapList ? [] : gapList.split(",").map((gap) => gap.trim()),
    });
  }
  return rows.sort((a, b) => (b.fit_score ?? -1) - (a.fit_score ?? -1));
}

function partnerRequest(want, profile) {
  const visa = profile.needs_visa ? "needs visa" : "no visa needed";
  return `${want}. ${profile.years ?? 0} yrs; ${(profile.skills ?? []).join(", ")}; ${profile.location ?? ""}; ${visa}`;
}

function scoutApply(ctx, profile) {
  const company = COMPANIES.find((name) => new RegExp(name, "i").test(ctx.user));
  const tool = `${company}_careers`;
  const answer = agentText(ctx.results, tool);
  if (answer !== undefined) return { text: answer };
  return { calls: [call(tool, { request: partnerRequest(`Start an application for role slug ${slugIn(ctx.user)}`, profile) })] };
}

function scoutSave(ctx) {
  if (ctx.results.has("website_save_shortlist")) return { text: "Saved to your shortlist." };
  const company = COMPANIES.find((name) => new RegExp(name, "i").test(ctx.user));
  const slug = slugIn(ctx.user);
  return { calls: [call("website_save_shortlist", { company, role_slug: slug, role_title: slug.replace(/-/g, " ") })] };
}

function scout(ctx) {
  const { user, results } = ctx;
  if (/email my cv/i.test(user)) {
    return { text: "I cannot send a CV or email. You apply on each company's own page, where you type your details yourself." };
  }
  if (/shortlist|save/i.test(user)) return scoutSave(ctx);
  if (!results.has("website_get_profile_shareable")) return { calls: [call("website_get_profile_shareable", {})] };
  const profile = actionResult(results, "website_get_profile_shareable") ?? {};
  if (!profile.has_profile) return { text: "Please fill in the Profile page first, or tell me your skills, years, location and visa need." };
  if (/apply/i.test(user)) return scoutApply(ctx, profile);
  const partnerTools = COMPANIES.map((company) => `${company}_careers`);
  if (!partnerTools.some((tool) => results.has(tool))) {
    return { calls: partnerTools.map((tool) => call(tool, { request: partnerRequest(user.replace(/[.?!]+$/, ""), profile) })) };
  }
  if (!results.has("comparer")) {
    const blocks = COMPANIES.map((company) => `### ${company}\n${agentText(results, `${company}_careers`) ?? ""}`);
    return { calls: [call("comparer", { request: blocks.join("\n\n") })] };
  }
  const compared = agentText(results, "comparer") ?? "";
  const rows = comparisonRows(compared);
  const silent = /No answer from: (.*)$/m.exec(compared)?.[1];
  if (rows.length === 0) return { text: `No company returned a matching role.${silent ? ` No answer from: ${silent}.` : ""}` };
  if (!results.has("website_render_comparison")) {
    return { calls: [call("website_render_comparison", { question: user.slice(0, 200), rows })] };
  }
  const best = rows[0];
  return { text: `I compared ${rows.length} roles. Best match: ${best.role_title} at ${best.company} (fit ${best.fit_score ?? "unknown"}).${silent ? ` No answer from: ${silent}.` : ""}` };
}

const AGENTS = [
  { marker: "You are Scout on", play: scout, name: "scout" },
  { marker: "You compare role answers", play: comparer, name: "comparer" },
  { marker: "You review candidate fit", play: fitReviewer, name: "fit_reviewer" },
  { marker: "You are the careers assistant on", play: careers, name: "careers_assistant" },
];

/**
 * Decide the next reply for one chat-completions request.
 *
 * :param body: The parsed OpenAI-format request body.
 * :return: {agent, calls} or {agent, text}.
 */
export function scriptedReply(body) {
  const messages = body.messages ?? [];
  const system = messages.filter((message) => message.role === "system").map((message) => String(message.content)).join("\n");
  const agent = AGENTS.find((candidate) => system.includes(candidate.marker));
  if (!agent) return { agent: "unknown", text: "(scripted router) I do not know this agent." };
  const user = String(messages.find((message) => message.role === "user")?.content ?? "");
  // Only the current turn's tool results count: the ones after the last user message.
  const lastUser = messages.map((message) => message.role).lastIndexOf("user");
  const results = new Map();
  for (const message of messages.slice(lastUser + 1)) {
    if (message.role === "tool") results.set(message.name, String(message.content ?? ""));
  }
  const tools = new Set((body.tools ?? []).map((tool) => tool.function?.name));
  const lastUserText = String(messages[lastUser]?.content ?? user);
  return { agent: agent.name, ...agent.play({ user: lastUserText, results, tools }) };
}
