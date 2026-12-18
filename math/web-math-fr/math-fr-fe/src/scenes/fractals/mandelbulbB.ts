import { bodyAt } from "@/scenes/fractals/mandelbulbParts";
import { ACT_RANGE } from "@/scenes/fractals/mandelbulbActs";
import { ACT_RANGE_B, ACT_START_B } from "@/scenes/fractals/mandelbulbBActs";
import { BODY_CAMERA, BODY_VIEW, CLUSTER_PARTICLES, CLUSTER_SMALL, COAST_SMALL, CUT_HORIZONTAL, FERN_SMALL, JULIA_SMALL, KOCH_SMALL, BUSH_SMALL, SIDE_SECTION, TOP_CAMERA, TOP_VIEW, ZOOM_PANE, planeRingOf, solidOf, zoomRaster } from "@/scenes/fractals/mandelbulbBParts";
import { EYE, HIT, LIGHT_TURN, RAY, RAY_CELL, SCREEN_AT, SURFACE_WAY, CELLS, CELL_HIGH, cellCentre, lightWay } from "@/scenes/fractals/mandelbulbBRay";
import { POINT_R } from "@/scenes/fractals/mandelbulbSpace";
import { MANDELBROT_LAYER } from "@/scenes/fractals/mandelbulbParts";
import { layerOver } from "@/scenes/fractals/mandelbrotKit";
import { circleOf, inRole, readNumber } from "@/scenes/fractals/orbitKit";
import { trailLayer } from "@/scenes/fractals/lichtenbergKit";
import { layerAt } from "@/scenes/fractals/dlaKit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { fitFigure, heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import { BULB_RADIUS, foldsAt, frameShare, screenOf } from "@/systems/bulbBody";
import { BULB_POWER, foldsOf } from "@/systems/bulbRecipe";
import { TRAIL_ROWS } from "@/scenes/fractals/lichtenbergKit";
import { TRAIL_BLOCK } from "@/systems/breakdown";

/**
 * steps 11 to 20 of the page on the three-dimensional set (power, eight, cut, folds, eye, march, light, zoom, honest, end): the recipe at the power n with an example, the solid at
 * the power the reader sets, the cut of it by the horizontal plane with its folds counted, the folds at the powers 3 to 9, then how the solid is drawn: the eye, the screen and
 * the ray, the march along the ray by the estimate of the distance, the light on the surface, the enlargements, what the solid is not, and the pictures of every chapter in a row.
 * the solid is drawn by the shader of the experiment as a layer (steps `eight`, `cut`, `folds`, `zoom`, `honest`, `end`); the side view of the ray is the cut of the vertical plane
 * and the circles of the march are the real estimates of the distance (`systems/bulbBody.ts`). the acts are in `mandelbulbBActs.ts`
 */

type Where = { wide: Frame; narrow: Frame };
const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);
const pick = <T>(s: Sheet, wide: T, narrow: T): T => (s.narrow ? narrow : wide);
const sig3 = (v: number): string => String(Number(v.toPrecision(3)));
const centreOf = (b: Box): Point => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
const SOLO = { solo: true } as const;

/** the names of the items a test or the page has to find: by what they are, set when the step is built */
export const HANDLES: Record<string, string> = {};

export const SECOND_START: Record<string, number> = { ...ACT_START_B };

// --- step 11, power: the recipe at the power n, with an example ---

const POWER_AREA: Where = { wide: [4, 96, 6, 96], narrow: [4, 96, 3, 97] };
const HEADS = ["distance.name", "longitude.name", "latitude.name"];
const EXAMPLE = { lon: ACT_RANGE.aLon.start, pole: 90 - ACT_RANGE.aLat.start };

