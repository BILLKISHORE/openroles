// The edit decision list. Writes src/timeline.json for the composition and out/subtitles.srt + out/narration.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const FPS = 30;
const SCOUT = "#4338ca", KESTREL = "#be123c";

// kind "clip": a stretch of public/main.mp4 from `a` to `b` seconds, played at `rate`.
// cues: [startSeconds, endSeconds, text], relative to the scene. tags: [startSeconds, text] in the side column.
const scenes = [
  { id: "intro", kind: "intro", seconds: 9, cues: [
    [0.2, 3.6, "Job boards sit between you and the company."],
    [3.8, 8.9, "OpenRoles removes the middle. Every company publishes its own careers agents."]] },
  { id: "home", kind: "clip", label: "Scout", color: SCOUT, a: 0.2, b: 9.11, rate: 1.782, cues: [
    [0.1, 4.9, "Scout is the candidate's side. It asks each company's agents for you."]],
    tags: [[0.6, "Four live sites, four origins"]] },
  { id: "company", kind: "clip", label: "A company site", color: KESTREL, a: 178.61, b: 185.03, rate: 1.284, cues: [
    [0.1, 4.9, "Each company keeps its own site, its own data and its own agent."]],
    tags: [[0.5, "Kestrel Health, a fictional demo company"]] },
  { id: "profile", kind: "clip", label: "Profile", color: SCOUT, a: 14.18, b: 35.46, rate: 1.9523, cues: [
    [0.1, 4.8, "My profile lives in this browser. These fields go only to companies I allow."],
    [5.0, 10.7, "My name, email and phone are private. No agent can read them."]],
    tags: [[0.6, "Shared only after I allow a company"], [5.2, "Private: stays in this browser"]] },
  { id: "ask", kind: "clip", label: "Ask", color: SCOUT, a: 42.91, b: 48.8, rate: 0.9817, cues: [
    [0.1, 5.9, "I ask once: remote React roles that sponsor visas, above eighty thousand dollars."]] },
  { id: "plan", kind: "clip", label: "Ask", color: SCOUT, a: 48.8, b: 53.47, rate: 2.335, speedNote: true, cues: [],
    tags: [[0.1, "Scout reads its list of companies"]] },
  { id: "consent", kind: "clip", label: "Consent", color: SCOUT, a: 53.47, b: 64.38, rate: 1.049, cues: [
    [0.0, 5.4, "Before Scout contacts a company, a card names it and shows the exact request."],
    [5.6, 10.3, "Skills, years, location, visa need. Nothing else. I allow all three."]],
    tags: [[0.6, "Nothing is sent to a company before I answer"], [5.8, "One card for each company"]] },
  { id: "wait", kind: "clip", label: "Search", color: SCOUT, a: 64.38, b: 82.24, rate: 3.572, speedNote: true, cues: [
    [0.1, 6.2, "Their agents now run here, in my browser, and read live data from their own sites."]],
    tags: [[0.3, "Three company agent networks, running in this page"]] },
  { id: "answer", kind: "clip", label: "Answer", color: SCOUT, a: 91.7, b: 92.7, rate: 0.1685, cues: [
    [1.6, 5.8, "Scout compares the answers and names a best match."]],
    tags: [[1.0, "Brightline: none of its roles sponsor visas, so no match"]] },
  { id: "table", kind: "clip", label: "Comparison", color: SCOUT, a: 85.11, b: 90.66, rate: 0.7929, cues: [
    [0.1, 6.8, "One table: pay, remote, visa sponsorship, a fit score and the skills I am missing."]],
    tags: [[0.6, "Every value came from the company's own agent"], [3.4, "Fit scores are calculated, the same every time"]] },
  { id: "apply", kind: "clip", label: "Apply", color: SCOUT, a: 91.45, b: 112.15, rate: 2.76, speedNote: true, cues: [
    [0.1, 7.3, "To apply, I ask Scout. It asks Kestrel, and Kestrel opens its own window."]],
    tags: [[2.4, "A new consent card for the application"]] },
  { id: "popup", kind: "popup", label: "Kestrel's window", color: KESTREL, seconds: 13, a: 0, b: 16.52, cues: [
    [0.3, 4.8, "This window is Kestrel's website. It shows exactly what Kestrel will receive."],
    [5.0, 9.4, "I type my name and email here, on their site, and confirm."],
    [9.8, 12.9, "Kestrel gives me a reference number."]] },
  { id: "receipt", kind: "clip", label: "Receipt", color: SCOUT, a: 143.4, b: 146.4, rate: 0.4225, cues: [
    [0.1, 6.8, "Scout gets the reference and the role. It never saw my name or email."]],
    tags: [[0.8, "Scout received: reference KH-000003 and the role"]] },
  { id: "privacy", kind: "privacy", seconds: 8, cues: [
    [0.2, 7.8, "That is the promise. Personal details are typed only on the company's own site."]] },
  { id: "conformance", kind: "clip", label: "Conformance", color: SCOUT, a: 152.25, b: 175.94, rate: 2.214, speedNote: true, cues: [
    [0.1, 5.0, "This page runs the challenge's seven interoperability checks, live."],
    [5.2, 10.6, "Consent before contact, keys that stay with my router, and private data that stays private."]],
    tags: [[0.6, "The unchanged browser runtime, on the live sites"], [6.2, "7 of 7 passed"]] },
  { id: "end", kind: "end", seconds: 7, cues: [
    [0.3, 6.8, "OpenRoles. A hiring network with no job board in the middle."]] },
];

