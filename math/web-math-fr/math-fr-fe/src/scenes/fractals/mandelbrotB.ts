import { ALL_COLS, R_HI, R_LO } from "@/scenes/chaos/bifurcationData";
import { inRole } from "@/scenes/fractals/dimensionKit";
import { ACT_RANGE_B, AXIS_RANGE, SECOND_START, heldOnAxis } from "@/scenes/fractals/mandelbrotBActs";
import {
  COLUMN,
  COPY_WINDOW,
  MAP_COLUMNS,
  POND_DATA,
  POND_MAP,
  TURNED_DATA,
  TURNED_FROM,
  TURNED_MAP,
  TURNED_TO,
  bandOf,
  belowOf,
  boxOf,
  nameStack,
  slideOn,
  stackOf,
  valuesPlane,
} from "@/scenes/fractals/mandelbrotBKit";
import type { Where } from "@/scenes/fractals/mandelbrotBKit";
import { MORE } from "@/scenes/fractals/mandelbrotBMore";
import { ZOOM_PANES, enlargement } from "@/scenes/fractals/mandelbrotBZoom";
import { C_AXES, setLayer } from "@/scenes/fractals/mandelbrotKit";
import type { Plan, Sheet } from "@/scenes/fractals/mandelbrotSheet";
import { unitsOf } from "@/scenes/stage/frames";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { propsOf } from "@/scenes/stage/parts";
import { plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { COPY_VIEWS, WINDOW_C, WINDOW_FRAME_UP } from "@/systems/mandelbrotMap";
import { DOUBLING_C, GAPS, GAP_RATIOS, MATCHES, cOfR } from "@/systems/mandelbrotStory";

/**
 * steps 11 to 16 of the page on the Mandelbrot set (axis, doubling, ratio, pond, window, copy): the horizontal axis of the set with the two places where its parts meet, the map of the
 * values the orbit of zero comes to under the set on one axis of c, the stretches between the doublings and the ratio of the two, the same map for the pond turned over under the pond's own,
 * the window of 3 on both, and the enlargement of the small copy of the set that sits in it. steps 17 to 21 are in `mandelbrotBMore.ts`; the parts the steps share are in `mandelbrotBKit.ts`,
 * the values the reader sets in `mandelbrotBActs.ts`, the numbers in `src/systems/mandelbrotMap.ts`
 */

const DOT = 4;
// the plane of the whole set as the step `set` of the first half has it: on a phone it takes the whole width
const WHOLE: Where = { wide: [3, 62, 14, 94], narrow: [2, 98, 12, 99] };

// --- step 11, axis: the horizontal axis of the set, and the two places where its parts meet ---

/** the places the step marks: the end of the heart where the circle begins, and the end of the circle where the next bud begins, each with the row its number stands in over the axis */
const MEETS: { c: number; row: 1 | 2 }[] = [
  { c: DOUBLING_C[0], row: 1 },
  { c: DOUBLING_C[1], row: 2 },
];

function axis(s: Sheet): string[] {
  const plane = valuesPlane(s, boxOf(s, WHOLE), { named: false, axes: C_AXES });
  const layer = setLayer(s, plane.box);
  const [from, to] = [plane.toStage([AXIS_RANGE.min, 0]), plane.toStage([AXIS_RANGE.max, 0])];
  // the axis from -2 to 0,25 in the colour of the role of a part, thick, over the thin axis of the plane
  const line = s.seg(from[0], from[1], to[0], to[1], { tone: "two", weight: 3 });
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  for (const { c, row } of MEETS) {
    const [x, y] = plane.toStage([c, 0]);
    s.dot(x, y, { tone: "ink", size: DOT, trail: 0 });
    // the number over the dot; the second stands a row higher with a line to its dot, so the two never touch
    const base = y + unitsOf(s.narrow, DOT);
    const centre = base + gap + num / 2 + (row - 1) * (num + 2 * gap);
    if (row > 1) s.seg(x, base, x, centre - num / 2 - gap, { tone: "ink" });
    s.num(x, centre, c, { digits: 2, tone: "ink" });
  }
  s.label("set.name", plane.box.x0, plane.box.y1 + gap + heightOf(s, "label") / 2, { tone: "ink", align: "left" });
  return [plane.axes, layer, line];
}

// --- step 12, doubling: the map of the values of the orbit under the set, the point that is led along the axis ---

function doubling(s: Sheet): string[] {
  const stack = stackOf(s);
  nameStack(s, stack);
  const start = ACT_RANGE_B.doubling.start;
  const slide = slideOn(s, stack.set.y0, start, "doubling", (v) => stack.at(heldOnAxis(v)));
  // the column of the point: a line down through the set and the map, and the values the orbit comes to at that c, on the map
  const column = s.own("column", COLUMN, { x: stack.at(start), y0: stack.map.y0, y1: stack.set.y1, m0: stack.map.y0, m1: stack.map.y1, c: start }, { solo: true });
  s.act("doubling", (v) => ({ [column]: { x: stack.at(heldOnAxis(v)), c: heldOnAxis(v) } }));
  return [stack.setAxes, slide.dot, stack.mapAxes];
}

// --- step 13, ratio: the stretches between the doublings, and the ratio of the two ---

// the half length of the end of a bracket, in number heights
const BRACKET_END = 0.5;

/**
 * a bracket over the stretch from `a` to `b` of the axis, under the axis of the set, with its number in it: two pieces of a line with an end at each side of the number, so no line
 * runs under the number
 */
function bracket(s: Sheet, at: (c: number) => number, a: number, b: number, y: number, value: number, tone: "two" | "sky"): void {
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const [left, right, mid] = [at(a), at(b), (at(a) + at(b)) / 2];
  const half = widthOf(s, plainTo(value, 3), "number") / 2 + gap;
  s.seg(left, y - num * BRACKET_END, left, y + num * BRACKET_END, { tone, weight: 2 });
  s.seg(right, y - num * BRACKET_END, right, y + num * BRACKET_END, { tone, weight: 2 });
  s.seg(left, y, mid - half, y, { tone, weight: 2 });
  s.seg(mid + half, y, right, y, { tone, weight: 2 });
  s.num(mid, y, value, { digits: 3, tone });
}

const FORMULA_AT: Where = { wide: [68, 98, 30, 50], narrow: [4, 96, 81, 90] };
const RATIO_CHARS = 14;

function ratio(s: Sheet): string[] {
  const stack = stackOf(s);
  nameStack(s, stack, { orbit: false });
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const y = stack.set.y0 - gap - num / 2;
  // the stretch from the end of the circle to the next doubling is the short one, and stands left of the long one
  bracket(s, stack.at, DOUBLING_C[1], DOUBLING_C[0], y, GAPS[0], "two");
  const short = s.seg(stack.at(DOUBLING_C[2]), y - num * BRACKET_END, stack.at(DOUBLING_C[2]), y + num * BRACKET_END, { tone: "sky", weight: 2 });
  s.seg(stack.at(DOUBLING_C[2]), y, stack.at(DOUBLING_C[1]), y, { tone: "sky", weight: 2 });
  s.seg(stack.at(DOUBLING_C[1]), y - num * BRACKET_END, stack.at(DOUBLING_C[1]), y + num * BRACKET_END, { tone: "sky", weight: 2 });
  // its number is too wide for it: it stands at its left, on the same line
  s.num(stack.at(DOUBLING_C[2]) - gap, y, GAPS[1], { digits: 3, tone: "sky", align: "right" });
  // the calculation of the ratio, its two numbers in the colours of their brackets, and the number it comes to
  const at = boxOf(s, FORMULA_AT);
  s.formula(
    () => `${inRole("two", GAPS[0].toFixed(1))}:${inRole("sky", GAPS[1].toFixed(3))}\\approx ${inRole("ink", GAP_RATIOS[0].toFixed(1))}`,
    (at.x0 + at.x1) / 2,
    (at.y0 + at.y1) / 2,
    { chars: RATIO_CHARS },
  );
  // the number the ratio comes to, on the line of the brackets, at the right end of it, past the longer of the two
  s.label("ratio.next", stack.map.x1, y, { tone: "ink", align: "right" });
  return [stack.setAxes, stack.mapAxes, short];
}

// --- step 14, pond: the map of the pond over the map of this chapter turned over, three pairs joined ---

const POND_TOP: Where = { wide: [3, 64, 12, 34], narrow: [4, 96, 12, 30] };
const POND_BOTTOM: Where = { wide: [3, 64, 64, 86], narrow: [4, 96, 57.5, 75.5] };
const POND_RECORD: Where = { wide: [68, 98, 30, 50], narrow: [4, 96, 88, 97] };
const POND_CHARS = 13;
// the pairs the step joins: the number r of the pond and the number c on the axis that match it, the first, the second and the last of the pairs of the chapter
const POND_PAIRS = [MATCHES[0], MATCHES[1], MATCHES[3]];

function pond(s: Sheet): string[] {
  const [top, bottom] = [boxOf(s, POND_TOP), boxOf(s, POND_BOTTOM)];
  const [num, gap, lab] = [heightOf(s, "number"), nameGap(s), heightOf(s, "label")];
  s.need(POND_DATA);
  s.need(TURNED_DATA);
  const upper = s.own("pond_map", POND_MAP, { ...propsOf(top), reach: ALL_COLS, lines: 0 });
  const lower = s.own("turned_map", TURNED_MAP, { ...propsOf(bottom), reach: MAP_COLUMNS - 1, lines: 0 });
  s.frame(top.x0, top.y0, top.x1, top.y1, { tone: "muted" });
  s.frame(bottom.x0, bottom.y0, bottom.x1, bottom.y1, { tone: "muted" });
  s.label("axis.r", top.x0, top.y1 + gap + lab / 2, { tone: "muted", align: "left" });
  s.label("axis.c", bottom.x0, bottom.y0 - gap - lab / 2, { tone: "muted", align: "left" });
  const [rRow, cRow] = [top.y0 - gap - num / 2, bottom.y1 + gap + num / 2];
  const across = top.x1 - top.x0;
  // the number r stands over the same stretch of the page as its place on the pond's map, and the number c at its place on the turned map, which runs from -0,5 to -2
  for (const { r, c } of POND_PAIRS) {
    const xr = top.x0 + ((r - R_LO) / (R_HI - R_LO)) * across;
    const xc = bottom.x0 + ((TURNED_FROM - c) / (TURNED_FROM - TURNED_TO)) * across;
    s.num(xr, rRow, r, { digits: 3, tone: "ink" });
    s.num(xc, cRow, c, { digits: 2, tone: "ink" });
    s.seg(xr, rRow - num / 2 - gap, xc, cRow + num / 2 + gap, { tone: "two", weight: 1.5 });
  }
  // the change of letters: c from r
  const at = boxOf(s, POND_RECORD);
  s.formula(() => "c=r/2-r^{2}/4", (at.x0 + at.x1) / 2, (at.y0 + at.y1) / 2, { chars: POND_CHARS });
  return [upper, lower];
}

// --- step 15, window: the window of 3 on the map, and the small dark spot over it on the set ---

function window(s: Sheet): string[] {
  const stack = stackOf(s);
  nameStack(s, stack);
  const [x0, x1] = [stack.at(WINDOW_C[0]), stack.at(WINDOW_C[1])];
  // the stripe over the window on the map, and the frame over the same stretch of the axis on the set: one upright line holds both
  const stripe = s.own("window_band", bandOf(ROLE_TONES.two), { x0, y0: stack.map.y0, x1, y1: stack.map.y1 });
  const frame = s.frame(x0, stack.set.y0, x1, stack.set.y0 + WINDOW_FRAME_UP * stack.perUnit, { tone: "two", weight: 1.5 });
  s.num((x0 + x1) / 2, stack.map.y0 - belowOf(s), cOfR(MATCHES[2].r), { digits: 2, tone: "ink" });
  return [stack.setAxes, stripe, frame, stack.mapAxes];
}

// --- step 16, copy: the small copy enlarged, the whole set beside it in the same size ---

function copy(s: Sheet): string[] {
  return enlargement(s, { ...ZOOM_PANES, windowed: COPY_WINDOW, views: COPY_VIEWS, act: "copy", look: "copy_view" });
}

export const FIRST_PART: Plan[] = [
  { id: "axis", layout: "pair", build: axis },
  { id: "doubling", layout: "pair", acts: ["doubling"], build: doubling },
  { id: "ratio", layout: "pair", build: ratio },
  { id: "pond", layout: "pair", build: pond },
  { id: "window", layout: "pair", build: window },
  { id: "copy", layout: "pair", acts: ["copy"], build: copy },
];

export const SECOND: Plan[] = [...FIRST_PART, ...MORE];

export { SECOND_START };
