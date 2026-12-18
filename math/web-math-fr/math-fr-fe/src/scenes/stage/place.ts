import type { Pen } from "@/components/Plot";
import { GROUND, INK } from "@/lib/draw";
import { PLAIN_FONT, STAGE_H, STAGE_W, canvasFont, sBox, sText } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import { sizeOf } from "@/scenes/stage/type";

type Point = [number, number];
export type Room = { w: number; h: number };
export type Space = { gap: number; pad: number };

const PAD = 0.6;
// the clear space kept between a label's plate and a point, a curve or another label
const GAP = 1;
// the least clear space and plate margin in pixels, which hold where stage units shrink on a phone
export const GAP_PX = 3;
const PAD_PX = 2;

// a text of several lines is one text with a line break in it; the lines stand this many heights of the text apart, the usual step of lines of text
export const LINE_STEP = 1.25;

/** the height of one line of a text on the stage and the distance between two of its lines, in stage units; the least size of text is the stage's, which makes labels taller than their size on a phone */
export function lineOf(st: Stage, size: number): { h: number; step: number } {
  const h = Math.max(st.least, Math.round(size * st.unit)) / st.unit;
  return { h, step: h * LINE_STEP };
}

/** the width and height of a text on the stage, in stage units, in the font sText draws it with; a text with line breaks is as wide as its widest line and as tall as its lines at the usual step of lines */
export function roomOf(pen: Pen, st: Stage, s: string, size: number): Room {
  // the font is set as `sText` sets it, but nothing is drawn, so measuring a text draws no empty text on the canvas
  const px = Math.max(st.least, Math.round(size * st.unit));
  pen.ctx.font = st.camera ? canvasFont(px) : `${px}px ${PLAIN_FONT}`;
  const lines = s.split("\n");
  const { h, step } = lineOf(st, size);
  return { w: Math.max(...lines.map((line) => pen.ctx.measureText(line).width)) / st.unit, h: h + (lines.length - 1) * step };
}

/** a text drawn at its place: the lines of a text with line breaks stand at the usual step of lines, the whole text centred at `y` */
export function drawText(pen: Pen, st: Stage, s: string, x: number, y: number, colour: string, align: CanvasTextAlign, size: number): void {
  const lines = s.split("\n");
  const { step } = lineOf(st, size);
  lines.forEach((line, i) => sText(pen, st, line, x, y + ((lines.length - 1) / 2 - i) * step, colour, align, size));
}

/** a length on the stage that never falls below a size in pixels */
export const fit = (st: Stage, stage: number, pixels: number) => Math.max(stage, pixels / st.unit);
export const spaceOf = (st: Stage): Space => ({ gap: fit(st, GAP, GAP_PX), pad: fit(st, PAD, PAD_PX) });
/** the same clear space and plate margin for a canvas of this many pixels to the stage unit, for a builder that has no stage yet */
export const spaceAt = (unit: number): Space => ({ gap: Math.max(GAP, GAP_PX / unit), pad: Math.max(PAD, PAD_PX / unit) });
/** half the width of a line of this many pixels, on the stage */
export const half = (st: Stage, weight: number) => weight / 2 / st.unit;

/** text on a plate of the page's ground, so strokes behind it do not cross it */
export function plate(pen: Pen, st: Stage, s: string, x: number, y: number, align: CanvasTextAlign, size = sizeOf(st, "label"), colour = INK) {
  const { w, h } = roomOf(pen, st, s, size);
  const { pad } = spaceOf(st);
  const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
  sBox(pen, st, left - pad, y - h / 2 - pad, left + w + pad, y + h / 2 + pad, GROUND);
  drawText(pen, st, s, x, y, colour, align, size);
}

/** the centre height of a plate whose top stays a gap below a line, so the plate never covers it */
export const under = (line: number, h: number, sp: Space) => line - sp.gap - sp.pad - h / 2;
/** the centre height of a plate whose bottom stays a gap above a line */
export const over = (line: number, h: number, sp: Space) => line + sp.gap + sp.pad + h / 2;

export type Box = { x0: number; y0: number; x1: number; y1: number };
/** what a label keeps clear of: a point or a line through points, r stage units thick on each side, or a box; a line with `through` is one a tie may cross, such as an axis */
export type Mark = { pts: Point[]; r: number; through?: boolean } | { box: Box };
/** where a label may stand: the point its text is drawn at and how it is aligned there */
export type Spot = { x: number; y: number; align: CanvasTextAlign };
export type Side = "right" | "left" | "above" | "below" | "right above" | "right below" | "left above" | "left below";
export const SIDES: Side[] = ["right", "below", "above", "left", "right above", "right below", "left above", "left below"];
export const STAGE_BOX: Box = { x0: 0, y0: 0, x1: STAGE_W, y1: STAGE_H };
// a diagonal spot stands this share of the clear space along each axis, so its corner keeps the space
const SLANT = Math.SQRT1_2;
// the distances a label may stand from its point, in multiples of the clear space asked for
const FAR = [1, 2, 3];
const ROUND_OFF = 1e-9;

/** the box a plate of this text covers when drawn at a spot, its margin included */
export function plateBox(pen: Pen, st: Stage, s: string, spot: Spot, size = sizeOf(st, "label")): Box {
  const { w, h } = roomOf(pen, st, s, size);
  const { pad } = spaceOf(st);
  const left = spot.align === "right" ? spot.x - w : spot.align === "center" ? spot.x - w / 2 : spot.x;
  return { x0: left - pad, y0: spot.y - h / 2 - pad, x1: left + w + pad, y1: spot.y + h / 2 + pad };
}

