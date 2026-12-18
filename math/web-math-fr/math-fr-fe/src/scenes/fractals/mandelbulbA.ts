import { ACT_RANGE } from "@/scenes/fractals/mandelbulbActs";
import { AXES_3D, BALLS, MANDELBROT_LAYER, MANDELBROT_PLANE, SLICE_LAYER, bodyAt } from "@/scenes/fractals/mandelbulbParts";
import { layerOver } from "@/scenes/fractals/mandelbrotKit";
import { POLE_BALL } from "@/scenes/fractals/mandelbulbPole";
import { POINT_R, RING, arcOf, globeValues, pointOf, shapeOf } from "@/scenes/fractals/mandelbulbSpace";
import type { GlobeProps } from "@/scenes/fractals/mandelbulbSpace";
import { START, UNIT_PLANE } from "@/scenes/fractals/orbitActs";
import { areasOf, armTo, inRole, kitOn, pointOn, readouts, texDegrees, texNumber } from "@/scenes/fractals/orbitKit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { fitFigure, heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { propsOf } from "@/scenes/stage/parts";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Mark } from "@/scenes/stage/place";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour, texOf } from "@/scenes/stage/tex";
import type { Items, Read } from "@/scenes/stage/types";
import { planeSquare, poleOf, toRadians } from "@/systems/bulbRecipe";
import type { V3 } from "@/systems/bulbRecipe";
import { abs, degrees, fromDegrees } from "@/systems/complex";
import type { C } from "@/systems/complex";

/**
 * steps 1 to 10 of the page on the three-dimensional set (ask, needs, plane, triples, four, slice, recipe, angles, double, try): the question of the chapter, what a step
 * of the Mandelbrot set needs, the square of a point of the plane, the triples of numbers that have no product and the quadruples that have, the solid they give, the recipe
 * that takes from the square only what it does to a point, the point of space by its distance and two angles, the recipe on it, and the solid it gives at the power 2.
 * the solids are layers under the items (the first is the shader of the experiment, drawn once), the ball and the axes are items of the stage
 */

type Where = { wide: Frame; narrow: Frame };
const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);
const pick = <T>(s: Sheet, wide: T, narrow: T): T => (s.narrow ? narrow : wide);

/** the names the page needs to find the items of a step by (the ball it drags the point over, and the ring round the point), set when the step is built */
export const NAMES: Record<string, string> = {};

/** the view of the axes and of the ball at the start */
const VIEW = { yaw: -35, pitch: 20 };

// --- step 1, ask: the flat set, and the empty axes of space ---

const FLAT_AREA: Where = { wide: [3, 47, 8, 92], narrow: [4, 96, 2, 47] };
const SPACE_AREA: Where = { wide: [53, 93, 8, 92], narrow: [4, 96, 52, 98] };
// where the question mark stands in the box of the axes, as shares of its width and height
const QUESTION_AT = { x: 0.86, y: 0.88 };

const TIPS: [string, V3][] = [["x", [1.3, 0, 0]], ["y", [0, 1.3, 0]], ["z", [0, 0, 1.3]]];

/** the plane of a step with its axes and the names x and y of them, in its area */
function flatPlane(s: Sheet, area: Where, spec: PlaneSpec): Plane {
  const plane = s.plane(fitFigure(boxOf(s, area), 1), spec);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const [right, top] = [plane.toStage([spec.xMax, 0]), plane.toStage([0, spec.yMax])];
  s.lit(right[0] - gap, right[1] + lab, "x", { align: "right" });
  s.lit(top[0] + gap + lab / 2, top[1] - lab, "y", { align: "center" });
  return plane;
}

function ask(s: Sheet): string[] {
  const plane = flatPlane(s, FLAT_AREA, MANDELBROT_PLANE);
  const layer = layerOver(s, plane.box, MANDELBROT_LAYER);
  const box = fitFigure(boxOf(s, SPACE_AREA), 1);
  const axes = s.own("axes3", AXES_3D, { ...propsOf(box), ...VIEW });
  const shape = shapeOf({ ...box, ...VIEW });
  for (const [name, tip] of TIPS) {
    const [x, y] = shape.at(tip);
    s.lit(x, y, name, { align: "center" });
  }
  s.lit(box.x0 + QUESTION_AT.x * (box.x1 - box.x0), box.y0 + QUESTION_AT.y * (box.y1 - box.y0), "?", { role: "main", tone: "two", align: "center" });
  return [layer, axes];
}

// --- step 2, needs: the two parts of the step, and what each has in the plane and in space ---

