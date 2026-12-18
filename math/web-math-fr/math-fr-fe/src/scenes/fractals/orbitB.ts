import { ACT_RANGE_B, APART_PLANE, BORDER_PLANE, C_CYCLE, C_FATE, C_ZERO, CLOSE_PLANE, CYCLE_PLANE, HOLD_B, PAINT_PLANE, SECOND_START, SMALL_PLANES, START_B, TWO_PLANE, UNIT_PLANE } from "@/scenes/fractals/orbitBActs";
import {
  COUNT_C,
  COUNT_MOST,
  PAINT_GRID,
  SCALE_SHADES,
  areasWith,
  axesMarks,
  bandBox,
  bandLayer,
  chainOn,
  crossing,
  outsideFill,
  narrowOf,
  numberSpot,
  perStage,
  ringMarks,
  routeMarks,
  shadeOfStart,
  squareStep,
  startLeavingAt,
  startStaying,
  stepWith,
  swatchOf,
  tagOn,
} from "@/scenes/fractals/orbitBKit";
import {
  ESCAPE_TONE,
  STAY_TONE,
  TEX_I,
  armTo,
  arrowBetween,
  circleOf,
  degreesText,
  distanceText,
  hop,
  inRole,
  kitOn,
  moverOn,
  planeBox,
  pointOn,
  readNumber,
  readouts,
  unitCircle,
  unitDisc,
  unitOn,
  wholeBox,
} from "@/scenes/fractals/orbitKit";
import type { Follow, Kit } from "@/scenes/fractals/orbitKit";
import { TEXT_SIZES, frameBox, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import type { Mark } from "@/scenes/stage/place";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { abs, add, degrees, fromDegrees, iterate, square, squares } from "@/systems/complex";
import type { C } from "@/systems/complex";
import { escapeStep } from "@/systems/escape";

/**
 * steps 11 to 20 of the page on iteration on the plane (outside, on, apart, border, addc, cycle, fate, two, count, paint): the second outcome, the start on the circle,
 * the doubling of the angle of two points that stand almost together, the whole picture for the plain square, the step with c added, the orbit that goes between two
 * points, the outcome of an orbit for c = -0,5 + 0,5i, the rule of the circle of radius 2, the count of steps to leave, and the whole plane painted by that count. the
 * parts that the steps share are in `orbitBKit.ts`, the values the reader sets in `orbitBActs.ts`; the plane, the point that is dragged and the orbit are those of `orbitKit.ts`
 */

// the plane of a step with a record beside it (under it on a phone), or of a step with nothing beside it, which takes the whole field
const planeIn = (s: Sheet, spec: PlaneSpec, beside: boolean, three = false): Kit => kitOn(s, beside ? areasWith(s, three).chart : wholeBox(s), spec);

// --- steps 11 and 12: the outcomes that stay out of the first half ---

const OUTSIDE_POINTS = 7;
// the name of the region stands in the free corner of the plane, in numbers
const OUTSIDE_NAME: C = [2.45, -1.45];

function outsideStep(s: Sheet): string[] {
  const kit = planeIn(s, UNIT_PLANE, false);
  outsideFill(s, kit, { tone: ESCAPE_TONE });
  unitCircle(s, kit, { tone: "ink" });
  const m = moverOn(s, kit, START_B.outside, { x: "outsideX", y: "outsideY" }, HOLD_B.outside, { tone: "one" });
  const chain = chainOn(s, kit, START_B.outside, m.numbers, { count: OUTSIDE_POINTS, next: squareStep, tone: "two" });
  const name = kit.at(null, OUTSIDE_NAME);
  s.label("escape.name", name[0], name[1], { align: "center" });
  return [kit.plane.axes, m.dot, ...chain.dots];
}

const ON_POINTS = 4;
// the room a point keeps clear for its dot and its ring, where the numbers of the angles do not stand, in pixels
const ON_CLEAR_PX = 22;

function onStep(s: Sheet): string[] {
  const kit = planeIn(s, UNIT_PLANE, false);
  unitCircle(s, kit, { tone: "ink" });
  const m = moverOn(s, kit, START_B.on, { x: "onX", y: "onY" }, HOLD_B.circle, { tone: "one" });
  const chain = chainOn(s, kit, START_B.on, m.numbers, { count: ON_POINTS, next: squareStep, tone: "two" });
  // the numbers of the angles have one name, which stands in a corner of the plane clear of the circle and the axes
  s.free("angle.name", kit.at(null, [-2.7, 1.7]), { bounds: kit.plane.box, avoid: [...ringMarks(kit, 1), ...axesMarks(s, kit)] });
  // the point k of the orbit; the number of its angle stands at a free place beside it, found for the start of the step and kept at the same shift from the point as it moves
  const pointOf = (z: C, k: number): C => squares(z, k + 1)[k];
  const avoid: Mark[] = [
    ...ringMarks(kit, 1),
    ...axesMarks(s, kit),
    ...routeMarks(kit, chain.route(null)),
    ...Array.from({ length: ON_POINTS + 1 }, (_, k): Mark => ({ pts: [kit.at(null, pointOf(START_B.on, k))], r: unitsOf(s.narrow, ON_CLEAR_PX) })),
  ];
  const shifts = Array.from({ length: ON_POINTS + 1 }, (_, k): Point => {
    const p = kit.at(null, pointOf(START_B.on, k));
    const spot = numberSpot(s, degreesText(degrees(pointOf(START_B.on, k))), p, avoid);
    return [spot[0] - p[0], spot[1] - p[1]];
  });
  const shiftOf = perStage<Point[]>(s, "shifts", shifts);
  const narrow = narrowOf(s, kit);
  const placeOf = (read: Read<Items> | null, z: C, k: number): Point => {
    const [p, own] = [kit.at(read, pointOf(z, k)), shiftOf(read ? narrow(read) : s.narrow)[k]];
    return [p[0] + own[0], p[1] + own[1]];
  };
  const angles = Array.from({ length: ON_POINTS + 1 }, (_, k) =>
    readNumber(
      s,
      "deg",
      degreesText,
      placeOf(null, START_B.on, k),
      degrees(pointOf(START_B.on, k)),
      k === 0 ? "one" : "two",
      { x: (read) => placeOf(read, m.numbers(read), k)[0], y: (read) => placeOf(read, m.numbers(read), k)[1], value: (read) => degrees(pointOf(m.numbers(read), k)) },
    ),
  );
  return [kit.plane.axes, m.dot, ...chain.dots, ...angles];
}

// --- step 13: two points that stand almost together ---

const APART_START: [C, C] = [fromDegrees(1, 40), fromDegrees(1, 41)];
const APART_STEPS = ACT_RANGE_B.apart.max;

/** the difference of the angles of the two starts after `k` steps of squaring, whole degrees */
export const gapAt = (k: number): number => {
  const [a, b] = APART_START.map((z) => squares(z, k + 1)[k]);
  return Math.round(degrees(b) - degrees(a));
};

function apartStep(s: Sheet): string[] {
  const kit = planeIn(s, APART_PLANE, true);
  unitCircle(s, kit, { tone: "ink" });
  // the two starts are told apart on entry: the first is a large dot, the second a small one inside it, and each has its angle written beside it at its own place, tied to it
  const first = pointOn(s, kit, APART_START[0], undefined, { tone: "one", size: 9 });
  const second = pointOn(s, kit, APART_START[1], undefined, { tone: "sky", size: 3 });
  const [nm, gp] = [heightOf(s, "number"), nameGap(s)];
  [
    { z: APART_START[0], at: fromDegrees(1.4, 8), dot: first, tone: "one" as const },
    { z: APART_START[1], at: fromDegrees(1.4, 72), dot: second, tone: "sky" as const },
  ].forEach(({ z, at, dot, tone }) => {
    const [from, spot] = [kit.at(null, z), kit.at(null, at)];
    const number = readNumber(s, "deg", degreesText, spot, degrees(z), tone);
    // the tie runs from the number to its dot, a clear space short of each
    const [dx, dy] = [from[0] - spot[0], from[1] - spot[1]];
    const length = Math.hypot(dx, dy);
    const [ux, uy] = [dx / length, dy / length];
    s.tie(number, [spot[0] + ux * (nm + gp), spot[1] + uy * (nm / 2 + gp)], dot, [from[0] - ux * 2 * gp, from[1] - uy * 2 * gp], { tone });
  });
  // the two orbits differ without colour: the first is drawn heavier with larger dots
  const a = chainOn(s, kit, APART_START[0], undefined, { count: APART_STEPS, next: squareStep, tone: "one", weight: 2, size: 5, reveal: "apart" });
  const b = chainOn(s, kit, APART_START[1], undefined, { count: APART_STEPS, next: squareStep, tone: "sky", weight: 1, size: 3, reveal: "apart" });
  // the panel: the name, then the difference after each step made; a step not made yet stands at no opacity
  const side = areasWith(s, false).side;
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  const width = side.x1 - side.x0;
  s.label("gap.angle", side.x0, side.y1 - lab / 2 - (s.narrow ? 0 : gap), { align: "left" });
  const rows = Array.from({ length: APART_STEPS + 1 }, (_, k) => {
    const at: Point = s.narrow ? [side.x0 + (0.02 + (0.99 / (APART_STEPS + 1)) * k) * width, side.y1 - lab - 3 * gap - num / 2] : [side.x0, side.y1 - lab - 3 * gap - num / 2 - k * 1.8 * num];
    const name = readNumber(s, "gapdeg", degreesText, at, gapAt(k), "ink", undefined, { align: "left", off: true, solo: true });
    s.act("apart", (v) => ({ [name]: { alpha: k <= v ? 1 : 0 } }));
    return name;
  });
  return [kit.plane.axes, first, second, ...a.dots, ...b.dots, ...rows];
}

// --- step 14: the whole picture for the plain square ---

const BORDER_WEIGHT = 3;
// where the three names of the picture look for a free place: in the circle, outside it, and at its edge
const BORDER_NAMES: Record<"stay" | "escape" | "border", C> = { stay: [-0.4, 0.4], escape: [1.25, -1.2], border: [-0.95, -0.95] };

function borderStep(s: Sheet): string[] {
  const kit = planeIn(s, BORDER_PLANE, false);
  const disc = unitDisc(s, kit, { tone: STAY_TONE });
  outsideFill(s, kit, { tone: ESCAPE_TONE });
  const edge = unitCircle(s, kit, { tone: "ink", weight: BORDER_WEIGHT });
  const avoid: Mark[] = [...ringMarks(kit, 1), ...axesMarks(s, kit)];
  // the three names stay inside the plane: "stay" inside the circle, "escape" outside it, and "border" at the circle with a tie to it
  const bounds = kit.plane.box;
  s.free("stay.name", kit.at(null, BORDER_NAMES.stay), { avoid, bounds });
  s.free("escape.name", kit.at(null, BORDER_NAMES.escape), { avoid, bounds });
  const border = s.free("border.name", kit.at(null, BORDER_NAMES.border), { avoid, bounds });
  const [centre, u, gap, lab] = [kit.at(null, [0, 0]), unitOn(kit), nameGap(s), heightOf(s, "label")];
  const [bx, by] = [Number(s.pose[border].x), Number(s.pose[border].y)];
  const [dx, dy] = [centre[0] - bx, centre[1] - by];
  const length = Math.hypot(dx, dy);
  const [ux, uy] = [dx / length, dy / length];
  s.tie(border, [bx + ux * (lab + gap), by + uy * (lab / 2 + gap)], edge, [centre[0] - ux * u, centre[1] - uy * u], { tone: "ink" });
  return [kit.plane.axes, disc, edge];
}

// --- steps 15 and 16: the step with c added ---

// the size of the main formula of the step `addc`, in pixels: larger than a record, as the formula is the thing the step is about
const FORMULA_PX = 1.5 * TEXT_SIZES.main;

/** the stage shift of a note from its dot, in heights of a label */
const NOTE_SHIFT = { z: [1.5, 0.4] } as const;

function addcStep(s: Sheet): string[] {
  const kit = planeIn(s, UNIT_PLANE, true);
  const z = moverOn(s, kit, START_B.addc, { x: "addcX", y: "addcY" }, HOLD_B.disc, { tone: "one" });
  const squared: Follow = (read) => square(z.numbers(read));
  const total: Follow = (read) => add(square(z.numbers(read)), C_FATE);
  const [squared0, total0] = [square(START_B.addc), add(square(START_B.addc), C_FATE)];
  // c from the centre, and the same shift of c from the square to the result: it stays the same length and direction as the point z is moved
  armTo(s, kit, C_FATE, undefined, { tone: "sky" });
  armTo(s, kit, START_B.addc, z.numbers, { tone: "one" });
  armTo(s, kit, squared0, squared, { tone: "two" });
  const shift = arrowBetween(s, kit, squared0, total0, squared, total, { tone: "sky" });
  const square2 = pointOn(s, kit, squared0, squared, { tone: "two" });
  const result = pointOn(s, kit, total0, total, { tone: "ink" });
  tagOn(s, kit, "z", START_B.addc, z.numbers, [...NOTE_SHIFT.z], "one");
  // the number c stands by the arrow of c from the centre, in the colour of the shift
  const [tip, num, gap] = [kit.at(null, C_FATE), heightOf(s, "number"), nameGap(s)];
  const valueChars = 12;
  s.formula(() => `${inRole("sky", "c")}=-0.5+0.5${TEX_I}`, tip[0] - (valueChars * 0.5 * num) / 2 - gap, tip[1] + 1.2 * num, { chars: valueChars, px: TEXT_SIZES.number });
  // the formula is the main thing of the step, so it is set large; its parts are in the colours of the things they name: z squared of its point, c of the shift, and each is tied to its thing
  const side = areasWith(s, false).side;
  const [cx, cy, big] = [(side.x0 + side.x1) / 2, (side.y0 + side.y1) / 2, unitsOf(s.narrow, FORMULA_PX)];
  const formula = s.formula(() => `${inRole("two", "z^{2}")}+${inRole("sky", "c")}`, cx, cy, { chars: 5, px: FORMULA_PX });
  const half = 5 * 0.5 * big * 0.5;
  s.tie(formula, [cx - half + 0.7 * big, cy + 0.6 * big], square2, [Number(s.pose[square2].x) + gap, Number(s.pose[square2].y)], { tone: "two" });
  const [from, to] = [kit.at(null, squared0), kit.at(null, total0)];
  s.tie(formula, [cx + half - 0.45 * big, cy + 0.6 * big], shift, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], { tone: "sky" });
  return [kit.plane.axes, z.dot, square2, result];
}

