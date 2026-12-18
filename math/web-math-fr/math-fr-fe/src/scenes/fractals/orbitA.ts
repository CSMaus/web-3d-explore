import { ACT_RANGE, HOLD, I_PLANE, ORBIT_PLANE, START, SUM_PLANE, UNIT_PLANE } from "@/scenes/fractals/orbitActs";
import { axesMarks, routeMarks } from "@/scenes/fractals/orbitBKit";
import {
  ESCAPE_TONE,
  RING,
  STAY_TONE,
  TEX_I,
  angleArc,
  arcOf,
  armTo,
  arrowBetween,
  dashedBetween,
  degreesText,
  distanceText,
  hop,
  inRole,
  kitOn,
  loop,
  moverOn,
  orbitOn,
  pairAreas,
  pointOn,
  polarOn,
  readNumber,
  readouts,
  texDegrees,
  texNumber,
  unitCircle,
  unitDisc,
  unitOn,
  wholeBox,
} from "@/scenes/fractals/orbitKit";
import type { Follow, Kit, Row } from "@/scenes/fractals/orbitKit";
import { heightOf, nameGap } from "@/scenes/stage/measure";
import { numberLine } from "@/scenes/stage/numberLine";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Mark } from "@/scenes/stage/place";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { abs, add, degrees, fromDegrees, square, squares } from "@/systems/complex";
import type { C } from "@/systems/complex";

/**
 * steps 1 to 10 of the page on iteration on the plane (ask, line, plane, add, polar, multiply, i, square, orbit, inside): the square of a number on a line of numbers and
 * the chain of its squares, then the plane, the number as a point, the sum as a shift, the distance and the angle, the product, the number i, the square of a point, the
 * orbit and the first outcome. the parts that several chapters take (the plane with its axes, a point with its distance and angle, the orbit, the circle) are in
 * `orbitKit.ts`; the values the reader sets are in `orbitActs.ts`
 */

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
// the dots of a chain on a line stand this far above it, so a hop starts clear of the tick and its number, in stage units
const LIFT = 0.9;
// a hop rises over the middle by this share of its length, and by no more than the cap on a wide stage and on a phone
const RISE = 0.8;
const CAP = { wide: 9, narrow: 16 };
// where the line of numbers stands in the height of the field, as a share, on a wide stage and on a phone
const LINE_AT = { wide: 0.32, narrow: 0.36 };
// the room the line leaves at its right end for the hop that goes off the edge, in stage units
const EDGE = 12;

// --- steps 1 and 2: a line of numbers ---

/** a line of numbers over the field from `from` to `to`, with room for a hop off its right end */
function lineOn(s: Sheet, from: number, to: number, ticks: number[], ink: number[]) {
  const full = s.lay.full;
  const y = full.y0 + (full.y1 - full.y0) * (s.narrow ? LINE_AT.narrow : LINE_AT.wide);
  const x1 = full.x1 - (s.narrow ? 8 : EDGE + 2);
  return numberLine(s, from, to, full.x0 + 6, x1, y, ticks, { ink });
}

const riseOf = (s: Sheet, length: number): number => Math.min(RISE * length, s.narrow ? CAP.narrow : CAP.wide);

function ask(s: Sheet): string[] {
  const nl = lineOn(s, 0, 4, [0, 0.5, 1, 2, 4], [1]);
  const y = nl.y + LIFT;
  const full = s.lay.full;
  const hero: string[] = [];
  const chain = (values: number[], tone: "one" | "two" | "sky"): void => {
    values.forEach((v) => hero.push(s.dot(nl.at(v), nl.y, { tone, size: 5 })));
    values.slice(1).forEach((v, i) => hero.push(hop(s, [nl.at(values[i]), y], [nl.at(v), y], riseOf(s, Math.abs(nl.at(v) - nl.at(values[i]))), { tone })));
  };
  // the number 0.5 goes to 0.25, to 0.0625 and on to zero
  chain([0.5, 0.25, 0.0625, 0], "one");
  // the number 2 goes to 4 and off the end of the line
  chain([2, 4], "two");
  const edge = Math.min(full.x1 - 2, nl.x1 + EDGE - 2);
  hero.push(hop(s, [nl.at(4), y], [edge, y], riseOf(s, edge - nl.at(4)), { tone: "two" }));
  // the number 1 stays where it is
  hero.push(s.dot(nl.at(1), nl.y, { tone: "sky", size: 5 }));
  hero.push(loop(s, [nl.at(1), y], s.narrow ? 6 : 4, { tone: "sky" }));
  return hero;
}

