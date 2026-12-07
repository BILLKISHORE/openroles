import { useCurrentFrame } from "remotion";

import { lerp, rise } from "./motion";
import { INK, SANS, SCOUT, SERIF, SITES, STAGE, WIDTH } from "./theme";

const COMPANIES = SITES.slice(1);
const YOU = { x: 1010, y: 398, w: 190, h: 150 };
const BOARD = { x: 1300, y: 348, w: 190, h: 250 };
const COMPANY_X = 1590;
const COMPANY_Y = [168, 398, 628];

function Line({ x1, y1, x2, y2, amount }: { x1: number; y1: number; x2: number; y2: number; amount: number }) {
  return <line x1={x1} y1={y1} x2={lerp(x1, x2, amount)} y2={lerp(y1, y2, amount)} stroke="#ffffff" strokeWidth={5} />;
}

/** You, the job board and three companies. The board drops out and the lines join you to each company. */
export function Intro() {
  const frame = useCurrentFrame();
  const blocks = rise(frame, 6, 16);
  const viaBoard = rise(frame, 22, 18) * (1 - rise(frame, 112, 10));
  const boardGone = rise(frame, 108, 16);
  const direct = rise(frame, 128, 22);
  const headlineOut = rise(frame, 110, 10);
  const title = rise(frame, 132, 16);
  const youMid = { x: YOU.x + YOU.w, y: YOU.y + YOU.h / 2 };

  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: STAGE, background: SCOUT, color: "#ffffff", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 96, top: 250, width: 820, fontFamily: SERIF, fontSize: 104, lineHeight: 0.98, opacity: rise(frame, 4, 14) * (1 - headlineOut) }}>
        Job boards sit between you and the company.
      </div>
      <div style={{ position: "absolute", left: 96, top: 250, width: 820, opacity: title, transform: `translateY(${(1 - title) * 24}px)` }}>
        <div style={{ fontFamily: SERIF, fontSize: 176, lineHeight: 0.92 }}>OpenRoles</div>
        <div style={{ marginTop: 28, fontFamily: SANS, fontSize: 40, lineHeight: 1.25, maxWidth: 700 }}>
          A hiring network with no job board in the middle.
        </div>
      </div>

      <svg width={WIDTH} height={STAGE} style={{ position: "absolute", left: 0, top: 0 }}>
        <g opacity={viaBoard}>
          <Line x1={youMid.x} y1={youMid.y} x2={BOARD.x} y2={youMid.y} amount={viaBoard} />
          {COMPANY_Y.map((y) => (
            <Line key={y} x1={BOARD.x + BOARD.w} y1={BOARD.y + BOARD.h / 2} x2={COMPANY_X} y2={y + 75} amount={viaBoard} />
          ))}
        </g>
        {COMPANY_Y.map((y) => (
          <Line key={y} x1={youMid.x} y1={youMid.y} x2={COMPANY_X} y2={y + 75} amount={direct} />
        ))}
      </svg>

      <div style={{ position: "absolute", left: YOU.x, top: YOU.y, width: YOU.w, height: YOU.h, background: "#ffffff", color: INK, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontSize: 52, opacity: blocks }}>
        You
      </div>
      <div
        style={{
          position: "absolute", left: BOARD.x, top: BOARD.y + boardGone * 620, width: BOARD.w, height: BOARD.h, background: INK,
          borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center",
          fontFamily: SERIF, fontSize: 44, lineHeight: 1, opacity: blocks, transform: `rotate(${boardGone * 14}deg)`,
        }}
      >
        Job board
      </div>
      {COMPANIES.map((site, index) => (
        <div
          key={site.name}
          style={{
            position: "absolute", left: COMPANY_X, top: COMPANY_Y[index], width: 250, height: 150, background: site.color,
            border: "4px solid #ffffff", borderRadius: 10, boxSizing: "border-box", padding: "0 20px", display: "flex", alignItems: "center",
            fontFamily: SERIF, fontSize: 38, lineHeight: 1, opacity: rise(frame, 10 + index * 4, 14),
          }}
        >
          {site.name.replace(" Careers", "")}
        </div>
      ))}
    </div>
  );
}