function cycleStep(s: Sheet): string[] {
  const kit = planeIn(s, CYCLE_PLANE, true, true);
  const [zero, minus, u] = [kit.at(null, [0, 0]), kit.at(null, C_CYCLE), unitOn(kit)];
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  // the two steps are two arrows between the same points: the one there over the axis, the one back under it
  hop(s, zero, minus, 0.8 * u, { tone: "two" });
  hop(s, minus, zero, -0.8 * u, { tone: "one" });
  const start = pointOn(s, kit, [0, 0], undefined, { tone: "one" });
  const back = pointOn(s, kit, C_CYCLE, undefined, { tone: "two" });
  s.num(zero[0] + 3 * gap + num, zero[1] - 2 * gap - 2.2 * num, 0, { digits: 0, tone: "one" });
  s.num(minus[0] - 2 * gap - num, minus[1] - 2 * gap - 1.5 * num, C_CYCLE[0], { digits: 0, tone: "two" });
  // each calculation is written with the colours of the points it goes between: the number it starts from, and the one it gives
  const minusOne = "\\left(-1\\right)";
  readouts(s, areasWith(s, true).side, [
    { tex: () => `${inRole("sky", "c")}=-1`, start: [], chars: 5 },
    { tex: () => `${inRole("one", "0")}^{2}+${minusOne}=${inRole("two", "-1")}`, start: [], chars: 14 },
    { tex: () => `${inRole("two", minusOne)}^{2}+${minusOne}=${inRole("one", "0")}`, start: [], chars: 16 },
  ]);
  return [kit.plane.axes, start, back];
}