function line(s: Sheet): string[] {
  const nl = lineOn(s, -2, 2, [-2, -1, 0, 1, 2], [-1, 1]);
  const [lo, hi] = [ACT_RANGE.line.min, ACT_RANGE.line.max];
  // the stretch of the starts that stay is one role, the starts that run away another, and each stretch is named
  s.seg(nl.at(-1), nl.y, nl.at(1), nl.y, { tone: STAY_TONE, weight: 5 });
  s.seg(nl.at(lo), nl.y, nl.at(-1), nl.y, { tone: ESCAPE_TONE, weight: 5 });
  s.seg(nl.at(1), nl.y, nl.at(hi), nl.y, { tone: ESCAPE_TONE, weight: 5 });
  s.dot(nl.at(-1), nl.y, { tone: "ink", size: 5 });
  s.dot(nl.at(1), nl.y, { tone: "ink", size: 5 });
  const high = nl.y + (s.narrow ? 18 : 9);
  s.label("stay.name", (nl.at(-1) + nl.at(1)) / 2, high, { align: "center" });
  s.label("escape.name", (nl.at(lo) + nl.at(-1)) / 2, high - (s.narrow ? 7 : 0), { align: "center" });
  s.label("escape.name", (nl.at(1) + nl.at(hi)) / 2, high - (s.narrow ? 7 : 0), { align: "center" });
  // the start, dragged along the line, and the chain of its squares: x, x^2, x^4, ...
  const [x0, y0] = [nl.at(START.line), nl.y];
  const ring = s.own("grab", RING, { x: x0, y: y0 }, { solo: true });
  const start = s.dot(x0, y0, { tone: "sky", solo: true, trail: 0, size: 5 });
  s.act("line", (v) => ({ [start]: { x: nl.at(clamp(v, lo, hi)) }, [ring]: { x: nl.at(clamp(v, lo, hi)) } }));
  const numberAt = (read: Read<Items>, k: number): number => {
    const [a, b] = [read.value(nl.axis, "x0"), read.value(nl.axis, "x1")];
    const v = lo + ((read.value(start, "x") - a) / (b - a)) * (hi - lo);
    return clamp(v ** 2 ** k, lo, hi);
  };
  const place = (read: Read<Items>, k: number): number => {
    const [a, b] = [read.value(nl.axis, "x0"), read.value(nl.axis, "x1")];
    return a + ((numberAt(read, k) - lo) / (hi - lo)) * (b - a);
  };
  const steps = [1, 2, 3, 4, 5];
  const dots = steps.map((k) => {
    const dot = s.dot(nl.at(clamp(START.line ** 2 ** k, lo, hi)), y0, { tone: "sky", solo: true, trail: 0, size: 4 });
    s.link(dot, "x", (read) => place(read, k));
    return dot;
  });
  const cap = s.narrow ? CAP.narrow : CAP.wide;
  const hops = [0, 1, 2, 3, 4].map((k) => {
    const [a, b] = [nl.at(clamp(START.line ** 2 ** k, lo, hi)), nl.at(clamp(START.line ** 2 ** (k + 1), lo, hi))];
    const name = hop(s, [a, y0 + LIFT], [b, y0 + LIFT], Math.min(RISE * Math.abs(b - a), cap), { tone: "sky", solo: true });
    s.link(name, "x0", (read) => place(read, k));
    s.link(name, "x1", (read) => place(read, k + 1));
    s.link(name, "rise", (read) => Math.min(RISE * Math.abs(place(read, k + 1) - place(read, k)), cap));
    return name;
  });
  return [start, ...dots, ...hops];
}

// --- steps 3 and 4: the plane, a number as a point, the sum as a shift ---

/** the plane of a step in the box a layout gives: with a readout beside it (under it on a phone) it is `chart`, with none the whole field */
const planeIn = (s: Sheet, plane: PlaneSpec, beside: boolean, three = false): Kit => kitOn(s, beside ? pairAreas(s, three ? 3 : 2).chart : wholeBox(s), plane);

