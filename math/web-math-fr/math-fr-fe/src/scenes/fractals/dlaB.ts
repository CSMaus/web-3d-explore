import { ACT_RANGE_B, SECOND_START as ACT_START_B } from "@/scenes/fractals/dlaBActs";
import {
  BIG,
  EMPTY,
  EMPTY_RADIUS,
  FIELD,
  FIELD_MOST,
  GROWTH,
  NEEDLE,
  NEEDLE_LAYER,
  OTHER_BIG,
  PER,
  STRAIGHT_BIG,
  THOUSAND_COLS,
  TIP_COLS,
  TIP_HITS,
  TIP_LAYER,
  TIP_MOST,
  WALK_BIG,
  ZOOM_AT,
  ZOOM_LAYERS,
  arcsOf,
  dimensionAt,
  doubledOf,
  zoomFrameOf,
  zoomPlan,
  zoomUnits,
} from "@/scenes/fractals/dlaBKit";
import { MAIN, OTHER, STRAIGHT, circleOf, hitsOf, layerAt, particlesOf, rowsOf, thingItem, viewOf } from "@/scenes/fractals/dlaKit";
import type { Plan, Sheet } from "@/scenes/fractals/dlaSheet";
import { clamp01, lerp } from "@/scenes/kit";
import { frameBox, unitPx } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import { fitFigure, heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { LINE_STEP, spaceAt } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Box } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import type { Items, Read } from "@/scenes/stage/types";
import { COUNTS, doubling, massWithin } from "@/systems/aggregate";

/**
 * steps 11 to 20 of the page on diffusion-limited aggregation (thousand, name, empty, mass, dim, reseed, zoom, real, straight, next): the cluster grown to 2000 particles, the
 * name of the process, the circle that holds a few of the particles and many of the cells, the doubling of its radius, the dimension that follows, the cluster again from another
 * seed, a branch of it enlarged, the three real things beside the model, particles that fly straight, and the tip of a branch beside a needle. the cluster is drawn by a layer, which
 * grows by portions and never draws a path; the acts are named like their steps (`dlaBActs.ts`); the first ten steps are in `dlaA.ts`, and the parts both halves use are in
 * `dlaKit.ts` and `dlaBKit.ts`
 */

type Where = { wide: Frame; narrow: Frame };
const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);

// the room of the cluster and of the counters beside it (under it on a phone), in percent of the field
const FIGURE: Where = { wide: [3, 66, 6, 94], narrow: [4, 96, 1.5, 82] };
const PANEL: Where = { wide: [70, 98, 8, 92], narrow: [4, 96, 83, 99.5] };
// the share of the room a caption of several lines may fill across before it takes another line
const CAPTION_FILL = 0.85;

const [TWO, INK, SKY] = [ROLE_TONES.two, ROLE_TONES.ink, ROLE_TONES.sky];
const SECOND_UNIT = 10;

const props = (box: Box): Record<"x0" | "y0" | "x1" | "y1", number> => ({ x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 });

// the letters of the site's font are wider than the builder's measure of a text says, by about this share
const WIDER = 1.2;
/** about how wide a text is on a picture: the builder's measure, widened to the letters of the font */
const textWidth = (s: Sheet, text: string, kind: Parameters<typeof widthOf>[2]): number => WIDER * widthOf(s, text, kind);

/** the lines a caption takes to fit across a width, and the height they take with the plate round them */
const rowsFor = (s: Sheet, id: string, width: number): number => Math.max(1, Math.ceil(textWidth(s, s.book.word(id), "label") / (CAPTION_FILL * width)));
const heightFor = (s: Sheet, rows: number): number => heightOf(s, "label") * (1 + LINE_STEP * (rows - 1)) + 2 * spaceAt(unitPx(s.narrow)).pad;

/** a caption of this many lines whose middle stands at a height: the builder puts the first line at the height it is given, and the others under it */
function captionMiddle(s: Sheet, id: string, x: number, middle: number, rows: number, tone: Tone): string {
  return s.caption(id, x, middle + ((rows - 1) * heightOf(s, "label") * LINE_STEP) / 2, rows, { tone });
}