// --- step 17: the outcome of an orbit ---

const FATE_POINTS = 30;
/** whether the orbit of a start for the number c of the chapter runs away within the steps tried, as 1 or 0 */
const escapes = (z: C): number => (escapeStep(z[0], z[1], C_FATE[0], C_FATE[1], COUNT_MOST) >= 0 ? 1 : 0);

function fateStep(s: Sheet): string[] {
  const kit = planeIn(s, CLOSE_PLANE, true);
  const m = moverOn(s, kit, START_B.fate, { x: "fateX", y: "fateY" }, undefined, { tone: "one" });
  const mark = pointOn(s, kit, C_FATE, undefined, { tone: "sky", size: 5 });
  tagOn(s, kit, "c", C_FATE, undefined, [-1, 1], "sky");
  const chain = chainOn(s, kit, START_B.fate, m.numbers, { count: FATE_POINTS, next: stepWith(C_FATE), tone: "two", weight: 1, size: 3 });
  // the line of the outcome: the word is the one of the two the orbit has, taken from the picture of the start
  const words = ["fate.stay", "fate.escape"].map((id) => {
    s.book.words.add(id);
    s.words.add(id);
    return s.book.word(id);
  });
  // the line stands at the left edge of the record box, which meets the plane, and not in the middle of the box
  const side = areasWith(s, false).side;
  const outcome = readNumber(s, "fate", (v) => words[v > 0 ? 1 : 0], [side.x0, (side.y0 + side.y1) / 2], escapes(START_B.fate), "ink", undefined, { solo: true, align: "left" });
  s.link(outcome, "value", (read) => escapes(m.numbers(read)));
  return [kit.plane.axes, m.dot, mark, ...chain.dots, outcome];
}