// the two columns of a wide stage, the two blocks of a phone, and the heights of a formula, its name and its two badges
const COLUMNS = [28, 72];
const WIDE_ROWS = { formula: 36, name: 29, first: 20, second: 13 };
const NARROW_BLOCKS = [{ formula: 90, name: 79, first: 67, second: 56 }, { formula: 44, name: 33, first: 21, second: 10 }];

/** a badge: the word of the place and its sign (a tick, or a question mark), the pair centred at `cx` */
function badge(s: Sheet, id: string, mark: "✓" | "?", cx: number, y: number): string[] {
  const [w, gap, sign] = [widthOf(s, s.book.word(id), "label") * 1.15, 3 * nameGap(s), heightOf(s, "label")];
  const left = cx - (sign + gap + w) / 2;
  return [s.lit(left + sign / 2, y, mark, { tone: mark === "✓" ? "ink" : "two", align: "center" }), s.label(id, left + sign + gap + w / 2, y, { tone: "ink", align: "center" })];
}

function needs(s: Sheet): string[] {
  const parts = [
    { tex: "z^{2}", chars: 3, name: "square.name", space: "?" as const },
    { tex: "+\\,c", chars: 3, name: "add.name", space: "✓" as const },
  ];
  const named = parts.map((part, k) => {
    const at = pick(s, { x: COLUMNS[k], ...WIDE_ROWS }, { x: 50, ...NARROW_BLOCKS[k] });
    const formula = s.formula(() => part.tex, at.x, at.formula, { chars: part.chars });
    const name = s.caption(part.name, at.x, at.name, 1, { tone: "ink" });
    return [formula, name, ...badge(s, "on.plane", "✓", at.x, at.first), ...badge(s, "in.space", part.space, at.x, at.second)];
  });
  return named.flat();
}

// --- step 3, plane, and step 7, recipe: points of the plane ---

const PLANE: PlaneSpec = { xMin: -0.5, xMax: 1.5, yMin: -0.5, yMax: 1.5 };
const PLANE_AREA: Where = { wide: [3, 56, 6, 94], narrow: [4, 96, 1.5, 62] };
const PANEL_AREA: Where = { wide: [60, 98, 8, 92], narrow: [4, 96, 64, 99] };
const PLANE_WEIGHT = 2;
const ARC_WEIGHT = 2;
const Z_POINT: Point = [1.1 * Math.cos(toRadians(40)), 1.1 * Math.sin(toRadians(40))];
const ARC_ONE = arcOf(ROLE_TONES.sky, ARC_WEIGHT);
const ARC_TWO = arcOf(ROLE_TONES.two, ARC_WEIGHT);
const ARC_THREE = arcOf(ROLE_TONES.one, ARC_WEIGHT);
const num = (v: number): string => String(Number(v.toFixed(2)));

/** a segment from the origin of the plane to a point, with a dot at its end, in a role colour; the end of the segment in stage units */
function spoke(s: Sheet, plane: Plane, to: Point, tone: "one" | "two" | "sky"): Point {
  const [o, end] = [plane.toStage([0, 0]), plane.toStage(to)];
  s.seg(o[0], o[1], end[0], end[1], { tone, weight: PLANE_WEIGHT });
  s.dot(end[0], end[1], { tone });
  return end;
}

/** an arc about the origin of the plane from the angle `from` to the angle `to` (degrees), `r` plane units out, in a role colour; the points that stand for it, for a label to keep clear of */
function arcOn(s: Sheet, plane: Plane, from: number, to: number, r: number, tone: "one" | "two" | "sky"): Point[] {
  const [o, scale] = [plane.toStage([0, 0]), (plane.box.x1 - plane.box.x0) / (PLANE.xMax - PLANE.xMin)];
  const [a0, a1] = [toRadians(from), toRadians(to)];
  s.own(`arc_${tone}`, tone === "sky" ? ARC_ONE : tone === "two" ? ARC_TWO : ARC_THREE, { cx: o[0], cy: o[1], r: r * scale, a0, a1 });
  return Array.from({ length: 17 }, (_, i): Point => [o[0] + r * scale * Math.cos(a0 + ((a1 - a0) * i) / 16), o[1] + r * scale * Math.sin(a0 + ((a1 - a0) * i) / 16)]);
}

/** a notation (a letter, a short name) in a role colour at the free place nearest a point, in the area of the plane, clear of what the step has put down and of `avoid` */
function named(s: Sheet, text: string, near: Point, tone: "one" | "two" | "sky", avoid: Mark[]): string {
  const [x, y] = s.room(text, near, { bounds: boxOf(s, PLANE_AREA), avoid });
  // what is named stays clear of what is named after it
  avoid.push({ pts: [[x, y]], r: widthOf(s, text, "label") / 2 + 2 * nameGap(s) });
  return s.lit(x, y, text, { tone, align: "center" });
}

