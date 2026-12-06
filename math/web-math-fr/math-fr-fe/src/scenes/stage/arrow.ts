import type { Pen } from "@/components/Plot";
import { sLine } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

// the head of an arrow: its length in stage units and the angle of its sides to the shaft
const HEAD = 1.4;
const HEAD_ANGLE = 0.5;
const LEAST = 0.05;

/** a line from one stage point to another with a head at the second */
export function drawArrow(pen: Pen, st: Stage, from: Point, to: Point, colour: string, weight: number) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (len <= LEAST) return;
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const head = Math.min(HEAD, len / 2);
  sLine(pen, st, [from, to], colour, weight);
  for (const side of [-1, 1]) {
    const a = angle + Math.PI + side * HEAD_ANGLE;
    sLine(pen, st, [to, [to[0] + Math.cos(a) * head, to[1] + Math.sin(a) * head]], colour, weight);
  }
}

type Ends = "x0" | "y0" | "x1" | "y1";

/** an arrow item: a line from (x0, y0) to (x1, y1) with a head at its end; its colour is read when it is drawn */
export const arrowOf = (colour: () => string, weight: number): CustomItem<Ends> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<Ends, number>) => drawArrow(pen, st, [p.x0, p.y0], [p.x1, p.y1], colour(), weight),
  marks: ({ st }: Ctx, p: Record<Ends, number>) => [{ pts: [[p.x0, p.y0], [p.x1, p.y1]], r: half(st, weight) }],
});
