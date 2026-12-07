import { OffthreadVideo, staticFile, useCurrentFrame } from "remotion";

import { rise } from "./motion";
import { INK, SANS, SERIF, STAGE } from "./theme";

const FOOTAGE_W = 1632;
const FOOTAGE_H = 918;
const FPS = 30;

export interface ClipSceneProps {
  label: string;
  color: string;
  a: number;
  rate: number;
  speedNote?: boolean;
  /** False when the scene before is also footage: a straight cut, with no fade from the dark ground. */
  fadeIn: boolean;
  tags?: (string | number)[][];
}

/** A stretch of the screen recording on the left, with a label column on the right. */
export function ClipScene({ label, color, a, rate, speedNote, fadeIn, tags = [] }: ClipSceneProps) {
  const frame = useCurrentFrame();
  const enter = fadeIn ? rise(frame, 0, 10) : 1;

  return (
    <div style={{ position: "absolute", inset: 0, height: STAGE, background: INK }}>
      <div
        style={{
          position: "absolute", left: 24, top: (STAGE - FOOTAGE_H) / 2, width: FOOTAGE_W, height: FOOTAGE_H,
          borderRadius: 10, overflow: "hidden", background: "#ffffff",
          opacity: enter, transform: `scale(${0.985 + 0.015 * enter})`, transformOrigin: "left center",
        }}
      >
        <OffthreadVideo
          src={staticFile("main.mp4")}
          trimBefore={Math.round(a * FPS)}
          playbackRate={rate}
          muted
          style={{ width: FOOTAGE_W, height: FOOTAGE_H }}
        />
      </div>
      <div style={{ position: "absolute", left: 1680, top: 14, width: 216, bottom: 14, color: "#ffffff", fontFamily: SANS }}>
        <div style={{ background: color, padding: "18px 16px 20px", fontFamily: SERIF, fontSize: 40, lineHeight: 1.02 }}>{label}</div>
        {speedNote ? (
          <div style={{ marginTop: 14, fontSize: 20, fontWeight: 500, color: "#c9cedb" }}>{rate < 1 ? "Held for reading" : `Shown at ${rate.toFixed(1).replace(".0", "")}x speed`}</div>
        ) : null}
        {tags.map(([start, text]) => {
          const shown = rise(frame, Number(start) * FPS, 12);
          return (
            <div
              key={String(text)}
              style={{
                marginTop: 14, padding: "14px 16px", background: "#ffffff", color: INK, borderRadius: 4,
                fontSize: 22, fontWeight: 500, lineHeight: 1.25,
                opacity: shown, transform: `translateX(${(1 - shown) * 28}px)`,
              }}
            >
              {text}
            </div>
          );
        })}
      </div>
    </div>
  );
}
