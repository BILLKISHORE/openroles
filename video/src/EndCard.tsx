import { useCurrentFrame } from "remotion";

import { rise } from "./motion";
import { SANS, SERIF, SITES, STAGE, WIDTH } from "./theme";

const ROW = STAGE / SITES.length;

/** Four bands, one per site, each in its own colour with its live address. */
export function EndCard() {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: STAGE, background: "#ffffff", overflow: "hidden" }}>
      {SITES.map((site, index) => {
        const shown = rise(frame, 4 + index * 7, 18);
        return (
          <div
            key={site.name}
            style={{
              position: "absolute", left: 0, top: index * ROW, width: WIDTH, height: ROW + 1, background: site.color, color: "#ffffff",
              display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 96px", boxSizing: "border-box",
              transform: `translateX(${(shown - 1) * WIDTH}px)`,
            }}
          >
            <div style={{ fontFamily: SERIF, fontSize: 92, lineHeight: 1 }}>{site.name}</div>
            <div style={{ fontFamily: SANS, fontSize: 30, fontWeight: 500, opacity: rise(frame, 26 + index * 7, 14) }}>{site.host}</div>
          </div>
        );
      })}
    </div>
  );
}
