import { MUTED } from "@/lib/draw";
import { sLine } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

// the points a graph curve is drawn through, and the weights of its lines
const SAMPLES = 120;
const AXIS_WEIGHT = 1;

type Box = "x0" | "x1" | "y0" | "y1";

/** where a value at a time stands on a graph whose box is given: time across, the value up from the middle of the box */
export const graphPoint = (p: Record<Box, number>, span: number, top: number, t: number, value: number): Point => [
  p.x0 + (t / span) * (p.x1 - p.x0),
  (p.y0 + p.y1) / 2 + (value / top) * ((p.y1 - p.y0) / 2),
];

const curvePts = (p: Record<Box, number>, value: (t: number) => number, span: number, top: number): Point[] =>
  Array.from({ length: SAMPLES + 1 }, (_, i) => graphPoint(p, span, top, (span * i) / SAMPLES, value((span * i) / SAMPLES)));

/**
 * a graph against time in a box: the line of zero value, the axis of values at the left edge and the curve of
 * `value` over `span` of time, whose largest size is `top`. its colour is read when it is drawn
 */
export const graphOf = (value: (t: number) => number, span: number, top: number, colour: () => string, weight: number): CustomItem<Box> => ({
  kind: "custom",
  props: ["x0", "x1", "y0", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<Box, number>) => {
    const mid = (p.y0 + p.y1) / 2;
    sLine(pen, st, [[p.x0, mid], [p.x1, mid]], MUTED, AXIS_WEIGHT);
    sLine(pen, st, [[p.x0, p.y0], [p.x0, p.y1]], MUTED, AXIS_WEIGHT);
    sLine(pen, st, curvePts(p, value, span, top), colour(), weight);
  },
  marks: ({ st }: Ctx, p: Record<Box, number>) => [
    { pts: curvePts(p, value, span, top), r: half(st, weight) },
    { pts: [[p.x0, p.y0], [p.x0, p.y1]], r: half(st, AXIS_WEIGHT) },
  ],
});

/** a line through points that the item works out from its own values, in a colour read when it is drawn */
export const trailOf = <P extends string>(props: readonly P[], pointsOf: (p: Record<P, number>) => Point[], colour: () => string, weight: number): CustomItem<P> => ({
  kind: "custom",
  props,
  draw: ({ pen, st }: Ctx, p: Record<P, number>) => {
    const pts = pointsOf(p);
    if (pts.length > 1) sLine(pen, st, pts, colour(), weight);
  },
});