function power(s: Sheet): string[] {
  const box = boxOf(s, POWER_AREA);
  const [lab, main, gap] = [heightOf(s, "label"), heightOf(s, "main"), nameGap(s)];
  const word = s.label("power.name", box.x0, box.y1 - lab / 2, { tone: "ink", align: "left" });
  const n = s.num(box.x0 + widthOf(s, s.book.word("power.name"), "label") + 2 * gap, box.y1 - lab / 2, ACT_RANGE_B.power.start, { whole: true, tone: "two", align: "left", ...SOLO });
  HANDLES["power.n"] = n;
  s.act("power", (v) => ({ [n]: { value: v } }));
  const N = (v: number | string): string => inRole("two", String(v));
  const symbolic = [`r^{${N("n")}}`, `${N("n")}\\cdot \\varphi`, `${N("n")}\\cdot \\theta`];
  const example = [
    (v: number) => `${POINT_R}^{${N(v)}}=${sig3(POINT_R ** v)}`,
    (v: number) => `${N(v)}\\cdot ${EXAMPLE.lon}^{\\circ}=${v * EXAMPLE.lon}^{\\circ}`,
    (v: number) => `${N(v)}\\cdot ${EXAMPLE.pole}^{\\circ}=${v * EXAMPLE.pole}^{\\circ}`,
  ];
  const pitch = (box.y1 - box.y0 - 3.4 * lab) / 3;
  const widths = [11, 14].map((chars) => chars * 0.5 * main);
  HEADS.forEach((id, k) => {
    const top = box.y1 - 3.8 * lab - k * pitch;
    s.label(id, box.x0, top, { tone: "ink", align: "left" });
    const y = top - lab / 2 - 0.8 * main;
    s.formula(() => symbolic[k], box.x0 + widths[0] / 2, y, { chars: 11 });
    s.record(example[k], ACT_RANGE_B.power.start, (read) => read.value(n, "value"), box.x1 - widths[1] / 2, y, { chars: 14 });
  });
  return [word, n];
}

// --- step 12, eight: the solid at the power of the slider ---

const EIGHT_AREA: Where = { wide: [24, 76, 3, 97], narrow: [6, 94, 2, 80] };
// the camera takes this long to go once round the solid, in seconds
const ROUND = 40;

function eight(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, EIGHT_AREA), 1);
  const view = s.use("bulb_view", BODY_VIEW, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, n: ACT_RANGE_B.eight.start, fine: 1, turn: 0 });
  s.cue(view, "turn", 1, ENTER_AFTER, ROUND);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const low = pick(s, box.y0 + lab, box.y0 - 2 * lab);
  const left = pick(s, box.x0 + gap, box.x0 + gap);
  s.label("power.name", left, low, { tone: "ink", align: "left" });
  const n = s.num(left + widthOf(s, s.book.word("power.name"), "label") + 2 * gap, low, ACT_RANGE_B.eight.start, { whole: true, tone: "two", align: "left", ...SOLO });
  s.act("eight", (v) => ({ [view]: { n: v }, [n]: { value: v } }));
  s.act("eightFine", (v) => ({ [view]: { fine: v } }));
  HANDLES["eight.view"] = view;
  return [view];
}

// --- steps 13 and 14, cut and folds: the cut of the solid, its folds counted ---

const CUT_AREAS: { body: Where; slice: Where } = {
  body: { wide: [3, 45, 6, 94], narrow: [8, 92, 1.5, 47] },
  slice: { wide: [52, 94, 6, 94], narrow: [8, 92, 52, 99] },
};

const foldMemory = new Map<number, ReturnType<typeof foldsAt>>();
/** the folds of the solid at a power, found once */
export const foldsCached = (n: number): ReturnType<typeof foldsAt> => {
  const known = foldMemory.get(n);
  if (known) return known;
  const made = foldsAt(n);
  foldMemory.set(n, made);
  return made;
};

/** the numbers 1, 2, ... of the folds round a picture, placed by `place` (the point of the picture at an angle and a reach from the axis); the most this many */
function foldNumbers(s: Sheet, count: number, place: (angle: number, reach: number) => Point, n: (v: number) => number): { names: string[]; pose: (v: number) => Record<string, object> } {
  const names = Array.from({ length: count }, (_, k) => s.num(0, 0, k + 1, { whole: true, tone: "ink", off: true, ...SOLO }));
  const pose = (v: number): Record<string, object> =>
    Object.fromEntries(
      names.map((name, k) => {
        const fold = foldsCached(n(v))[k];
        return [name, fold ? { alpha: 1, x: place(fold.angle, fold.reach * 1.14)[0], y: place(fold.angle, fold.reach * 1.14)[1] } : { alpha: 0 }];
      }),
    );
  return { names, pose };
}

const sliceAt = (box: Box) => (angle: number, reach: number): Point => {
  const [cx, cy] = centreOf(box);
  const k = (box.x1 - box.x0) / 2 / BULB_RADIUS;
  return [cx + reach * Math.cos(angle) * k, cy + reach * Math.sin(angle) * k];
};

