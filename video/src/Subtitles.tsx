import { useCurrentFrame } from "remotion";

import { rise } from "./motion";
import { BAND, INK, SANS, STAGE, WIDTH } from "./theme";
import timeline from "./timeline.json";

/** The subtitle band: the narration line, left-aligned, and a progress line along the bottom edge. */
export function Subtitles({ accent }: { accent: string }) {
  const frame = useCurrentFrame();
  const cue = timeline.cues.find((item) => frame >= item.from && frame < item.to);
  const appear = cue ? rise(frame, cue.from, 7) : 0;

  return (
    <div style={{ position: "absolute", left: 0, top: STAGE, width: WIDTH, height: BAND, background: INK }}>
      {cue ? (
        <div
          style={{
            position: "absolute", left: 64, right: 64, top: 0, height: BAND - 6, display: "flex", alignItems: "center",
            fontFamily: SANS, fontWeight: 500, fontSize: 38, lineHeight: 1.22, color: "#ffffff",
            opacity: appear, transform: `translateY(${(1 - appear) * 10}px)`,
          }}
        >
          {cue.text}
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 6, width: (WIDTH * frame) / timeline.totalFrames, background: "#ffffff" }} />
    </div>
  );
}