// --- step 18: the rule of the circle of radius 2 ---

const TWO_RADIUS = 2;
const TWO_POINTS = 4;
// the start of the orbit of the step: it stays within 2 for one step and then goes far beyond it
const TWO_START: C = [1.1, 0.6];

function twoStep(s: Sheet): string[] {
  const kit = planeIn(s, TWO_PLANE, true);
  const [centre, u] = [kit.at(null, [0, 0]), unitOn(kit)];
  const ring = s.own("circle2_ink", circleOf(ROLE_TONES.ink, 1.5), { cx: centre[0], cy: centre[1], r: TWO_RADIUS * u }, {});
  const start = pointOn(s, kit, TWO_START, undefined, { tone: "one", size: 5 });
  const chain = chainOn(s, kit, TWO_START, undefined, { count: TWO_POINTS, next: stepWith(C_FATE), tone: "one", weight: 2, size: 5 });
  const points = iterate(TWO_START, C_FATE, TWO_POINTS);
  const out = points.findIndex((z) => abs(z) > TWO_RADIUS);
  const cross = pointOn(s, kit, crossing(points[out - 1], points[out], TWO_RADIUS), undefined, { tone: "two", size: 8 });
  // the distance of the points up to the first beyond the circle, each at its dot
  const avoid: Mark[] = [...ringMarks(kit, TWO_RADIUS), ...axesMarks(s, kit), ...routeMarks(kit, chain.route(null))];
  // the numbers share one name, "distance"; the one of the point beyond the circle is in the colour of the point where the orbit crosses it
  points.slice(0, out + 1).forEach((z, k) => {
    readNumber(s, "len", distanceText, numberSpot(s, distanceText(abs(z)), kit.at(null, z), avoid), abs(z), k === out ? "two" : "ink");
  });
  const bounds = kit.plane.box;
  s.free("distance.name", kit.at(null, [-3.4, 2]), { avoid, bounds });
  s.free("two.name", kit.at(null, [1.6, -1.7]), { avoid, bounds });
  return [kit.plane.axes, ring, start, cross, ...chain.dots];
}