const topAt = (box: Box) => (angle: number, reach: number): Point => {
  const [cx, cy] = centreOf(box);
  const [u, v] = screenOf([reach * Math.cos(angle), reach * Math.sin(angle), 0], TOP_CAMERA);
  return [cx + (u * (box.x1 - box.x0)) / 2, cy + (v * (box.x1 - box.x0)) / 2];
};

function cut(s: Sheet): string[] {
  const body = fitFigure(boxOf(s, CUT_AREAS.body), 1);
  const slice = fitFigure(boxOf(s, CUT_AREAS.slice), 1);
  const layer = layerOver(s, body, bodyAt(BULB_POWER));
  s.own("plane_ring", planeRingOf(BODY_CAMERA, "two"), { x0: body.x0, y0: body.y0, x1: body.x1, y1: body.y1 });
  const flat = s.use("cut_flat", CUT_HORIZONTAL, { x0: slice.x0, y0: slice.y0, x1: slice.x1, y1: slice.y1, n: BULB_POWER });
  foldsCached(BULB_POWER).forEach((fold, k) => {
    const [x, y] = sliceAt(slice)(fold.angle, fold.reach * 1.14);
    s.num(x, y, k + 1, { whole: true, tone: "ink" });
  });
  return [layer, flat];
}

const FOLD_AREAS: { slice: Where; top: Where; read: Where } = {
  slice: { wide: [3, 37, 10, 92], narrow: [3, 49, 6, 50] },
  top: { wide: [41, 75, 10, 92], narrow: [51, 97, 6, 50] },
  read: { wide: [79, 98, 30, 70], narrow: [8, 92, 56, 86] },
};
const MOST_FOLDS = ACT_RANGE_B.folds.max - 1;

function folds(s: Sheet): string[] {
  const slice = fitFigure(boxOf(s, FOLD_AREAS.slice), 1);
  const top = fitFigure(boxOf(s, FOLD_AREAS.top), 1);
  const start = ACT_RANGE_B.folds.start;
  const flat = s.own("folds_flat", CUT_HORIZONTAL, { x0: slice.x0, y0: slice.y0, x1: slice.x1, y1: slice.y1, n: start }, SOLO);
  const above = s.own("folds_top", TOP_VIEW, { x0: top.x0, y0: top.y0, x1: top.x1, y1: top.y1, n: start, fine: 1, turn: 0 }, SOLO);
  const round = (v: number): number => Math.round(v);
  const onSlice = foldNumbers(s, MOST_FOLDS, sliceAt(slice), round);
  const onTop = foldNumbers(s, MOST_FOLDS, topAt(top), round);
  // the two rows of the readout: the power and the folds, each its word and its number
  const read = boxOf(s, FOLD_AREAS.read);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const row = (id: string, y: number, value: number): string => {
    s.label(id, read.x0, y, { tone: "ink", align: "left" });
    return s.num(read.x0 + widthOf(s, s.book.word(id), "label") + 2 * gap, y, value, { whole: true, tone: "two", align: "left", ...SOLO });
  };
  const [power, count] = [row("power.name", read.y1 - lab, start), row("folds.name", read.y1 - 4.4 * lab, foldsOf(start))];
  s.act("folds", (v) => ({ [flat]: { n: v }, [above]: { n: v }, [power]: { value: v }, [count]: { value: foldsOf(round(v)) }, ...onSlice.pose(v), ...onTop.pose(v) }));
  s.act("foldsFine", (v) => ({ [above]: { fine: v } }));
  s.label("body.name", top.x0 + gap, top.y0 - lab, { tone: "ink", align: "left" });
  HANDLES["folds.flat"] = flat;
  HANDLES["folds.power"] = power;
  HANDLES["folds.count"] = count;
  HANDLES["folds.numbers"] = onSlice.names.join(",");
  return [flat, above];
}

// --- steps 15 to 17, eye, march, light: the side view ---

const SIDE_LEFT = 6;
const U_MIN = -4.3;

/** the side view of the ray: the world of the vertical plane through the axis put on the stage, the same on the three steps */
function sideOf(s: Sheet) {
  const full = s.lay.full;
  const scale = pick(s, 13, 15);
  const yc = s.narrow ? full.y0 + 0.62 * (full.y1 - full.y0) : (full.y0 + full.y1) / 2;
  const at = (u: number, v: number): Point => [SIDE_LEFT + (u - U_MIN) * scale, yc + v * scale];
  const [lo, hi] = [at(-BULB_RADIUS, -BULB_RADIUS), at(BULB_RADIUS, BULB_RADIUS)];
  return { at, scale, yc, box: { x0: lo[0], y0: lo[1], x1: hi[0], y1: hi[1] } as Box };
}
type Side = ReturnType<typeof sideOf>;