function planeStep(s: Sheet): string[] {
  const kit = planeIn(s, SUM_PLANE, true);
  const z: C = [3, 2];
  const [across, up] = [kit.at(null, [3, 0]), kit.at(null, [0, 2])];
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  // the part "right" is the dashed line to the vertical axis, the part "up" the dashed line to the horizontal one; each has its number and its colour, which the record shares
  const to = kit.at(null, z);
  const right = dashedBetween(s, kit, [0, 2], z, undefined, undefined, { tone: "two" });
  const upLine = dashedBetween(s, kit, [3, 0], z, undefined, undefined, { tone: "sky" });
  const dot = pointOn(s, kit, z, undefined, { tone: "one" });
  const rightNumber = s.num((up[0] + to[0]) / 2, to[1] + gap + num / 2, 3, { whole: true, tone: "two" });
  const upNumber = s.num(to[0] + gap + num, (across[1] + to[1]) / 2, 2, { whole: true, tone: "sky" });
  const side = pairAreas(s).side;
  const centre = (side.x0 + side.x1) / 2;
  const high = heightOf(s, "main");
  const mid = (side.y0 + side.y1) / 2;
  s.label("complex.name", centre, mid + 0.6 * high + heightOf(s, "label") / 2 + 2 * gap, { align: "center" });
  const record = s.formula(() => `${inRole("two", "3")}+${inRole("sky", `2${TEX_I}`)}`, centre, mid, { chars: 5 });
  // each part of the record is tied to the number it stands for in the picture: the part "right" to the 3 over its dashed line, the part "up" to the 2 beside its dashed line
  const half = 2.5 * high * 0.5;
  s.tie(record, [centre - half + 0.4 * high, mid + 0.6 * high], rightNumber, [(up[0] + to[0]) / 2, to[1] + gap + num], { tone: "two" });
  s.tie(record, [centre + half - 0.5 * high, mid + 0.6 * high], upNumber, [to[0] + gap + num, (across[1] + to[1]) / 2 + num / 2 + gap], { tone: "sky" });
  return [kit.plane.axes, dot, right, upLine, record];
}

/** a readout whose heads stand over their formulas on a phone too, so a head never lies under the formula of its row */
const readoutsOver = (s: Sheet, box: Box, rows: Row[]): string[] => readouts(s, box, rows, { stacked: true });

const tenth = (v: number): number => Number(v.toFixed(1));
const bracket = (v: number): string => (v < 0 ? `(${texNumber(v, 1)})` : texNumber(v, 1));

function addStep(s: Sheet): string[] {
  const kit = planeIn(s, SUM_PLANE, true);
  const a = moverOn(s, kit, START.addA, { x: "addAx", y: "addAy" }, undefined, { tone: "one" });
  const b = moverOn(s, kit, START.addB, { x: "addBx", y: "addBy" }, undefined, { tone: "sky" });
  const sum: Follow = (read) => add(a.numbers(read), b.numbers(read));
  const sum0 = add(START.addA, START.addB);
  armTo(s, kit, START.addA, a.numbers, { tone: "one" });
  armTo(s, kit, START.addB, b.numbers, { tone: "sky" });
  // the second arrow is carried to the end of the first: the shift
  arrowBetween(s, kit, START.addA, sum0, a.numbers, sum, { tone: "sky", at: ENTER_AFTER + 0.8 });
  const total = pointOn(s, kit, sum0, sum, { tone: "two" });
  const sums = (index: number) => (v: number[]): string => {
    const [p, q] = [tenth(v[0]), tenth(v[1])];
    const [pa, qb, pq] = [index === 1 ? `${bracket(p)}${TEX_I}` : bracket(p), index === 1 ? `${bracket(q)}${TEX_I}` : bracket(q), index === 1 ? `${bracket(tenth(p + q))}${TEX_I}` : bracket(tenth(p + q))];
    return `${inRole("one", pa)}+${inRole("sky", qb)}=${inRole("two", pq)}`;
  };
  const both = (index: number) => (read: Read<Items>): number[] => [a.numbers(read)[index], b.numbers(read)[index]];
  readouts(
    s,
    pairAreas(s).side,
    [
      { head: "axis.right", tex: sums(0), start: [START.addA[0], START.addB[0]], follow: both(0), chars: 12 },
      { head: "axis.up", tex: sums(1), start: [START.addA[1], START.addB[1]], follow: both(1), chars: 12 },
    ],
    { stacked: true },
  );
  return [kit.plane.axes, a.dot, b.dot, total];
}