/** the two axes of a plane as marks thick enough to keep the numbers and the names of the axes clear, for a notation that stands near a point */
function axesMarks(s: Sheet, plane: Plane, spec: PlaneSpec): Mark[] {
  const thick = heightOf(s, "label") + nameGap(s);
  const at = (x: number, y: number): Point => plane.toStage([x, y]);
  return [{ pts: [at(spec.xMin, 0), at(spec.xMax, 0)], r: thick }, { pts: [at(0, spec.yMin), at(0, spec.yMax)], r: thick }];
}

/** a key of a picture: a short line in a role colour and the word of what it is, one under another from the top of an area */
function key(s: Sheet, entries: { id: string; tone: "one" | "two" | "sky" }[], area: Where): string[] {
  const box = boxOf(s, area);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const pitch = lab * (s.narrow ? 2.4 : 3.2);
  return entries.flatMap((entry, k) => {
    const y = box.y1 - lab - k * pitch;
    return [s.seg(box.x0, y, box.x0 + 3 * lab, y, { tone: entry.tone, weight: 2 }), s.label(entry.id, box.x0 + 3 * lab + gap, y, { tone: entry.tone, align: "left" })];
  });
}

const tenth = (v: number): number => Number(v.toFixed(1));

/**
 * the product of the points of the step `multiply` of the chapter on iteration (`orbitA.ts`), as that step writes it: the distances to a tenth and the angles to a degree, and the
 * product of those, so the calculation on the picture is exact
 */
export function productOf(a: C, b: C): { point: C; r: number; angle: number } {
  const [p, q] = [{ r: tenth(abs(a)), a: Math.round(degrees(a)) }, { r: tenth(abs(b)), a: Math.round(degrees(b)) }];
  const r = Number((p.r * q.r).toFixed(2));
  return { point: fromDegrees(r, p.a + q.a), r, angle: (p.a + q.a) % 360 };
}

/** the step `multiply` of chapter 7 again: the plane with its two axes, the two points and their product as arrows from the origin, and the readout of the distances and the angles */
function plane(s: Sheet): string[] {
  const kit = kitOn(s, areasOf(s).chart, UNIT_PLANE);
  const [a, b] = [START.mulA, START.mulB];
  const product = productOf(a, b);
  armTo(s, kit, a, undefined, { tone: "one" });
  armTo(s, kit, b, undefined, { tone: "sky" });
  armTo(s, kit, product.point, undefined, { tone: "two" });
  const dots = [pointOn(s, kit, a, undefined, { tone: "one" }), pointOn(s, kit, b, undefined, { tone: "sky" }), pointOn(s, kit, product.point, undefined, { tone: "two" })];
  // each number is in the colour of the point it is of: the distances multiplied, the angles added
  readouts(s, areasOf(s).side, [
    {
      head: "distance.name",
      tex: () => `${inRole("one", texNumber(tenth(abs(a)), 1))}\\times ${inRole("sky", texNumber(tenth(abs(b)), 1))}=${inRole("two", texNumber(product.r, 2))}`,
      start: [],
      chars: 11,
    },
    {
      head: "angle.name",
      tex: () => `${inRole("one", texDegrees(degrees(a)))}+${inRole("sky", texDegrees(degrees(b)))}=${inRole("two", texDegrees(product.angle))}`,
      start: [],
      chars: 11,
    },
  ]);
  return [kit.plane.axes, ...dots];
}

// --- step 4 and 5, triples and four ---

const TRIPLE = [
  { tex: () => "(x_{1},y_{1},z_{1})", chars: 14 },
  { tex: () => "\\times", chars: 2 },
  { tex: () => "(x_{2},y_{2},z_{2})", chars: 14 },
  { tex: () => "=", chars: 2 },
  { tex: () => "\\xcancel{(u,v,w)}", chars: 9 },
];
const FOUR = [
  { tex: () => "(a_{1},b_{1},c_{1},d_{1})", chars: 17 },
  { tex: () => "\\times", chars: 2 },
  { tex: () => "(a_{2},b_{2},c_{2},d_{2})", chars: 17 },
  { tex: () => "=", chars: 2 },
  { tex: () => "(p,q,r,s)", chars: 9 },
];

function triples(s: Sheet): string[] {
  const at = pick(s, { x: 50, y: 28, note: 12 }, { x: 50, y: 62, note: 28 });
  const formula = s.wrapped(TRIPLE, at.x, at.y);
  const note = s.label("hamilton.note", at.x, at.note, { tone: "ink", align: "center" });
  return [formula, note];
}