/** the eye and the column of cells of the screen */
function eyeAndScreen(s: Sheet, v: Side): void {
  const e = v.at(EYE[0], EYE[2]);
  s.dot(e[0], e[1], { tone: "ink", size: 6 });
  for (let k = 0; k < CELLS; k += 1) {
    const [a, b] = [v.at(SCREEN_AT - 0.09, cellCentre(k) - CELL_HIGH / 2), v.at(SCREEN_AT + 0.09, cellCentre(k) + CELL_HIGH / 2)];
    s.frame(a[0], a[1], b[0], b[1], { tone: k === RAY_CELL ? "two" : "ink", weight: k === RAY_CELL ? 2 : 1 });
  }
}

function eye(s: Sheet): string[] {
  const v = sideOf(s);
  const body = layerOver(s, v.box, SIDE_SECTION);
  eyeAndScreen(s, v);
  const [e, hit] = [v.at(EYE[0], EYE[2]), v.at(HIT[0], HIT[2])];
  s.seg(e[0], e[1], hit[0], hit[1], { tone: "two", weight: 2 });
  s.dot(hit[0], hit[1], { tone: "two", size: 5 });
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  s.label("eye.name", e[0], e[1] + gap + lab, { tone: "ink", align: "center" });
  const bottom = v.at(SCREEN_AT, -BULB_RADIUS);
  s.label("screen.name", bottom[0], bottom[1] - gap - lab, { tone: "ink", align: "center" });
  const avoid = [{ box: v.box }];
  const mid = v.at(-3.3, 0.1);
  s.free("ray.name", [mid[0], mid[1] + 2 * lab], { bounds: s.lay.full, avoid, tone: "two" });
  s.free("body.name", pick(s, [v.box.x1 + 2 * lab, v.yc], [v.box.x1 - 2 * lab, v.box.y0 - 2 * lab]), { bounds: s.lay.full, avoid, tone: "ink" });
  return [body];
}

function march(s: Sheet): string[] {
  const v = sideOf(s);
  const body = layerOver(s, v.box, SIDE_SECTION);
  eyeAndScreen(s, v);
  const [e, hit] = [v.at(EYE[0], EYE[2]), v.at(HIT[0], HIT[2])];
  s.seg(e[0], e[1], hit[0], hit[1], { tone: "two", weight: 1 });
  const points = RAY.points.map((p) => v.at(p[0], p[2]));
  const first = s.dot(points[0][0], points[0][1], { tone: "sky", size: 5 });
  const parts = RAY.radii.map((radius, k) => {
    const circle = s.own("march_circle", circleOf(ROLE_TONES.sky, 1.5), { cx: points[k][0], cy: points[k][1], r: radius * v.scale }, { off: true, ...SOLO });
    const step = s.seg(points[k][0], points[k][1], points[k + 1][0], points[k + 1][1], { tone: "sky", weight: 2, off: true, ...SOLO });
    const dot = s.dot(points[k + 1][0], points[k + 1][1], { tone: k === RAY.radii.length - 1 ? "two" : "sky", size: 5, off: true, ...SOLO });
    return [circle, step, dot];
  });
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const at: Point = pick(s, [v.box.x1 + 3 * gap, v.yc + 2 * lab], [8, v.box.y0 - 4 * lab]);
  s.label("march.count", at[0], at[1], { tone: "ink", align: "left" });
  const count = s.num(at[0], at[1] - 2 * lab, 0, { whole: true, tone: "two", align: "left", ...SOLO });
  s.act("march", (value) => ({
    [count]: { value },
    ...Object.fromEntries(parts.flatMap((names, k) => names.map((name) => [name, { alpha: value >= k + 1 ? 1 : 0 }]))),
  }));
  HANDLES["march.count"] = count;
  HANDLES["march.parts"] = parts.map((p) => p.join(",")).join(";");
  return [body, first];
}

const BALL_AT = { wide: { x: 14, up: 11, r: 5 }, narrow: { x: 17, up: 22, r: 7 } };
const BALL_TURNS = [25, 155];

