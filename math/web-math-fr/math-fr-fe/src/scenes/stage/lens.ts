import { sFrame, sLine } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";

/**
 * the frame of magnification: a frame over a plane that the reader moves and sizes, and, when the magnified picture has a place of its own, the frame of
 * that place with two lines from the corners of the first to the corners of the second, so the eye goes from the part to its enlargement. the frame is
 * set by its centre and half its width in stage units; its height keeps the shape of the place of the enlargement, so what it holds is what the enlargement shows
 */
export type LensProps = "cx" | "cy" | "hw" | "aspect" | "tx0" | "ty0" | "tx1" | "ty1";

const WEIGHT = 1.5;

/** the box of a frame of this centre and half width, as tall as `aspect` times its width */
export const lensBox = (cx: number, cy: number, hw: number, aspect: number): Box => ({ x0: cx - hw, y0: cy - hw * aspect, x1: cx + hw, y1: cy + hw * aspect });

const corners = (b: Box): Point[] => [[b.x0, b.y1], [b.x1, b.y1], [b.x1, b.y0], [b.x0, b.y0]];

/**
 * the two lines from the frame to its place: those of the four pairs of matching corners that stand farthest to either side of the line through the two
 * centres, so they are the edges of the beam and never cross each other
 */
export function beamOf(from: Box, to: Box): [Point, Point][] {
  const [a, b] = [corners(from), corners(to)];
  const centre = (box: Box): Point => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  const [c, d] = [centre(from), centre(to)];
  const length = Math.hypot(d[0] - c[0], d[1] - c[1]);
  if (length === 0) return [];
  // the side of the line through the centres on which a pair of corners lies, by the middle of the line between them
  const side = (i: number): number => ((a[i][0] + b[i][0]) / 2 - c[0]) * (d[1] - c[1]) - ((a[i][1] + b[i][1]) / 2 - c[1]) * (d[0] - c[0]);
  const order = [0, 1, 2, 3].sort((i, j) => side(i) - side(j));
  return [order[0], order[3]].map((i): [Point, Point] => [a[i], b[i]]);
}

/** a frame of magnification: `aspect` is the height of the frame over its width, which differs on the two stages, so it is a value of the pose; a target box with the lines to it is drawn when its box has a size */
export const lensOf = (colour: () => string): CustomItem<LensProps> => {
  const parts = (p: Record<LensProps, number>): { frames: Box[]; beams: [Point, Point][] } => {
    const own = lensBox(p.cx, p.cy, p.hw, p.aspect);
    const target: Box = { x0: p.tx0, y0: p.ty0, x1: p.tx1, y1: p.ty1 };
    const has = target.x1 - target.x0 > 0 && target.y1 - target.y0 > 0;
    return { frames: has ? [own, target] : [own], beams: has ? beamOf(own, target) : [] };
  };
  return {
    kind: "custom",
    props: ["cx", "cy", "hw", "aspect", "tx0", "ty0", "tx1", "ty1"],
    defaults: { tx0: 0, ty0: 0, tx1: 0, ty1: 0 },
    draw: ({ pen, st }: Ctx, p: Record<LensProps, number>) => {
      const { frames, beams } = parts(p);
      for (const f of frames) sFrame(pen, st, f.x0, f.y0, f.x1, f.y1, colour(), WEIGHT);
      for (const b of beams) sLine(pen, st, b, colour(), 1);
    },
    marks: ({ st }: Ctx, p: Record<LensProps, number>): Mark[] => {
      const { frames, beams } = parts(p);
      return [...frames.map((f): Mark => ({ pts: [...corners(f), corners(f)[0]], r: half(st, WEIGHT) })), ...beams.map((b): Mark => ({ pts: b, r: half(st, 1), through: true }))];
    },
  };
};

export type Lens = {
  /** the item of the frame */
  frame: string;
  /** the box the frame stands at on this stage, for a number set at its start */
  at: Box;
  /** what the frame holds, in numbers, read from the drawn picture: the centre and the width, so an enlargement can follow the frame through a link */
  view: (read: Read<Items>) => { x: number; y: number; w: number };
};

/**
 * the frame of magnification over a plane. `view` is where it starts: the centre and the width in numbers; the acts `acts.x`, `acts.y` and `acts.w` (each left out
 * when the frame does not move that way) set them, so the frame stands where the reader has put it. `to` is the box of the enlarged picture: the frame has its
 * shape and the two lines go to its corners; with no `to` the frame has the shape of the plane
 */
export function lensOn(
  s: Sheet,
  plane: Plane,
  spec: PlaneSpec,
  view: { x: number; y: number; w: number },
  o: Base & { to?: Box; acts?: { x?: string; y?: string; w?: string } } = {},
): Lens {
  const sx = (plane.box.x1 - plane.box.x0) / (spec.xMax - spec.xMin);
  const shape = o.to ? (o.to.y1 - o.to.y0) / (o.to.x1 - o.to.x0) : (plane.box.y1 - plane.box.y0) / (plane.box.x1 - plane.box.x0);
  const [cx, cy] = mapIn(plane.box, spec, view.x, view.y);
  const hw = (view.w / 2) * sx;
  const target = o.to ?? { x0: 0, y0: 0, x1: 0, y1: 0 };
  const tone = o.tone ?? "two";
  const frame = s.own(`lens_${tone}`, lensOf(ROLE_TONES[tone]), { cx, cy, hw, aspect: shape, tx0: target.x0, ty0: target.y0, tx1: target.x1, ty1: target.y1 }, { ...o, solo: true });
  const acts = o.acts ?? {};
  if (acts.x) s.act(acts.x, (v) => ({ [frame]: { cx: mapIn(plane.box, spec, Math.max(spec.xMin, Math.min(spec.xMax, v)), 0)[0] } }));
  if (acts.y) s.act(acts.y, (v) => ({ [frame]: { cy: mapIn(plane.box, spec, 0, Math.max(spec.yMin, Math.min(spec.yMax, v)))[1] } }));
  if (acts.w) s.act(acts.w, (v) => ({ [frame]: { hw: (v / 2) * sx } }));
  const at = lensBox(cx, cy, hw, shape);
  return {
    frame,
    at,
    // a link is set once, from the wide sheet, and serves both stages: the box of the plane is read from the drawn picture, as the frame is, so each stage reads its own
    view: (read) => {
      const b = { x0: read.value(plane.axes, "x0"), y0: read.value(plane.axes, "y0"), x1: read.value(plane.axes, "x1"), y1: read.value(plane.axes, "y1") };
      const [fx, fy, fw] = [read.value(frame, "cx"), read.value(frame, "cy"), read.value(frame, "hw")];
      const [x, y] = [spec.xMin + ((fx - b.x0) / (b.x1 - b.x0)) * (spec.xMax - spec.xMin), spec.yMin + ((fy - b.y0) / (b.y1 - b.y0)) * (spec.yMax - spec.yMin)];
      return { x, y, w: (2 * fw * (spec.xMax - spec.xMin)) / (b.x1 - b.x0) };
    },
  };
}
