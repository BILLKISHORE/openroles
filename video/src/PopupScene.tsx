import { Img, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";

import { rise } from "./motion";
import { INK, SANS, SERIF, SITES, STAGE, WIDTH } from "./theme";

const KESTREL = SITES[2];
const POPUP_W = 980;
const POPUP_H = 818; // the 700x584 recording, scaled 1.4
const BAR = 54;
const NOTES: [number, string, string][] = [
  [20, "Kestrel's own window", "It opens on Kestrel's origin. Scout cannot read what is typed in it."],
  [150, "Typed here only", "Name and email go from this form straight to Kestrel."],
  [295, "What Scout gets back", "The reference KH-000003 and the role. Nothing else."],
];

/** The company's window over the dimmed Scout page, with its address shown above it. */
export function PopupScene({ rate }: { rate: number }) {
  const frame = useCurrentFrame();
  const enter = rise(frame, 2, 16);
  const top = (STAGE - POPUP_H - BAR) / 2;

  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: STAGE, background: INK, overflow: "hidden" }}>
      <Img src={staticFile("apply-bg.jpg")} style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: 1080, opacity: 0.22 }} />
      <div style={{ position: "absolute", left: 96, top, width: POPUP_W, borderRadius: 10, overflow: "hidden", background: "#ffffff", opacity: enter, transform: `translateY(${(1 - enter) * 60}px)` }}>
        <div style={{ height: BAR, background: INK, color: "#ffffff", display: "flex", alignItems: "center", padding: "0 20px", fontFamily: SANS, fontSize: 24, fontWeight: 500, borderBottom: `6px solid ${KESTREL.color}`, boxSizing: "border-box" }}>
          https://{KESTREL.host}
        </div>
        <OffthreadVideo src={staticFile("popup.mp4")} playbackRate={rate} muted style={{ width: POPUP_W, height: POPUP_H, display: "block" }} />
      </div>
      <div style={{ position: "absolute", left: 96 + POPUP_W + 72, top: top + 8, width: 640, color: "#ffffff" }}>
        {NOTES.map(([start, title, body]) => {
          const shown = rise(frame, start, 14);
          return (
            <div key={title} style={{ marginBottom: 44, opacity: shown, transform: `translateX(${(1 - shown) * 36}px)`, borderLeft: `8px solid ${KESTREL.color}`, paddingLeft: 26 }}>
              <div style={{ fontFamily: SERIF, fontSize: 64, lineHeight: 1 }}>{title}</div>
              <div style={{ marginTop: 12, fontFamily: SANS, fontSize: 30, lineHeight: 1.3 }}>{body}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