function light(s: Sheet): string[] {
  const v = sideOf(s);
  const body = layerOver(s, v.box, SIDE_SECTION);
  const [from, hit] = [v.at(RAY.points[0][0], RAY.points[0][2]), v.at(HIT[0], HIT[2])];
  s.seg(from[0], from[1], hit[0], hit[1], { tone: "two", weight: 1 });
  s.dot(hit[0], hit[1], { tone: "ink", size: 5 });
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const length = 0.4 * v.scale;
  const way = lightWay(LIGHT_TURN);
  const tips: [Point, Point] = [[hit[0] + SURFACE_WAY[0] * length, hit[1] + SURFACE_WAY[1] * length], [hit[0] + way[0] * 1.4 * length, hit[1] + way[1] * 1.4 * length]];
  s.arrow(hit[0], hit[1], tips[0][0], tips[0][1], { tone: "sky", weight: 2 });
  s.arrow(hit[0], hit[1], tips[1][0], tips[1][1], { tone: "two", weight: 2 });
  const b = pick(s, BALL_AT.wide, BALL_AT.narrow);
  const avoid = [{ box: v.box }, { box: { x0: b.x - 1.6 * b.r, y0: v.yc - b.up - 1.6 * b.r, x1: b.x + 1.6 * b.r, y1: v.yc - b.up + 1.6 * b.r } }, { box: { x0: b.x - 1.6 * b.r, y0: v.yc + b.up - 1.6 * b.r, x1: b.x + 1.6 * b.r, y1: v.yc + b.up + 1.6 * b.r } }];
  s.free("surface.name", [tips[0][0] + SURFACE_WAY[0] * 3 * gap, tips[0][1] + SURFACE_WAY[1] * 3 * gap + lab], { bounds: s.lay.full, avoid, tone: "sky" });
  s.free("to.light", [tips[1][0] + way[0] * 3 * gap, tips[1][1] + way[1] * 3 * gap + lab], { bounds: s.lay.full, avoid, tone: "two" });
  // the two small balls: the surface and the way to the light turn the same way (lit, filled), or opposite ways (dark, outline only)
  BALL_TURNS.forEach((turn, k) => {
    const centre: Point = [b.x, v.yc + (k === 0 ? b.up : -b.up)];
    s.own(k === 0 ? "ball_lit" : "ball_dark", k === 0 ? solidOf(ROLE_TONES.two) : circleOf(ROLE_TONES.ink, 2), { cx: centre[0], cy: centre[1], r: b.r });
    if (k === 0) s.own("ball_edge", circleOf(ROLE_TONES.ink, 2), { cx: centre[0], cy: centre[1], r: b.r });
    const p: Point = [centre[0] + b.r * Math.SQRT1_2, centre[1] + b.r * Math.SQRT1_2];
    const a = (turn * Math.PI) / 180;
    const out: Point = [Math.SQRT1_2 * Math.cos(a) - Math.SQRT1_2 * Math.sin(a), Math.SQRT1_2 * Math.sin(a) + Math.SQRT1_2 * Math.cos(a)];
    s.arrow(p[0], p[1], p[0] + Math.SQRT1_2 * 0.9 * b.r, p[1] + Math.SQRT1_2 * 0.9 * b.r, { tone: "sky", weight: 2 });
    s.arrow(p[0], p[1], p[0] + out[0] * 1.3 * b.r, p[1] + out[1] * 1.3 * b.r, { tone: "two", weight: 2 });
  });
  return [body];
}

// --- step 18, zoom ---

const ZOOM_AREAS: { body: Where; pane: Where } = {
  body: { wide: [4, 44, 8, 92], narrow: [8, 92, 1.5, 46] },
  pane: { wide: [54, 94, 10, 86], narrow: [8, 92, 46, 86] },
};