// The ranges above were cut against the take in capture/reference-marks.json. A newer take has the same marks at
// other times, so each range is moved between its neighbouring marks and the rate changes to keep the scene length.
const reference = JSON.parse(readFileSync("capture/reference-marks.json", "utf8"));
function remapper(kind) {
  const file = `raw/${kind}/frames.json`;
  if (!existsSync(file)) return (t) => t;
  const marks = JSON.parse(readFileSync(file, "utf8")).marks, old = reference[kind];
  if (marks.length !== old.length || marks.some((m, i) => m.label !== old[i].label)) throw new Error(`The ${kind} take has different marks from the reference`);
  const now = marks.map((m) => m.t - marks[0].t);
  return (t) => {
    let i = old.findIndex((m) => m.t > t) - 1;
    if (i < 0) i = old.length - 2;
    const span = old[i + 1].t - old[i].t;
    return span > 0 ? now[i] + ((t - old[i].t) / span) * (now[i + 1] - now[i]) : now[i];
  };
}
const moveMain = remapper("main"), movePopup = remapper("popup");
for (const scene of scenes) {
  if (scene.kind !== "clip" && scene.kind !== "popup") continue;
  const seconds = scene.seconds ?? (scene.b - scene.a) / scene.rate;
  const move = scene.kind === "clip" ? moveMain : movePopup;
  scene.a = Number(move(scene.a).toFixed(2));
  scene.b = Number(move(scene.b).toFixed(2));
  scene.seconds = seconds;
  if (scene.kind === "clip") scene.rate = Number(((scene.b - scene.a) / seconds).toFixed(3));
}

let frame = 0;
const timeline = scenes.map((scene) => {
  const seconds = scene.seconds ?? (scene.b - scene.a) / scene.rate;
  const frames = Math.round(seconds * FPS);
  const placed = { ...scene, from: frame, frames, rate: scene.rate ?? (scene.kind === "popup" ? (scene.b - scene.a) / scene.seconds : 1) };
  frame += frames;
  return placed;
});
const cues = timeline.flatMap((scene) => scene.cues.map(([start, end, text]) => ({
  from: scene.from + Math.round(start * FPS), to: scene.from + Math.round(end * FPS), text })));
for (let i = 1; i < cues.length; i++) if (cues[i].from < cues[i - 1].to) throw new Error(`Cues overlap: "${cues[i].text}"`);

writeFileSync("src/timeline.json", JSON.stringify({ fps: FPS, totalFrames: frame, scenes: timeline, cues }, null, 1));

const stamp = (f, sep) => { const ms = Math.round((f / FPS) * 1000); const p = (n, l = 2) => String(n).padStart(l, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`; };
mkdirSync("out", { recursive: true });
writeFileSync("out/subtitles.srt", cues.map((c, i) => `${i + 1}\n${stamp(c.from, ",")} --> ${stamp(c.to, ",")}\n${c.text}\n`).join("\n"));
const short = (f) => { const s = f / FPS; return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`; };
writeFileSync("out/narration.md", `# Narration to read over the video\n\nRead each line when it appears on screen. Total length ${short(frame)}.\n\n| Starts | Ends | Line |\n|---|---|---|\n${cues.map((c) => `| ${short(c.from)} | ${short(c.to)} | ${c.text} |`).join("\n")}\n`);
console.log(`total ${short(frame)} (${frame} frames), ${cues.length} cues`);
for (const c of cues) { const words = c.text.split(/\s+/).length, secs = (c.to - c.from) / FPS; if (words / secs > 3.1) console.log(`fast (${(words / secs).toFixed(1)} w/s): ${c.text}`); }