// --- steps 5 to 8: distance and angle, the product, the number i, the square ---

function polarStep(s: Sheet): string[] {
  const kit = planeIn(s, UNIT_PLANE, true);
  const m = moverOn(s, kit, START.polar, { x: "polarX", y: "polarY" }, undefined, { tone: "one" });
  polarOn(s, kit, START.polar, m.numbers, { tone: "one", arcTone: "sky", numbers: false });
  // the two words stand over their numbers in the readout, each number in the colour of the segment or the arc it measures
  readouts(
    s,
    pairAreas(s).side,
    [
      { head: "distance.name", tex: (v) => inRole("one", texNumber(v[0], 2)), start: [abs(START.polar)], follow: (read) => [abs(m.numbers(read))], chars: 4 },
      { head: "angle.name", tex: (v) => inRole("sky", texDegrees(v[0])), start: [degrees(START.polar)], follow: (read) => [degrees(m.numbers(read))], chars: 4 },
    ],
    { stacked: true },
  );
  return [kit.plane.axes, m.dot];
}

// the numbers of a product as the picture writes them: the distances to a tenth, the angles to a degree, and the product of those, so the calculation is exact on the picture
const rounded = (z: C): { r: number; a: number } => ({ r: tenth(abs(z)), a: Math.round(degrees(z)) % 360 });
const productOf = (a: C, b: C): C => {
  const [p, q] = [rounded(a), rounded(b)];
  return fromDegrees(Number((p.r * q.r).toFixed(2)), p.a + q.a);
};

function multiplyStep(s: Sheet): string[] {
  const kit = planeIn(s, UNIT_PLANE, true);
  const a = moverOn(s, kit, START.mulA, { x: "mulAx", y: "mulAy" }, undefined, { tone: "one" });
  const b = moverOn(s, kit, START.mulB, { x: "mulBx", y: "mulBy" }, undefined, { tone: "sky" });
  const product: Follow = (read) => productOf(a.numbers(read), b.numbers(read));
  const product0 = productOf(START.mulA, START.mulB);
  armTo(s, kit, START.mulA, a.numbers, { tone: "one" });
  armTo(s, kit, START.mulB, b.numbers, { tone: "sky" });
  armTo(s, kit, product0, product, { tone: "two" });
  const result = pointOn(s, kit, product0, product, { tone: "two" });
  const both = (read: Read<Items>): number[] => [abs(a.numbers(read)), abs(b.numbers(read))];
  const angles = (read: Read<Items>): number[] => [degrees(a.numbers(read)), degrees(b.numbers(read))];
  readoutsOver(s, pairAreas(s).side, [
    {
      head: "distance.name",
      tex: (v) => `${inRole("one", texNumber(tenth(v[0]), 1))}\\times ${inRole("sky", texNumber(tenth(v[1]), 1))}=${inRole("two", texNumber(tenth(v[0]) * tenth(v[1]), 2))}`,
      start: [abs(START.mulA), abs(START.mulB)],
      follow: both,
      chars: 11,
    },
    {
      head: "angle.name",
      tex: (v) => `${inRole("one", texDegrees(v[0]))}+${inRole("sky", texDegrees(v[1]))}=${inRole("two", texDegrees((Math.round(v[0]) + Math.round(v[1])) % 360))}`,
      start: [degrees(START.mulA), degrees(START.mulB)],
      follow: angles,
      chars: 11,
    },
  ]);
  return [kit.plane.axes, a.dot, b.dot, result];
}

const ROTATE_AT = ENTER_AFTER + 0.4;
const ROTATE_OVER = 1.4;
const ARRIVE_AT = ROTATE_AT + ROTATE_OVER;