function four(s: Sheet): string[] {
  const [top, low] = [pick(s, { y: 36 }, { y: 82 }), pick(s, { y: 21, note: 9 }, { y: 45, note: 17 })];
  // the triple of the step before stands over the quadruple for the comparison
  s.wrapped(TRIPLE, 50, top.y, {}, { side: 1 });
  const formula = s.wrapped(FOUR, 50, low.y);
  const note = s.label("quaternion.note", 50, low.note, { tone: "ink", align: "center" });
  return [formula, note];
}

// --- step 6, slice ---

const BODY_AREA: Where = { wide: [20, 80, 4, 96], narrow: [4, 96, 3, 93] };

function slice(s: Sheet): string[] {
  return [layerOver(s, fitFigure(boxOf(s, BODY_AREA), 1), SLICE_LAYER)];
}

// --- step 7, recipe ---

function recipe(s: Sheet): string[] {
  const flat = flatPlane(s, PLANE_AREA, PLANE);
  const z = Z_POINT;
  const square = planeSquare(z);
  const [ez, es] = [spoke(s, flat, z, "one"), spoke(s, flat, square, "one")];
  const small = arcOn(s, flat, 0, 40, 0.3, "sky");
  const big = arcOn(s, flat, 0, 80, 0.45, "sky");
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const keep: Mark[] = [...axesMarks(s, flat, PLANE), { pts: small, r: gap }, { pts: big, r: gap }];
  named(s, "z", [ez[0] + gap + lab, ez[1] - gap], "one", keep);
  named(s, "z²", [es[0] + gap + 2 * lab, es[1]], "one", keep);
  // the two names stand beside the picture, each in the colour of what it names: the distance in the colour of the segments, the angle in the colour of the arcs
  key(s, [{ id: "square.distance", tone: "one" }, { id: "square.angle", tone: "sky" }], PANEL_AREA);
  return [flat.axes];
}

// --- steps 8 and 9, angles and double: the point on the ball ---

const BALL_AREA: Where = { wide: [3, 54, 4, 96], narrow: [4, 96, 1.5, 56] };
const KEY_AREA: Where = { wide: [60, 98, 28, 72], narrow: [12, 96, 60, 99] };

type Ball = { box: Box; globe: string; values: (read: Read<Items>) => Record<GlobeProps, number> };

/** the ball with its point, the acts that set the point and turn the ball, and the ring that shows where a finger may take the point; `kind` names the look of the ball */
function ball(s: Sheet, kind: "angles" | "image", acts: { lon: string; lat: string; yaw: string; pitch: string }, n: number, area: Where = BALL_AREA): Ball {
  const box = fitFigure(boxOf(s, area), 1);
  const globe = s.own("globe", kind === "angles" ? POLE_BALL : BALLS.image, { ...propsOf(box), yaw: ACT_RANGE.aYaw.start, pitch: ACT_RANGE.aPitch.start, lon: ACT_RANGE.aLon.start, lat: ACT_RANGE.aLat.start, n }, { solo: true });
  s.act(acts.lon, (v) => ({ [globe]: { lon: v } }));
  s.act(acts.lat, (v) => ({ [globe]: { lat: v } }));
  s.act(acts.yaw, (v) => ({ [globe]: { yaw: v } }));
  s.act(acts.pitch, (v) => ({ [globe]: { pitch: v } }));
  const ring = s.own("grab", RING, { x: 0, y: 0 }, { solo: true });
  const at = (v: Record<GlobeProps, number>): Point => shapeOf(v).at(pointOf(v.lon, v.lat));
  const values = (read: Read<Items>) => globeValues(read, globe);
  s.link(ring, "x", (read) => at(values(read))[0]);
  s.link(ring, "y", (read) => at(values(read))[1]);
  NAMES[`${kind}.globe`] = globe;
  NAMES[`${kind}.ring`] = ring;
  return { box, globe, values };
}

function angles(s: Sheet): string[] {
  const b = ball(s, "angles", { lon: "aLon", lat: "aLat", yaw: "aYaw", pitch: "aPitch" }, 0);
  // the names stand beside the ball, each in the colour of what it names: a name over the ball would stand on its grid, and the grid moves as the ball is turned
  key(s, [{ id: "distance.name", tone: "one" }, { id: "longitude.name", tone: "two" }, { id: "latitude.name", tone: "sky" }], KEY_AREA);
  return [b.globe];
}