// --- step 19: the count of steps to leave ---

// the rays the two starts that leave stand on, from the centre, in degrees; the steps they leave at are those of the text
const COUNT_STEPS = [3, 9] as const;
const COUNT_RAYS = [60, 215] as const;
const COUNT_ORBIT = [COUNT_STEPS[0], COUNT_STEPS[1], 8] as const;
const COUNT_TONES = ["one", "two", "sky"] as const;
// the share of a phone's field the row of three small planes takes in this step, and the share the record under it takes; the frame of the row on a wide stage
const COUNT_FRAMES = { chart: [4, 96, 1.5, 42], side: [4, 96, 44, 99.5] } as const;
const COUNT_WIDE_CHART: Frame = [4, 67, 4, 96];

/** the three starts of the step: two that leave, at 3 and at 9, and one that stays */
export const COUNT_STARTS: C[] = [startLeavingAt(COUNT_C, COUNT_STEPS[0], COUNT_RAYS[0]), startLeavingAt(COUNT_C, COUNT_STEPS[1], COUNT_RAYS[1]), startStaying()];

/** the steps each of the three starts takes to leave, -1 for the one that stays */
export const countsOf = (): number[] => COUNT_STARTS.map((z) => escapeStep(z[0], z[1], COUNT_C[0], COUNT_C[1], COUNT_MOST));