function iStep(s: Sheet): string[] {
  const kit = planeIn(s, I_PLANE, true, true);
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const origin = kit.at(null, [0, 0]);
  const u = unitOn(kit);
  unitCircle(s, kit, { tone: "muted", side: 1 });
  armTo(s, kit, [0, 1], undefined, { tone: "one" });
  const dot = pointOn(s, kit, [0, 1], undefined, { tone: "one" });
  const at = kit.at(null, [0, 1]);
  // the letter i stands at its point, in the colour of the point, a dot and a clear space to its left
  s.lit(at[0] - gap - num, at[1] + gap, "i", { tone: "one", align: "center", role: "number" });
  // the turn from i to -1 is drawn by its own: the arc runs from 90 to 180 degrees with its head at the end
  const turn = s.own("turn", arcOf(ROLE_TONES.sky, 2, true), { cx: origin[0], cy: origin[1], r: 0.55 * u, a0: Math.PI / 2, a1: Math.PI / 2 }, { off: true });
  s.cue(turn, "alpha", 1, ROTATE_AT, 0.1);
  s.cue(turn, "a1", Math.PI, ROTATE_AT, ROTATE_OVER);
  armTo(s, kit, [-1, 0], undefined, { tone: "two", at: ARRIVE_AT });
  const left = pointOn(s, kit, [-1, 0], undefined, { tone: "two", at: ARRIVE_AT });
  const back = kit.at(null, [-1, 0]);
  s.num(back[0] - gap - num, back[1] + gap + num / 2, -1, { digits: 0, tone: "two", at: ARRIVE_AT });
  readoutsOver(s, pairAreas(s, 3).side, [
    { tex: () => `${inRole("one", TEX_I)}\\times ${inRole("one", TEX_I)}=${inRole("two", "-1")}`, start: [], chars: 8 },
    { head: "distance.name", tex: () => `1\\times 1=1`, start: [], chars: 7 },
    { head: "angle.name", tex: () => `${texDegrees(90)}+${texDegrees(90)}=${texDegrees(180)}`, start: [], chars: 14 },
  ]);
  return [kit.plane.axes, dot, left, turn];
}

function squareStep(s: Sheet): string[] {
  const kit = planeIn(s, UNIT_PLANE, true);
  unitCircle(s, kit, { tone: "muted", side: 1 });
  const m = moverOn(s, kit, START.square, { x: "squareX", y: "squareY" }, undefined, { tone: "one" });
  const squared: Follow = (read) => square(m.numbers(read));
  const squared0 = square(START.square);
  armTo(s, kit, START.square, m.numbers, { tone: "one" });
  armTo(s, kit, squared0, squared, { tone: "two" });
  // the angle of the point and the doubled angle of its square, each an arc at its own radius
  angleArc(s, kit, START.square, m.numbers, { tone: "sky", radius: 0.3 });
  angleArc(s, kit, squared0, squared, { tone: "two", radius: 0.5 });
  const result = pointOn(s, kit, squared0, squared, { tone: "two" });
  const dist = (read: Read<Items>): number[] => [abs(m.numbers(read))];
  const turn = (read: Read<Items>): number[] => [degrees(m.numbers(read))];
  readoutsOver(s, pairAreas(s).side, [
    {
      head: "square.distance",
      tex: (v) => `${inRole("one", texNumber(v[0], 2))}^{2}=${inRole("two", texNumber(Number((Number(v[0].toFixed(2)) ** 2).toFixed(2)), 2))}`,
      start: [abs(START.square)],
      follow: dist,
      chars: 9,
    },
    {
      head: "square.angle",
      tex: (v) => `2\\times ${inRole("one", texDegrees(v[0]))}=${inRole("two", texDegrees((2 * Math.round(v[0])) % 360))}`,
      start: [degrees(START.square)],
      follow: turn,
      chars: 10,
    },
  ]);
  return [kit.plane.axes, m.dot, result];
}

// --- steps 9 and 10: the orbit and the first outcome ---

const ORBIT_POINTS = 3;
const INSIDE_POINTS = 12;

