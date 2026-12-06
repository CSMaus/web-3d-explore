import type { Point } from "@/scenes/stage/geometry";

/** a half-round dial of a speedometer: its centre, radius and needle length on the stage, and the value its arc ends at */
export type Dial = { x: number; y: number; r: number; max: number; needle: number };

const ARC_N = 20;

/** the arc of the dial, from the zero on the left over the top to the end of the scale on the right */
export const arcOf = (d: Dial): Point[] =>
  Array.from({ length: ARC_N + 1 }, (_, i): Point => [d.x + d.r * Math.cos((Math.PI * (ARC_N - i)) / ARC_N), d.y + d.r * Math.sin((Math.PI * (ARC_N - i)) / ARC_N)]);

/** the tip of the needle when the dial shows a value */
export const needleTip = (d: Dial, value: number): Point => {
  const angle = Math.PI * (1 - value / d.max);
  return [d.x + d.needle * Math.cos(angle), d.y + d.needle * Math.sin(angle)];
};