function zoom(s: Sheet): string[] {
  const body = fitFigure(boxOf(s, ZOOM_AREAS.body), 1);
  const pane = fitFigure(boxOf(s, ZOOM_AREAS.pane), 1);
  s.need(zoomRaster(0).data);
  const layer = layerOver(s, body, bodyAt(BULB_POWER));
  const [cx, cy] = centreOf(body);
  const half = (body.x1 - body.x0) / 2;
  const frameAt = (k: number) => ({ x0: cx - half * frameShare(k), y0: cy - half * frameShare(k), x1: cx + half * frameShare(k), y1: cy + half * frameShare(k) });
  const frame = s.frame(body.x0, body.y0, body.x1, body.y1, { tone: "two", weight: 2 });
  const shown = s.own("zoom_pane", ZOOM_PANE, { x0: pane.x0, y0: pane.y0, x1: pane.x1, y1: pane.y1, k: 0 }, SOLO);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const at: Point = [pane.x0, pane.y0 - 1.4 * lab];
  s.label("zoom.count", at[0], at[1], { tone: "ink", align: "left" });
  const count = readNumber(s, "zoomx", (value) => `×${2 ** Math.round(value)}`, [at[0] + widthOf(s, s.book.word("zoom.count"), "label") + 2 * gap, at[1]], 0, "two", undefined, { solo: true, align: "left" });
  s.act("zoom", (v) => ({ [frame]: frameAt(Math.round(v)), [count]: { value: v } }));
  s.act("zoomShown", (v) => ({ [shown]: { k: v } }));
  HANDLES["zoom.frame"] = frame;
  HANDLES["zoom.pane"] = shown;
  HANDLES["zoom.count"] = count;
  return [layer, shown];
}

// --- step 19, honest: the two sets, row against row ---

const HONEST_AREAS: { left: Where; right: Where } = {
  left: { wide: [4, 46, 3, 42], narrow: [3, 49, 3, 46] },
  right: { wide: [54, 96, 3, 42], narrow: [51, 97, 3, 46] },
};

function honest(s: Sheet): string[] {
  const rows = [["real.one", "bulb.one"], ["real.two", "bulb.two"], ["real.three", "bulb.three"]];
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const sides = [HONEST_AREAS.left, HONEST_AREAS.right];
  const boxes = sides.map((where) => fitFigure(boxOf(s, where), 1));
  const pictures = [layerOver(s, boxes[0], MANDELBROT_LAYER), layerOver(s, boxes[1], bodyAt(BULB_POWER))];
  const [lines, pitch] = pick(s, [1, 4 * lab], [2, 3.4 * lab]);
  const top = Math.min(...boxes.map((b) => b.y0)) - 2 * gap - lab;
  rows.forEach((pair, k) => {
    pair.forEach((id, side) => s.caption(id, centreOf(boxes[side])[0], top - k * pitch, lines, { tone: "ink" }));
  });
  return pictures;
}

// --- step 20, end: the pictures of the chapters in a row ---

function end(s: Sheet): string[] {
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const cell = pick(s, 9.6, 27);
  const place = (k: number): Box => {
    const [x, y] = pick(s, [2 + (k + 0.5) * (96 / 9), 27], [17 + 33 * (k % 3), 82 - 24 * Math.floor(k / 3)]);
    return { x0: x - cell / 2, y0: y - cell / 2, x1: x + cell / 2, y1: y + cell / 2 };
  };
  const trail = fitFigure(place(5), TRAIL_BLOCK.rows > 0 ? TRAIL_ROWS[1] / TRAIL_BLOCK.cols : 1);
  const boxes = Array.from({ length: 9 }, (_, k) => fitFigure(place(k), 1));
  const names = [
    layerOver(s, boxes[0], COAST_SMALL),
    layerOver(s, boxes[1], KOCH_SMALL),
    layerOver(s, boxes[2], FERN_SMALL),
    layerOver(s, boxes[3], BUSH_SMALL),
    layerAt(s, CLUSTER_SMALL, boxes[4], CLUSTER_PARTICLES),
    layerOver(s, trail, trailLayer(1)),
    layerOver(s, boxes[6], JULIA_SMALL),
    layerOver(s, boxes[7], MANDELBROT_LAYER),
    layerOver(s, boxes[8], bodyAt(BULB_POWER)),
  ];
  const y = pick(s, 11, 9);
  s.caption("end.note", 50, y + lab, pick(s, 1, 2), { tone: "ink" });
  void gap;
  return names;
}

export const SECOND: Plan[] = [
  { id: "power", layout: "solo", acts: ["power"], build: power },
  { id: "eight", layout: "solo", acts: ["eight", "eightFine"], build: eight },
  { id: "cut", layout: "pair", build: cut },
  { id: "folds", layout: "pair", acts: ["folds", "foldsFine"], build: folds },
  { id: "eye", layout: "solo", build: eye },
  { id: "march", layout: "solo", acts: ["march"], build: march },
  { id: "light", layout: "solo", build: light },
  { id: "zoom", layout: "pair", acts: ["zoom", "zoomShown"], build: zoom },
  { id: "honest", layout: "pair", build: honest },
  { id: "end", layout: "solo", build: end },
];