// the three lines of the recipe: a head and its calculation on one line, the lines one under another, under the key of the picture
const IMAGE_BALL: Where = { wide: [3, 54, 4, 96], narrow: [4, 96, 10, 56] };
const ROW_AREA: Where = { wide: [58, 98, 12, 78], narrow: [4, 96, 57, 99] };
const ROW_CHARS = 11;
const POWER_OF_STEP = 2;

function double(s: Sheet): string[] {
  const b = ball(s, "image", { lon: "dLon", lat: "dLat", yaw: "dYaw", pitch: "dPitch" }, POWER_OF_STEP, IMAGE_BALL);
  const box = boxOf(s, ROW_AREA);
  const [lab, gap, main] = [heightOf(s, "label"), nameGap(s), heightOf(s, "main")];
  // the point and its image, each in its colour, joined by the step of the recipe
  const [mid, high] = [(box.x0 + box.x1) / 2, pick(s, box.y1, 92)];
  s.formula(() => texOf([["z", ROLE_TONES.one], ["\\mapsto"], ["z^{2}", ROLE_TONES.two]]), mid, high, { chars: 6 });
  // on a wide stage the head of a row stands over its calculation (the heads are long and the room beside the picture is not), on a phone to the left of it
  const stacked = !s.narrow;
  const pitch = stacked ? lab + gap + 1.2 * main : Math.max(lab, 1.2 * main) + gap;
  const heads = ["distance.name", "longitude.name", "latitude.name"];
  const reach = Math.max(...heads.map((id) => widthOf(s, s.book.word(id), "label")));
  const x = stacked ? box.x0 + (ROW_CHARS * 0.5 * main) / 2 : box.x0 + reach + 2 * gap + (ROW_CHARS * 0.5 * main) / 2;
  const top = stacked ? box.y1 - 1.6 * main : box.y1 - pitch / 2;
  const [headAt, rowAt] = [(k: number): number => (stacked ? top - k * pitch - lab / 2 : top - k * pitch), (k: number): number => (stacked ? top - k * pitch - lab - gap / 2 - 0.6 * main : top - k * pitch)];
  heads.forEach((id, k) => s.label(id, box.x0, headAt(k), { tone: "ink", align: "left" }));
  const squared = POINT_R ** POWER_OF_STEP;
  s.formula(() => texOf([[`${num(POINT_R)}^{2}=${num(squared)}`, ROLE_TONES.two]]), x, rowAt(0), { chars: ROW_CHARS });
  // the second angle of the recipe is the angle from the pole, a quarter turn less the latitude the point is dragged by
  const quarter = Math.round((poleOf(0) * 180) / Math.PI);
  const turn = (prop: "lon" | "lat", at: number): void => {
    const [start, read] = prop === "lon" ? [ACT_RANGE.dLon.start, (v: number) => v] : [quarter - ACT_RANGE.dLat.start, (v: number) => quarter - v];
    s.record((v) => inColour(ROLE_TONES.two, `${POWER_OF_STEP}\\cdot ${v}^{\\circ}=${POWER_OF_STEP * v}^{\\circ}`), start, (r) => Math.round(read(r.value(b.globe, prop))), x, rowAt(at), { chars: ROW_CHARS }, { solo: true });
  };
  turn("lon", 1);
  turn("lat", 2);
  return [b.globe];
}

// --- step 10, try: the solid at the power 2 ---

const TRY_AREA: Where = { wide: [24, 76, 3, 97], narrow: [6, 94, 2, 82] };

function attempt(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, TRY_AREA), 1);
  const layer = layerOver(s, box, bodyAt(POWER_OF_STEP));
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  s.label("body.name", box.x0 + gap, box.y1 - lab, { tone: "ink", align: "left" });
  const word = s.label("power.name", box.x0 + gap, box.y0 + lab, { tone: "ink", align: "left" });
  s.num(box.x0 + gap + widthOf(s, s.book.word("power.name"), "label") + 2 * gap, box.y0 + lab, POWER_OF_STEP, { whole: true, tone: "ink", align: "left" });
  return [layer, word];
}

export const FIRST: Plan[] = [
  { id: "ask", layout: "pair", build: ask },
  { id: "needs", layout: "solo", build: needs },
  { id: "plane", layout: "pair", build: plane },
  { id: "triples", layout: "solo", build: triples },
  { id: "four", layout: "solo", build: four },
  { id: "slice", layout: "solo", build: slice },
  { id: "recipe", layout: "pair", build: recipe },
  { id: "angles", layout: "pair", acts: ["aLon", "aLat", "aYaw", "aPitch"], build: angles },
  { id: "double", layout: "pair", acts: ["dLon", "dLat", "dYaw", "dPitch"], build: double },
  { id: "try", layout: "solo", build: attempt },
];