/**
 * the spots around a point whose plate keeps a clear space d from it, in the order of the sides asked
 * for; then the same at twice and three times the space, for a point inside a ring or among other marks
 */
export function spotsAround(pen: Pen, st: Stage, s: string, at: Point, d: number, sides: Side[] = SIDES, size = sizeOf(st, "label")): Spot[] {
  const { h } = roomOf(pen, st, s, size);
  const { pad } = spaceOf(st);
  const across = (side: Side, k: number) => (side.startsWith("right") ? at[0] + k * d + pad : side.startsWith("left") ? at[0] - k * d - pad : at[0]);
  const up = (side: Side, k: number) => (side.endsWith("above") ? at[1] + k * d + pad + h / 2 : side.endsWith("below") ? at[1] - k * d - pad - h / 2 : at[1]);
  return FAR.flatMap((far) =>
    sides.map((side) => {
      const k = (side.includes(" ") ? SLANT : 1) * far;
      const align: CanvasTextAlign = side.startsWith("right") ? "left" : side.startsWith("left") ? "right" : "center";
      return { x: across(side, k), y: up(side, k), align };
    }),
  );
}

/** the marks of a curve for an item that declares it by the boxes of its segments: one box for each run of segments, r stage units thick */
export function segmentBoxes(pts: Point[], r: number, run = 4): Mark[] {
  const out: Mark[] = [];
  for (let i = 0; i + 1 < pts.length; i += run) {
    const part = pts.slice(i, Math.min(pts.length, i + run + 1));
    out.push({ box: { x0: Math.min(...part.map((p) => p[0])) - r, y0: Math.min(...part.map((p) => p[1])) - r, x1: Math.max(...part.map((p) => p[0])) + r, y1: Math.max(...part.map((p) => p[1])) + r } });
  }
  return out;
}

const outside = (b: Box, p: Point) => Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.y0 - p[1], 0, p[1] - b.y1));

/** whether a segment passes through a box, by clipping it to the box's four sides */
function crosses(b: Box, p: Point, q: Point): boolean {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  let lo = 0;
  let hi = 1;
  for (const [a, c] of [[-dx, p[0] - b.x0], [dx, b.x1 - p[0]], [-dy, p[1] - b.y0], [dy, b.y1 - p[1]]]) {
    if (a === 0) {
      if (c < 0) return false;
      continue;
    }
    const r = c / a;
    if (a < 0) lo = Math.max(lo, r);
    else hi = Math.min(hi, r);
    if (lo > hi) return false;
  }
  return true;
}

function toSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const k = dx * dx + dy * dy ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
}

/** the clear space between a box and a mark; zero or less when they touch */
export function clearance(b: Box, m: Mark): number {
  if ("box" in m) {
    const o = m.box;
    const dx = Math.max(o.x0 - b.x1, b.x0 - o.x1);
    const dy = Math.max(o.y0 - b.y1, b.y0 - o.y1);
    return dx < 0 && dy < 0 ? Math.max(dx, dy) : Math.hypot(Math.max(0, dx), Math.max(0, dy));
  }
  if (m.pts.length === 1) return outside(b, m.pts[0]) - m.r;
  const corners: Point[] = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]];
  let least = Infinity;
  for (let i = 0; i + 1 < m.pts.length; i += 1) {
    const [p, q] = [m.pts[i], m.pts[i + 1]];
    if (crosses(b, p, q)) return -m.r;
    least = Math.min(least, outside(b, p), outside(b, q), ...corners.map((c) => toSegment(c, p, q)));
  }
  return least - m.r;
}

const within = (b: Box, area: Box) => b.x0 >= area.x0 && b.y0 >= area.y0 && b.x1 <= area.x1 && b.y1 <= area.y1;
const leastOf = (b: Box, marks: Mark[]) => marks.reduce((a, m) => Math.min(a, clearance(b, m)), Infinity);

/**
 * the first spot whose plate stays on the stage and keeps a clear space from every mark, hard and
 * soft; failing that, the first that keeps it from the hard marks; failing that, the spot farthest
 * from them. a label drawn there covers no point, ring or line it is placed next to. a spot given as kept
 * (an index into spots) is taken first while it stays on the stage and clear of every mark; `at` is the index chosen
 */
export function placeOf(pen: Pen, st: Stage, s: string, spots: Spot[], hard: Mark[], soft: Mark[] = [], size = sizeOf(st, "label"), kept?: number): { spot: Spot; box: Box; at: number } {
  // a spot asked to stand exactly a clear space away counts as clear, whatever the rounding
  const gap = spaceOf(st).gap - ROUND_OFF;
  const tries = spots.map((spot) => {
    const box = plateBox(pen, st, s, spot, size);
    return { spot, box, on: within(box, { x0: st.x0, y0: st.y0, x1: st.x0 + st.w, y1: st.y0 + st.h }), hard: leastOf(box, hard), soft: leastOf(box, soft) };
  });
  const holds = kept === undefined ? undefined : tries[kept];
  const best =
    (holds && holds.on && holds.hard >= gap && holds.soft >= gap ? holds : undefined) ??
    tries.find((t) => t.on && t.hard >= gap && t.soft >= gap) ??
    tries.find((t) => t.on && t.hard >= gap) ??
    tries.reduce((a, t) => (Number(t.on) * 1e6 + t.hard > Number(a.on) * 1e6 + a.hard ? t : a));
  return { spot: best.spot, box: best.box, at: tries.indexOf(best) };
}