/** the frame of the k-th of the three small planes: the row of them takes the frame the step gives the pictures, each a third of its width */
function smallFrame(s: Sheet, k: number): Frame {
  const [x0, x1, y0, y1] = s.narrow ? COUNT_FRAMES.chart : COUNT_WIDE_CHART;
  const third = (x1 - x0) / 3;
  return [x0 + k * third, x0 + (k + 1) * third, y0, y1];
}

function countStep(s: Sheet): string[] {
  // each start has a small plane of its own, side by side, so the three orbits are not woven into one tangle; the small planes have no names of their axes
  const kits = COUNT_STARTS.map((_, k) => kitOn(s, planeBox(s, smallFrame(s, k)), SMALL_PLANES[k], { names: false }));
  const side = areasWith(s, false, COUNT_FRAMES).side;
  const heroes: string[] = [];
  COUNT_STARTS.forEach((z, k) => {
    heroes.push(pointOn(s, kits[k], z, undefined, { tone: COUNT_TONES[k], size: 5 }));
    heroes.push(...chainOn(s, kits[k], z, undefined, { count: COUNT_ORBIT[k], next: stepWith(COUNT_C), tone: COUNT_TONES[k], weight: 1, size: 3 }).dots);
    const circle = kits[k].at(null, [0, 0]);
    s.own(`circle2_muted_${k}`, circleOf(ROLE_TONES.muted, 1.5), { cx: circle[0], cy: circle[1], r: TWO_RADIUS * unitOn(kits[k]) }, {});
  });
  // the head, then a row for each start: its dot, its cell of the palette, its count; and under them the scale of the palette with the places of the counts
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  const cell = (s.narrow ? 1.1 : 1.4) * num;
  const pitch = 2.2 * num;
  const top = side.y1 - lab / 2 - (s.narrow ? 0 : gap);
  s.label("steps.name", side.x0, top, { align: "left" });
  const counts = countsOf();
  const shades = COUNT_STARTS.map((z) => shadeOfStart(z));
  const sideWidth = side.x1 - side.x0;
  // beside the plane the three starts stand one under another; under it on a phone, side by side, each its dot and cell over its count
  let floor = 0;
  counts.forEach((steps, k) => {
    const y = s.narrow ? top - lab / 2 - gap - cell / 2 : top - lab / 2 - gap - (k + 0.5) * pitch;
    const x = s.narrow ? side.x0 + (0.02 + 0.33 * k) * sideWidth + cell / 2 : side.x0 + cell / 2;
    s.dot(x, y, { tone: COUNT_TONES[k], size: 5, trail: 0 });
    s.layer({ x0: x + cell, y0: y - cell / 2, x1: x + 2 * cell, y1: y + cell / 2 }, swatchOf([shades[k]], false));
    const at: Point = s.narrow ? [x - cell / 2, y - cell / 2 - gap - num / 2] : [x + 2 * cell + gap, y];
    floor = at[1] - num / 2;
    if (steps >= 0) s.num(at[0], at[1], steps, { whole: true, tone: COUNT_TONES[k], align: "left" });
    else readNumber(s, "overmost", (v) => `>${Math.round(v)}`, at, COUNT_MOST, COUNT_TONES[k], undefined, { align: "left" });
  });
  // the scale stands on one line with its two end numbers beside it, so the record keeps low
  // (on a phone it stands on the line of the head, to its right, and the three starts stand under it)
  const [left, right] = [2.2 * num, 4.2 * num];
  const from = s.narrow ? side.x0 + widthOf(s, s.book.word("steps.name"), "label") + gap + left : side.x0 + left;
  const width = s.narrow ? side.x1 - right - from : Math.max(4 * num, Math.min(sideWidth - left - right, 14 * num));
  const bar = s.narrow ? { x0: from, y0: top - cell * 0.4, x1: from + width, y1: top + cell * 0.4 } : { x0: from, y0: floor - gap - cell * 0.8, x1: from + width, y1: floor - gap };
  s.layer(bar, swatchOf(SCALE_SHADES, true));
  counts.forEach((steps, k) => {
    if (steps < 0) return;
    const x = bar.x0 + shades[k] * width;
    s.seg(x, bar.y0 - 0.6 * gap, x, bar.y0, { tone: COUNT_TONES[k], weight: 2 });
  });
  const level = (bar.y0 + bar.y1) / 2;
  s.num(bar.x0 - gap, level, 0, { whole: true, tone: "muted", align: "right" });
  s.num(bar.x1 + gap, level, COUNT_MOST, { whole: true, tone: "muted", align: "left" });
  return [...kits.map((kit) => kit.plane.axes), ...heroes];
}