/** the approved texts of labels one under another, each in as many lines as the width of the room needs, the whole block centred in the room */
function captionsIn(s: Sheet, room: Box, list: { id: string; tone: Tone }[]): string[] {
  const [gap, width] = [(s.narrow ? 2 : 4) * nameGap(s), room.x1 - room.x0];
  const rows = list.map((one) => rowsFor(s, one.id, width));
  const total = rows.reduce((sum, n) => sum + heightFor(s, n), 0) + (list.length - 1) * gap;
  let top = (room.y0 + room.y1) / 2 + total / 2;
  return list.map((one, i) => {
    const high = heightFor(s, rows[i]);
    const name = captionMiddle(s, one.id, (room.x0 + room.x1) / 2, top - high / 2, rows[i], one.tone);
    top -= high + gap;
    return name;
  });
}

/** a head over its number, centred in a box: the number follows the picture, with this many digits after the decimal sign */
function readout(s: Sheet, room: Box, follow: (read: Read<Items>) => number, o: { off?: boolean; tone?: Tone } = {}): { label: string; value: string } {
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  const x = (room.x0 + room.x1) / 2;
  const label = s.label("readout.dim", x, room.y1 - lab / 2, { align: "center", off: o.off });
  const value = s.num(x, room.y1 - lab - gap - num / 2, 0, { align: "center", fixed: 2, tone: o.tone ?? "ink", solo: true, off: o.off });
  s.link(value, "value", follow);
  return { label, value };
}

// --- step 11, thousand ---

function thousand(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, FIGURE), 1), THOUSAND_COLS);
  const layer = layerAt(s, BIG, view.box, ACT_RANGE_B.thousand.start);
  s.act("thousand", (v) => ({ [layer]: { count: v * PER } }));
  rowsOf(s, boxOf(s, PANEL), [{ head: "fixed.count", start: ACT_RANGE_B.thousand.start, follow: (read) => particlesOf(read, layer, PER), whole: true }]);
  return [layer];
}

// --- step 12, name ---

// the two names stand one under the other: beside the cluster on a wide stage, under it on a phone, each across the whole width of its room
const NAME_FIGURE: Where = { wide: FIGURE.wide, narrow: [4, 96, 1.5, 54] };
const NAME_ROOM: Where = { wide: [70, 98, 20, 80], narrow: [4, 96, 55.5, 99.8] };

function name(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, NAME_FIGURE), 1), THOUSAND_COLS);
  const layer = layerAt(s, BIG, view.box, COUNTS.thousand);
  // the first part is the cluster, in its colour; the second is the walk that brings the particles, in the colour of the paths
  captionsIn(s, boxOf(s, NAME_ROOM), [
    { id: "name.first", tone: "one" },
    { id: "name.second", tone: "two" },
  ]);
  return [layer];
}

// --- step 13, empty ---

const EMPTY_FIGURE: Where = { wide: FIGURE.wide, narrow: [4, 96, 1.5, 74] };
const EMPTY_PANEL: Where = { wide: PANEL.wide, narrow: [4, 96, 75, 99.5] };
const EMPTY_RING = circleOf(THOUSAND_COLS, TWO, 2);

function empty(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, EMPTY_FIGURE), 1), THOUSAND_COLS);
  const layer = layerAt(s, BIG, view.box, COUNTS.thousand);
  s.own("e_ring", EMPTY_RING, { ...props(view.box), r: EMPTY_RADIUS });
  // the radius from the first particle to the circle, named R
  const [from, to] = [view.at(0, 0), view.at(EMPTY_RADIUS, 0)];
  s.seg(from[0], from[1], to[0], to[1], { tone: "two", weight: 2 });
  s.lit((from[0] + to[0]) / 2, from[1] + nameGap(s) + heightOf(s, "label") / 2, "R", { tone: "two", align: "center" });
  s.need(EMPTY);
  rowsOf(s, boxOf(s, EMPTY_PANEL), [
    { head: "in.circle", start: 0, whole: true, tone: "one", follow: () => EMPTY().particles },
    { head: "cells.circle", start: 0, whole: true, tone: "ink", follow: () => EMPTY().cells },
  ]);
  return [layer];
}