function orbitStep(s: Sheet): string[] {
  const kit = planeIn(s, ORBIT_PLANE, true, true);
  const start = START.square;
  const orbit = orbitOn(s, kit, start, undefined, { count: ORBIT_POINTS, numbers: ORBIT_POINTS, tone: "two" });
  const first = pointOn(s, kit, start, undefined, { tone: "one" });
  const points = squares(start, ORBIT_POINTS + 1);
  // the name stands beside the chain, at the free place nearest its middle: clear of the axes, the arrows and the numbers of the points
  const stage = points.map((z) => kit.at(null, z));
  const avoid: Mark[] = [...axesMarks(s, kit), ...routeMarks(kit, { dots: points, arrows: points.slice(1).map((z, k): [C, C] => [points[k], z]) }), ...stage.map((p): Mark => ({ pts: [p], r: 2 * heightOf(s, "number") }))];
  s.free("orbit.name", kit.at(null, [(points[1][0] + points[2][0]) / 2, (points[1][1] + points[2][1]) / 2]), { avoid });
  // the table of the points: the number of the step, the distance and the angle of each point of the orbit, the numbers set against the right end of their columns
  const side = pairAreas(s, 3).side;
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  const width = side.x1 - side.x0;
  const top = side.y1 - lab / 2 - (s.narrow ? 0 : gap);
  // the rows stand this many heights of a number apart: the check of layout holds a clear space round every number
  const spacing = (s.narrow ? 1.3 : 2.2) * num;
  if (s.narrow) {
    // on a phone the table lies on its side, a column for each point, which keeps it low: the row of the steps, then each name over the row of its numbers at its right end
    const rows = [0, 1, 2, 3, 4].map((j) => top - num / 2 - j * spacing);
    const right = side.x0 + 0.99 * width;
    s.label("distance.name", right, rows[1], { align: "right" });
    s.label("angle.name", right, rows[3], { align: "right" });
    points.forEach((z, k) => {
      const x = side.x0 + (0.27 + 0.24 * k) * width;
      const tone = k === 0 ? "one" : "two";
      readNumber(s, "step", (v) => String(Math.round(v)), [x, rows[0]], k, "ink", undefined, { align: "right" });
      readNumber(s, "dist", distanceText, [x, rows[2]], abs(z), tone, undefined, { align: "right" });
      readNumber(s, "deg", degreesText, [x, rows[4]], degrees(z), tone, undefined, { align: "right" });
    });
  } else {
    const columns = { index: side.x0 + 0.1 * width, distance: side.x0 + 0.55 * width, angle: side.x0 + 0.93 * width };
    s.label("distance.name", columns.distance, top, { align: "right" });
    s.label("angle.name", columns.angle, top, { align: "right" });
    points.forEach((z, k) => {
      const y = top - lab / 2 - gap - (k + 0.5) * spacing;
      const tone = k === 0 ? "one" : "two";
      readNumber(s, "step", (v) => String(Math.round(v)), [columns.index, y], k, "ink", undefined, { align: "right" });
      readNumber(s, "dist", distanceText, [columns.distance, y], abs(z), tone, undefined, { align: "right" });
      readNumber(s, "deg", degreesText, [columns.angle, y], degrees(z), tone, undefined, { align: "right" });
    });
  }
  return [kit.plane.axes, first, ...orbit.dots];
}

function insideStep(s: Sheet): string[] {
  const kit = planeIn(s, UNIT_PLANE, false);
  unitDisc(s, kit, { tone: STAY_TONE });
  unitCircle(s, kit, { tone: "ink" });
  const m = moverOn(s, kit, START.inside, { x: "insideX", y: "insideY" }, HOLD.inside, { tone: "one" });
  const orbit = orbitOn(s, kit, START.inside, m.numbers, { count: INSIDE_POINTS, tone: "two" });
  // the name of the disc stands under its circle: inside, on a phone, it would not fit between the axes
  const named = kit.at(null, [1.7, -1.45]);
  s.label("stay.name", named[0], named[1], { align: "center" });
  return [kit.plane.axes, m.dot, ...orbit.dots];
}

export const FIRST: Plan[] = [
  { id: "ask", layout: "solo", build: ask },
  { id: "line", layout: "solo", acts: ["line"], build: line },
  { id: "plane", layout: "pair", build: planeStep },
  { id: "add", layout: "pair", acts: ["addAx", "addAy", "addBx", "addBy"], build: addStep },
  { id: "polar", layout: "pair", acts: ["polarX", "polarY"], build: polarStep },
  { id: "multiply", layout: "pair", acts: ["mulAx", "mulAy", "mulBx", "mulBy"], build: multiplyStep },
  { id: "i", layout: "pair", build: iStep },
  { id: "square", layout: "pair", acts: ["squareX", "squareY"], build: squareStep },
  { id: "orbit", layout: "pair", build: orbitStep },
  { id: "inside", layout: "solo", acts: ["insideX", "insideY"], build: insideStep },
];