// --- step 20: the whole plane painted ---

// a band comes in this many seconds after the band above it, and takes this long and a little longer for each band further down to come in
const BAND_EVERY = 0.1;
const BAND_OVER = 0.3;
const BAND_SLOWER = 0.05;
// the painted plane takes the whole width of the picture on a phone and most of it on a wide stage; the names of its axes stand outside it, in the room `planeEdge` keeps
const PAINT_FRAMES = { wide: { chart: [4, 67, 4, 96], side: [70, 98, 30, 70] }, narrow: { chart: [4, 96, 1.5, 72], side: [4, 96, 75, 99.5] } } as const;

function paintStep(s: Sheet): string[] {
  const frames = s.narrow ? PAINT_FRAMES.narrow : PAINT_FRAMES.wide;
  const kit = kitOn(s, planeBox(s, frames.chart), PAINT_PLANE);
  const sets = [C_ZERO, C_FATE];
  // the plane is painted band by band from the top: the bands of each number c stand at no opacity, and come in one after another when the act holds that number
  const painted = sets.map((c, set) =>
    Array.from({ length: PAINT_GRID.bands }, (_, band) => {
      const name = s.layer(bandBox(kit.plane.box, band), bandLayer(c, band), { off: true });
      // the first number c is painted on entry, band after band; the bands of the second stand at no opacity until the switch is on it, and go out as the first come in
      if (set === 0) s.cue(name, "alpha", (values) => (Math.round(values.paint ?? 0) === 0 ? 1 : 0), ENTER_AFTER + band * BAND_EVERY, BAND_OVER + band * BAND_SLOWER);
      return name;
    }),
  );
  const note = frameBox(s.narrow, frames.side);
  const records = [`${inRole("sky", "c")}=0`, `${inRole("sky", "c")}=-0.5+0.5${TEX_I}`].map((tex) => s.formula(() => tex, (note.x0 + note.x1) / 2, (note.y0 + note.y1) / 2, { chars: 12 }, { off: true, solo: true }));
  s.act("paint", (v) => ({
    ...Object.fromEntries(records.map((name, set) => [name, { alpha: Math.round(v) === set ? 1 : 0 }])),
    ...Object.fromEntries(painted[1].map((name) => [name, { alpha: Math.round(v) === 1 ? 1 : 0 }])),
  }));
  return [kit.plane.axes, ...painted[0]];
}

export const SECOND: Plan[] = [
  { id: "outside", layout: "solo", acts: ["outsideX", "outsideY"], build: outsideStep },
  { id: "on", layout: "solo", acts: ["onX", "onY"], build: onStep },
  { id: "apart", layout: "pair", acts: ["apart"], build: apartStep },
  { id: "border", layout: "solo", build: borderStep },
  { id: "addc", layout: "pair", acts: ["addcX", "addcY"], build: addcStep },
  { id: "cycle", layout: "pair", build: cycleStep },
  { id: "fate", layout: "pair", acts: ["fateX", "fateY"], build: fateStep },
  { id: "two", layout: "pair", build: twoStep },
  { id: "count", layout: "pair", build: countStep },
  { id: "paint", layout: "pair", acts: ["paint"], build: paintStep },
];

export { SECOND_START };
