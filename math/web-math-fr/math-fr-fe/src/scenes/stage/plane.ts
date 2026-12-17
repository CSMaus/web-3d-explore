import type { Stage } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half, segmentBoxes } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { strokesOf } from "@/scenes/stage/strokes";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { trailOf } from "@/scenes/stage/graph";

// the runs of segments of a trail that one declared box covers
const RUN = 8;
const ZERO_WEIGHT = 1;

/** where a plane stands on the stage: its centre and half its side */
export type Where = "cx" | "cy" | "hf";
export const WHERE: readonly Where[] = ["cx", "cy", "hf"];

/** a trail that declares the boxes of its segments, so the layout check sees it */
export const markedTrail = <P extends string>(props: readonly P[], pointsOf: (p: Record<P, number>) => Point[], colour: () => string, weight: number): CustomItem<P> => ({
  ...trailOf(props, pointsOf, colour, weight),
  marks: ({ st }: Ctx, p: Record<P, number>): Mark[] => segmentBoxes(pointsOf(p), half(st, weight), RUN),
});

type Box = "x0" | "x1" | "y0" | "y1";

/** a graph item that also declares its line of zero value */
export const zeroMarked = (item: CustomItem<Box>): CustomItem<Box> => ({
  ...item,
  marks: (ctx: Ctx, p: Record<Box, number>): Mark[] => [
    ...(item.marks?.(ctx, p) ?? []),
    { pts: [[p.x0, (p.y0 + p.y1) / 2], [p.x1, (p.y0 + p.y1) / 2]], r: half(ctx.st, ZERO_WEIGHT) },
  ],
});

type Moved<P extends string> = P | "dx" | "dy";

/** the same stage, with everything drawn on it moved over by a distance */
const shifted = (st: Stage, dx: number, dy: number): Stage => ({ ...st, at: (x, y) => st.at(x + dx, y + dy), px: (x) => st.px(x + dx), py: (y) => st.py(y + dy) });
const markShifted = (m: Mark, dx: number, dy: number): Mark =>
  "box" in m ? { box: { x0: m.box.x0 + dx, y0: m.box.y0 + dy, x1: m.box.x1 + dx, y1: m.box.y1 + dy } } : { pts: m.pts.map(([x, y]): Point => [x + dx, y + dy]), r: m.r };

/** an item drawn at its own place, moved over on the stage by `dx` and `dy` of the pose, so one item stands in a different place on a phone */
export const movedOf = <P extends string>(item: CustomItem<P>): CustomItem<Moved<P>> => ({
  kind: "custom",
  props: [...item.props, "dx", "dy"],
  draw: (ctx: Ctx, p: Record<Moved<P>, number>) => item.draw({ ...ctx, st: shifted(ctx.st, p.dx, p.dy) }, p),
  marks: (ctx: Ctx, p: Record<Moved<P>, number>): Mark[] => (item.marks?.({ ...ctx, st: shifted(ctx.st, p.dx, p.dy) }, p) ?? []).map((m) => markShifted(m, p.dx, p.dy)),
});

type Own = "reveal" | "mix" | "ext" | Where;
type Spec = { grid: number; order: () => number[]; dirAt: (mix: number, ext: number, at: Point, side: number) => Point };

/** strokes on a plane that stands where its pose says; its marks are the box of the plane */
export const planeStrokes = (spec: Spec): CustomItem<Own> => ({
  kind: "custom",
  props: ["reveal", "mix", "ext", ...WHERE],
  draw: (ctx: Ctx, p: Record<Own, number>) => strokesOf({ cx: p.cx, cy: p.cy, half: p.hf, grid: spec.grid, order: spec.order, dirAt: (m, e, a) => spec.dirAt(m, e, a, p.hf) }).draw(ctx, p),
  marks: (_ctx: Ctx, p: Record<Own, number>): Mark[] => [{ box: { x0: p.cx - p.hf, y0: p.cy - p.hf, x1: p.cx + p.hf, y1: p.cy + p.hf } }],
});
