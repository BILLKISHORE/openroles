// Records a page through the Chrome screencast into numbered JPEG frames with timestamps.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const CURSOR_SCRIPT = `(() => {
  if (window.top !== window) return;
  const make = () => {
    if (document.getElementById("__demo_cursor")) return;
    const el = document.createElement("div");
    el.id = "__demo_cursor";
    el.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M5 2l14 11h-7l-3 8z" fill="#14171f" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    el.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);will-change:transform";
    document.documentElement.appendChild(el);
    const ring = document.createElement("div");
    ring.id = "__demo_ring";
    ring.style.cssText = "position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border:3px solid #14171f;border-radius:50%;z-index:2147483646;pointer-events:none;opacity:0;transform:translate(-100px,-100px) scale(.4)";
    document.documentElement.appendChild(ring);
    window.addEventListener("mousemove", (e) => { const z = parseFloat(document.documentElement.style.zoom) || 1; el.style.transform = "translate(" + (e.clientX / z - 5) + "px," + (e.clientY / z - 2) + "px)"; }, true);
    window.addEventListener("mousedown", (e) => {
      const z = parseFloat(document.documentElement.style.zoom) || 1; const x = e.clientX / z, y = e.clientY / z;
      ring.style.transition = "none"; ring.style.opacity = "0.9";
      ring.style.transform = "translate(" + x + "px," + y + "px) scale(.4)";
      requestAnimationFrame(() => { ring.style.transition = "transform .45s ease-out, opacity .45s ease-out"; ring.style.opacity = "0"; ring.style.transform = "translate(" + x + "px," + y + "px) scale(1.2)"; });
    }, true);
  };
  if (document.documentElement) make();
  document.addEventListener("DOMContentLoaded", make);
})();`;

const ZOOM_SCRIPT = `(() => {
  const apply = () => { if (document.documentElement) document.documentElement.style.zoom = "__ZOOM__"; };
  apply(); document.addEventListener("DOMContentLoaded", apply);
})();`;

/** Adds the visible cursor and a page zoom, so a 1920x1080 capture shows a 1280-wide layout. */
export async function addCursor(context, zoom = 1.5) {
  await context.addInitScript(ZOOM_SCRIPT.replace("__ZOOM__", String(zoom)));
  await context.addInitScript(CURSOR_SCRIPT);
}

export async function startRecording(page, dir) {
  await mkdir(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  let count = 0;
  const writes = [];
  cdp.on("Page.screencastFrame", (event) => {
    const name = `f${String(count++).padStart(6, "0")}.jpg`;
    frames.push({ name, t: event.metadata.timestamp });
    writes.push(writeFile(path.join(dir, name), Buffer.from(event.data, "base64")));
    cdp.send("Page.screencastFrameAck", { sessionId: event.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });
  const marks = [];
  const t0 = Date.now() / 1000;
  return {
    mark(label) { marks.push({ label, t: Date.now() / 1000 }); console.log(`mark ${label} @${(Date.now() / 1000 - t0).toFixed(1)}s`); },
    async stop() {
      marks.push({ label: "end", t: Date.now() / 1000 });
      await cdp.send("Page.stopScreencast").catch(() => {});
      await Promise.all(writes);
      await writeFile(path.join(dir, "frames.json"), JSON.stringify({ frames, marks }, null, 1));
      return { frames: frames.length };
    },
  };
}

/** Moves the visible cursor to the middle of a locator, then clicks it like a person would. */
export async function clickLikeAPerson(page, locator, pauseMs = 350) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps: 28 });
  await page.waitForTimeout(pauseMs);
  await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up();
}