// --- step 14, mass ---

// on a phone the cluster takes half the height: under it the line and the solid circle stand side by side, and under them the three counters
const MASS_FIGURE: Where = { wide: FIGURE.wide, narrow: [4, 96, 1.5, 52] };
const MASS_COMPARE: Where = { wide: [70, 98, 6, 38], narrow: [4, 96, 52.5, 64] };
const MASS_PANEL: Where = { wide: [70, 98, 44, 94], narrow: [4, 96, 65, 99.8] };
const RING_SMALL = circleOf(THOUSAND_COLS, INK, 2);
const RING_LARGE = circleOf(THOUSAND_COLS, SKY, 2);
const MULTIPLIER = { line: "×2", disc: "×4" };

// the figure of the comparison is this many heights of a label across on a phone, and the space between a figure and its name, and the name and its factor, is this many name gaps
const COMPARE_SIDE = 2;
const COMPARE_GAPS = 1.5;

/** the line and the solid circle, each at its size and doubled, with its name and the factor its count grows by on one line beside it: stacked on a wide stage, side by side on a phone */
function compare(s: Sheet, room: Box): string[] {
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const side = s.narrow ? COMPARE_SIDE * lab : (room.y1 - room.y0 - 2 * gap) / 2;
  return (["line", "disc"] as const).map((kind, k) => {
    const left = s.narrow ? room.x0 + (k * (room.x1 - room.x0)) / 2 : room.x0;
    const y = s.narrow ? (room.y0 + room.y1) / 2 : room.y1 - side / 2 - k * (side + 2 * gap);
    const item = s.own(`m_double_${kind}`, doubledOf(kind), { x0: left, y0: y - side / 2, x1: left + side, y1: y + side / 2 });
    s.label(`${kind}.name`, left + side + COMPARE_GAPS * gap, y, { align: "left" });
    // the factor stands at the right end of the block, so it never meets the name
    s.lit(left + (room.x1 - room.x0) / (s.narrow ? 2 : 1) - gap, y, MULTIPLIER[kind], { tone: "two", align: "right", role: "number" });
    return item;
  });
}

function mass(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, MASS_FIGURE), 1), THOUSAND_COLS);
  const layer = layerAt(s, BIG, view.box, COUNTS.thousand);
  const start = ACT_RANGE_B.mass.start;
  const small = s.own("m_ring_small", RING_SMALL, { ...props(view.box), r: start });
  const large = s.own("m_ring_large", RING_LARGE, { ...props(view.box), r: 2 * start });
  s.act("mass", (v) => ({ [small]: { r: v }, [large]: { r: 2 * v } }));
  compare(s, boxOf(s, MASS_COMPARE));
  // both counts and their ratio follow the drawn small circle, whole cells of radius
  const radius = (read: Read<Items>): number => Math.round(read.value(small, "r"));
  rowsOf(s, boxOf(s, MASS_PANEL), [
    { head: "in.small", start: 0, whole: true, tone: "ink", follow: (read) => massWithin(MAIN(), COUNTS.thousand, radius(read)) },
    { head: "in.large", start: 0, whole: true, tone: "sky", follow: (read) => massWithin(MAIN(), COUNTS.thousand, 2 * radius(read)) },
    { head: "times.more", start: 0, fixed: 1, tone: "two", follow: (read) => doubling(MAIN(), COUNTS.thousand, radius(read)) },
  ]);
  return [layer, small, large];
}

// --- step 15, dim ---

// the cluster at the left (above on a phone), the three rows of the doubling, and the answer under them
const DIM_FIGURE: Where = { wide: [3, 44, 6, 94], narrow: [18, 82, 1, 42] };
const DIM_ROWS: Where = { wide: [48, 98, 8, 66], narrow: [4, 96, 43, 80] };
const DIM_ANSWER: Where = { wide: [48, 98, 70, 94], narrow: [4, 96, 81, 99.5] };
const DIM_CHARS = 7;
// where a formula stands across its row, as a share of the width: the name of the row is at its left end
const DIM_AT = 0.66;

