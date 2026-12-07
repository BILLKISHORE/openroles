import { useCurrentFrame } from "remotion";

import { rise } from "./motion";
import { INK, SANS, SERIF, STAGE, WIDTH } from "./theme";

const CROSSED = ["Skills", "Years of experience", "Location", "Visa need"];
const STAYED = ["Name", "Email", "Phone", "CV file"];
const SPLIT = 1040;

function Column({ title, items, left, width, dark, start, frame }: { title: string; items: string[]; left: number; width: number; dark: boolean; start: number; frame: number }) {
  return (
    <div style={{ position: "absolute", left, top: 0, width, height: STAGE, background: dark ? INK : "#ffffff", color: dark ? "#ffffff" : INK, boxSizing: "border-box", padding: "110px 96px" }}>
      <div style={{ fontFamily: SANS, fontSize: 30, fontWeight: 500, opacity: rise(frame, start, 12) }}>{title}</div>
      {items.map((item, index) => {
        const shown = rise(frame, start + 10 + index * 9, 12);
        return (
          <div key={item} style={{ marginTop: index === 0 ? 34 : 14, fontFamily: SERIF, fontSize: 92, lineHeight: 1.02, opacity: shown, transform: `translateX(${(1 - shown) * (dark ? 40 : -40)}px)`, textDecoration: dark ? "line-through" : "none", textDecorationThickness: 4, textDecorationColor: "#ffffff" }}>
            {item}
          </div>
        );
      })}
    </div>
  );
}

/** The ticket and its stub: what crossed to the companies, and what stayed in the browser. */
export function Privacy() {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: STAGE, overflow: "hidden" }}>
      <Column title="Sent to the companies I allowed" items={CROSSED} left={0} width={SPLIT} dark={false} start={4} frame={frame} />
      <Column title="Never left this browser through Scout" items={STAYED} left={SPLIT} width={WIDTH - SPLIT} dark start={60} frame={frame} />
      <div style={{ position: "absolute", left: SPLIT - 3, top: 0, height: STAGE, borderLeft: "6px dotted #ffffff", mixBlendMode: "difference" }} />
    </div>
  );
}
