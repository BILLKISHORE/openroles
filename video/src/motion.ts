import { Easing, interpolate } from "remotion";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.2, 0.7, 0.2, 1);

/** 0 to 1 over `length` frames starting at `start`, eased, held outside the range. */
export function rise(frame: number, start: number, length = 14): number {
  return interpolate(frame, [start, start + length], [0, 1], { ...clamp, easing: ease });
}

/** 1 while inside [start, end], with eased edges. */
export function window(frame: number, start: number, end: number, edge = 8): number {
  return Math.min(rise(frame, start, edge), 1 - rise(frame, end - edge, edge));
}

export function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}