/** a number as a formula writes it: the decimal sign of the language is set by the formula itself */
const texFixed = (value: number, digits: number): string => value.toFixed(digits);

/** the formula of a row, as on the step slope of the chapter on dimension: the doubling to the power, the growth of the count */
const doublingTex = (power: string, growth: string): string => `${inColour(SKY, "2")}^{${inColour(INK, power)}}=${inColour(TWO, growth)}`;

function dim(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, DIM_FIGURE), 1), THOUSAND_COLS);
  const layer = layerAt(s, BIG, view.box, COUNTS.thousand);
  s.need(GROWTH);
  const area = boxOf(s, DIM_ROWS);
  const [w, pitch] = [area.x1 - area.x0, (area.y1 - area.y0) / 3];
  const rows: { name: string; power: string; growth: () => string }[] = [
    { name: "line.name", power: "1", growth: () => "2" },
    { name: "disc.name", power: "2", growth: () => "4" },
    { name: "cluster.name", power: "D", growth: () => texFixed(GROWTH().factor, 1) },
  ];
  const formulas = rows.map((row, i) => {
    const y = area.y1 - pitch * (i + 0.5);
    s.label(row.name, area.x0, y, { align: "left" });
    return s.formula(() => doublingTex(row.power, row.growth()), area.x0 + DIM_AT * w, y, { chars: DIM_CHARS });
  });
  const answer = boxOf(s, DIM_ANSWER);
  const [x, lab] = [(answer.x0 + answer.x1) / 2, heightOf(s, "label")];
  s.label("readout.dim", x, answer.y1 - lab / 2, { align: "center" });
  s.formula(() => `${inColour(INK, "D")}\\approx ${inColour(INK, texFixed(GROWTH().power, 1))}`, x, (answer.y0 + answer.y1) / 2 - lab / 2, { chars: DIM_CHARS });
  return [...formulas, layer];
}

// --- step 16, reseed ---

// the new cluster big and the one of before small beside it (under it on a phone), each with its dimension under it
const RESEED_BIG: Where = { wide: [3, 54, 6, 80], narrow: [4, 96, 1.5, 58] };
const RESEED_SMALL: Where = { wide: [66, 94, 14, 46], narrow: [62, 86, 65, 83] };
const RESEED_NEW: Where = { wide: [3, 54, 82, 98], narrow: [4, 50, 62, 78] };
const RESEED_OLD_NAME: Where = { wide: [66, 94, 8, 13], narrow: [52, 96, 59, 64] };
const RESEED_OLD: Where = { wide: [66, 94, 48, 62], narrow: [52, 96, 85, 99.5] };

function reseed(s: Sheet): string[] {
  const [big, small] = [fitFigure(boxOf(s, RESEED_BIG), 1), fitFigure(boxOf(s, RESEED_SMALL), 1)];
  const before = layerAt(s, BIG, big, COUNTS.thousand);
  const fresh = layerAt(s, OTHER_BIG, big, COUNTS.hundred, { off: true });
  readout(s, boxOf(s, RESEED_NEW), (read) => (read.value(fresh, "alpha") > 0.5 ? dimensionAt(OTHER, particlesOf(read, fresh, PER)) : dimensionAt(MAIN, COUNTS.thousand)));
  const old = readout(s, boxOf(s, RESEED_OLD), () => dimensionAt(MAIN, COUNTS.thousand), { off: true });
  const room = boxOf(s, RESEED_OLD_NAME);
  const past = s.label("past.name", (room.x0 + room.x1) / 2, (room.y0 + room.y1) / 2, { align: "center", off: true });
  // the button brings the new cluster in, grown over the old one's place, and the old one goes small to its corner with its own dimension
  s.act("reseed", (v) => ({
    [before]: { x0: lerp(big.x0, small.x0, v), y0: lerp(big.y0, small.y0, v), x1: lerp(big.x1, small.x1, v), y1: lerp(big.y1, small.y1, v) },
    [fresh]: { alpha: v, count: lerp(COUNTS.hundred, COUNTS.thousand, v) * PER },
    [old.label]: { alpha: v },
    [old.value]: { alpha: v },
    [past]: { alpha: v },
  }));
  return [before, fresh];
}

// --- step 17, zoom ---

const ZOOM_FRAME = zoomFrameOf();

function zoom(s: Sheet): string[] {
  const plan = zoomPlan(s.narrow);
  const layer = layerAt(s, BIG, plan.cluster, COUNTS.thousand);
  s.need(ZOOM_AT);
  const frame = s.own("z_frame", ZOOM_FRAME, { ...props(plan.cluster), at: 0, tx0: plan.big.x0, ty0: plan.big.y0, tx1: plan.big.x1, ty1: plan.big.y1 });
  // the enlargements stand over one another in the place of the big picture, the one of the branch the frame is on shown
  const zoomed = ZOOM_LAYERS.map((one) => layerAt(s, one, plan.big, COUNTS.thousand, { off: true }));
  s.act("zoom", (v) => ({
    [frame]: { at: zoomUnits(v) },
    ...Object.fromEntries(zoomed.map((item, k) => [item, { alpha: clamp01(1 - Math.abs(v - k)) }])),
  }));
  return [layer, ...zoomed];
}

// --- step 18, real ---

// the three drawings of the first step and the model: four in a row on a wide stage, each with its line under it, and four one under another on a phone, each with its line beside it
const REAL_AREA: Where = { wide: [3, 98, 14, 96], narrow: [3, 97, 2, 99] };
const REAL_KINDS = ["frost", "wire", "stone"] as const;
// a drawing is this share of the width of its place on a wide stage, and of the height of its row on a phone
const REAL_SHARE = 0.8;
const REAL_ROW_SHARE = 0.86;

function real(s: Sheet): string[] {
  const [area, gap] = [boxOf(s, REAL_AREA), nameGap(s)];
  const [columns, rows] = s.narrow ? [1, 4] : [4, 1];
  const [cellW, cellH] = [(area.x1 - area.x0) / columns, (area.y1 - area.y0) / rows];
  const shown: string[] = [];
  const names = [...REAL_KINDS.map((kind) => `real.${kind}`), "cluster.name"];
  names.forEach((id, k) => {
    const [col, row] = [k % columns, Math.floor(k / columns)];
    const [left, top] = [area.x0 + col * cellW, area.y1 - row * cellH];
    // the drawing, and the room of its line: under it on a wide stage, beside it on a phone
    const side = s.narrow ? cellH * REAL_ROW_SHARE : cellW * REAL_SHARE;
    const box: Box = s.narrow
      ? { x0: left + gap, y0: top - (cellH + side) / 2, x1: left + gap + side, y1: top - (cellH - side) / 2 }
      : { x0: left + (cellW - side) / 2, y0: top - gap - side, x1: left + (cellW + side) / 2, y1: top - gap };
    const room: Box = s.narrow ? { x0: box.x1 + 2 * gap, y0: top - cellH, x1: area.x1, y1: top } : { x0: left, y0: area.y0, x1: left + cellW, y1: box.y0 - gap };
    const lines = rowsFor(s, id, room.x1 - room.x0);
    const [cx, cy] = [(room.x0 + room.x1) / 2, s.narrow ? top - cellH / 2 : room.y1 - heightFor(s, lines) / 2];
    if (k < REAL_KINDS.length) {
      shown.push(s.own(`r_thing_${REAL_KINDS[k]}`, thingItem(REAL_KINDS[k]), box));
      captionMiddle(s, id, cx, cy, lines, "ink");
    } else {
      shown.push(layerAt(s, BIG, box, COUNTS.thousand));
      s.label(id, cx, cy, { align: "center", tone: "ink" });
    }
  });
  return shown;
}

// --- step 19, straight ---

const STRAIGHT_ROOMS: { left: Where; right: Where; nameLeft: Where; nameRight: Where; readLeft: Where; readRight: Where } = {
  left: { wide: [3, 48, 12, 80], narrow: [2, 49, 14, 62] },
  right: { wide: [52, 97, 12, 80], narrow: [51, 98, 14, 62] },
  nameLeft: { wide: [3, 48, 5, 10], narrow: [2, 49, 7, 12] },
  nameRight: { wide: [52, 97, 5, 10], narrow: [51, 98, 7, 12] },
  readLeft: { wide: [3, 48, 82, 98], narrow: [2, 49, 66, 82] },
  readRight: { wide: [52, 97, 82, 98], narrow: [51, 98, 66, 82] },
};

function straight(s: Sheet): string[] {
  const [a, b] = [fitFigure(boxOf(s, STRAIGHT_ROOMS.left), 1), fitFigure(boxOf(s, STRAIGHT_ROOMS.right), 1)];
  const start = COUNTS.hundred;
  const left = layerAt(s, WALK_BIG, a, start);
  const right = layerAt(s, STRAIGHT_BIG, b, start);
  const put = (id: string, where: Where): string => {
    const room = boxOf(s, where);
    return s.label(id, (room.x0 + room.x1) / 2, (room.y0 + room.y1) / 2, { align: "center", tone: "ink" });
  };
  put("wander.name", STRAIGHT_ROOMS.nameLeft);
  put("fly.name", STRAIGHT_ROOMS.nameRight);
  // the button grows both from the same number of particles to 2000 at once
  s.act("straight", (v) => {
    const count = lerp(start, COUNTS.thousand, v) * PER;
    return { [left]: { count }, [right]: { count } };
  });
  readout(s, boxOf(s, STRAIGHT_ROOMS.readLeft), (read) => dimensionAt(MAIN, particlesOf(read, left, PER)));
  readout(s, boxOf(s, STRAIGHT_ROOMS.readRight), (read) => dimensionAt(STRAIGHT, particlesOf(read, right, PER)));
  return [left, right];
}

// --- step 20, next ---

// the tip of a branch with the marks of the trial particles at the left, the needle with the marks of its field at the right: two windows of one kind, side by side
const NEXT_ROOMS: { left: Where; right: Where } = {
  left: { wide: [3, 48, 6, 94], narrow: [2, 49, 22, 72] },
  right: { wide: [52, 97, 6, 94], narrow: [51, 98, 22, 72] },
};
// the marks of the first sites that fit this many units of the value `probes` (a unit is `SECOND_UNIT` sites)
const ALL_SITES = 100;
const HITS = hitsOf(TIP_COLS, () => TIP_HITS(), TIP_MOST, TWO, INK, SECOND_UNIT);
const FIELD_MARKS = hitsOf(TIP_COLS, () => FIELD(), () => FIELD_MOST, TWO, INK, SECOND_UNIT);
const ARCS = arcsOf(TIP_COLS);

function next(s: Sheet): string[] {
  const [a, b] = [fitFigure(boxOf(s, NEXT_ROOMS.left), 1), fitFigure(boxOf(s, NEXT_ROOMS.right), 1)];
  for (const data of [TIP_HITS, NEEDLE, FIELD]) s.need(data);
  const branch = layerAt(s, TIP_LAYER, a, COUNTS.hundred);
  s.own("n_hits", HITS, { ...props(a), probes: ALL_SITES });
  const needle = layerAt(s, NEEDLE_LAYER, b, COUNTS.hundred);
  s.own("n_field", FIELD_MARKS, { ...props(b), probes: ALL_SITES });
  s.own("n_arcs", ARCS, props(b));
  return [branch, needle];
}

export const SECOND: Plan[] = [
  { id: "thousand", layout: "pair", acts: ["thousand"], build: thousand },
  { id: "name", layout: "pair", build: name },
  { id: "empty", layout: "pair", build: empty },
  { id: "mass", layout: "pair", acts: ["mass"], build: mass },
  { id: "dim", layout: "pair", build: dim },
  { id: "reseed", layout: "pair", acts: ["reseed"], build: reseed },
  { id: "zoom", layout: "pair", acts: ["zoom"], build: zoom },
  { id: "real", layout: "solo", build: real },
  { id: "straight", layout: "pair", acts: ["straight"], build: straight },
  { id: "next", layout: "pair", build: next },
];

export const SECOND_START: Record<string, number> = { ...ACT_START_B };
