import { withAlpha } from "@/scenes/kit";
import { C_FATE, PAINT_PLANE } from "@/scenes/fractals/orbitBActs";
import { ESCAPE_TONE, pairAreas, planeBox, unitOn } from "@/scenes/fractals/orbitKit";
import type { Follow, Kit } from "@/scenes/fractals/orbitKit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import { rasterOf } from "@/scenes/stage/raster";
import type { Raster } from "@/scenes/stage/raster";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { add, square } from "@/systems/complex";
import type { C } from "@/systems/complex";
import { escapeStep, paintField, shadeAt, siteLook, startsField } from "@/systems/escape";
import type { Field, View } from "@/systems/escape";

/**
 * the parts of the second half of the page on iteration on the plane (steps outside to paint) that the shared builder and `orbitKit.ts` do not have: the orbit that
 * leaves the plane as a chain cut at the edge with an arrow that shows where it goes, the region outside the circle, the starts the step `count` takes and the layers of
 * its colours and of the filled plane that step `paint` paints row by row. every text on them is a word id of the page or a number
 */

// --- the orbit that may leave the plane ---

const inPlane = (spec: PlaneSpec, z: C): boolean => Number.isFinite(z[0]) && Number.isFinite(z[1]) && z[0] >= spec.xMin && z[0] <= spec.xMax && z[1] >= spec.yMin && z[1] <= spec.yMax;

/** the point where the segment from `a`, in the plane, to `b`, outside it, leaves the plane */
export function exitOf(spec: PlaneSpec, a: C, b: C): C {
  if (!Number.isFinite(b[0]) || !Number.isFinite(b[1])) return a;
  const reach = (lo: number, hi: number, from: number, to: number): number => (to > hi ? (hi - from) / (to - from) : to < lo ? (lo - from) / (to - from) : Infinity);
  const t = Math.min(1, reach(spec.xMin, spec.xMax, a[0], b[0]), reach(spec.yMin, spec.yMax, a[1], b[1]));
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

export type Route = { dots: C[]; arrows: [C, C][] };

/**
 * the first `count` steps of an orbit as the plane shows them: the arrow of each step and the dot it ends at. the step that leaves the plane is an arrow that stops at the
 * edge, so it shows the direction of leaving; the steps after it stand where the orbit left (no dot of their own, an arrow of no length), so the camera never goes after
 * the orbit and the same count of items stands on every start
 */
export function routeOf(spec: PlaneSpec, start: C, next: (z: C) => C, count: number): Route {
  const route: Route = { dots: [], arrows: [] };
  let at = start;
  let gone = false;
  for (let k = 0; k < count; k += 1) {
    if (gone) {
      route.dots.push(at);
      route.arrows.push([at, at]);
      continue;
    }
    const z = next(at);
    if (inPlane(spec, z)) {
      route.arrows.push([at, z]);
      route.dots.push(z);
      at = z;
    } else {
      route.arrows.push([at, exitOf(spec, at, z)]);
      route.dots.push(at);
      gone = true;
    }
  }
  return route;
}

export type ChainOptions = { count: number; next: (z: C) => C; tone: Tone; weight?: number; size?: number; reveal?: string };

/**
 * the orbit of a start as a chain of dots joined by arrows, cut at the edge of the plane (`routeOf`); with `follow` the start is read from the picture and the whole chain
 * follows it; with `reveal` the chain stands at no opacity and the act of that name shows as many steps as its value
 */
export function chainOn(s: Sheet, kit: Kit, start: C, follow: Follow | undefined, o: ChainOptions): { dots: string[]; arrows: string[]; route: (read: Read<Items> | null) => Route } {
  const solo = follow !== undefined || o.reveal !== undefined;
  const base: Base = o.reveal === undefined ? {} : { off: true };
  // the many links of a chain read one route: it is worked out once for each start the picture has, not once for each link
  let memo: { key: string; made: Route } | null = null;
  const route = (read: Read<Items> | null): Route => {
    const from = follow && read ? follow(read) : start;
    if (!follow || !read) return routeOf(kit.spec, from, o.next, o.count);
    const key = `${from[0]},${from[1]}`;
    if (memo?.key !== key) memo = { key, made: routeOf(kit.spec, from, o.next, o.count) };
    return memo.made;
  };
  const first = route(null);
  const [dots, arrows]: [string[], string[]] = [[], []];
  first.arrows.forEach(([from, to], k) => {
    const [a, b] = [kit.at(null, from), kit.at(null, to)];
    const arrow = s.arrow(a[0], a[1], b[0], b[1], { ...base, tone: o.tone, weight: o.weight ?? 1, solo });
    const place = kit.at(null, first.dots[k]);
    const dot = s.dot(place[0], place[1], { ...base, tone: o.tone, size: o.size ?? 4, trail: 0, solo });
    if (follow) {
      s.link(arrow, "x0", (read) => kit.at(read, route(read).arrows[k][0])[0]);
      s.link(arrow, "y0", (read) => kit.at(read, route(read).arrows[k][0])[1]);
      s.link(arrow, "x1", (read) => kit.at(read, route(read).arrows[k][1])[0]);
      s.link(arrow, "y1", (read) => kit.at(read, route(read).arrows[k][1])[1]);
      s.link(dot, "x", (read) => kit.at(read, route(read).dots[k])[0]);
      s.link(dot, "y", (read) => kit.at(read, route(read).dots[k])[1]);
    }
    if (o.reveal !== undefined) s.act(o.reveal, (v) => ({ [arrow]: { alpha: k + 1 <= v ? 1 : 0 }, [dot]: { alpha: k + 1 <= v ? 1 : 0 } }));
    arrows.push(arrow);
    dots.push(dot);
  });
  return { dots, arrows, route };
}

/** the orbit of z -> z^2 + c, as a step of `routeOf` */
export const squareStep = (z: C): C => square(z);
export const stepWith =
  (c: C) =>
  (z: C): C =>
    add(square(z), c);

// --- the region outside the circle ---

type FillProps = "x0" | "y0" | "x1" | "y1" | "cx" | "cy" | "r";
const FILL_ALPHA = 0.2;
const CIRCLE_PIECES = 72;
const circlePoints = (p: Record<"cx" | "cy" | "r", number>): Point[] => Array.from({ length: CIRCLE_PIECES + 1 }, (_, i): Point => [p.cx + p.r * Math.cos((2 * Math.PI * i) / CIRCLE_PIECES), p.cy + p.r * Math.sin((2 * Math.PI * i) / CIRCLE_PIECES)]);

/** the plane box with a round hole of radius `r` round (`cx`, `cy`), filled faintly: the starts that run away; it declares the outline of the hole only, so a label stands over the fill */
export const outsideOf = (colour: () => string): CustomItem<FillProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "cx", "cy", "r"],
  draw: ({ pen, st }: Ctx, p: Record<FillProps, number>) => {
    withAlpha(pen, FILL_ALPHA, () => {
      const [left, right] = [Math.min(st.px(p.x0), st.px(p.x1)), Math.max(st.px(p.x0), st.px(p.x1))];
      const [top, bottom] = [Math.min(st.py(p.y0), st.py(p.y1)), Math.max(st.py(p.y0), st.py(p.y1))];
      pen.ctx.fillStyle = colour();
      pen.ctx.beginPath();
      pen.ctx.rect(left, top, right - left, bottom - top);
      pen.ctx.arc(st.px(p.cx), st.py(p.cy), p.r * st.unit, 0, 2 * Math.PI);
      pen.ctx.fill("evenodd");
    });
  },
  // the outline of the hole, and the corners of the plane and the centre of the hole as the points the check reads a shape by; the edge of the plane is left free for the names of the axes
  marks: ({ st }: Ctx, p: Record<FillProps, number>): Mark[] => [
    { pts: circlePoints(p), r: half(st, 1) },
    ...([[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1], [p.cx, p.cy]] as Point[]).map((at): Mark => ({ pts: [at], r: half(st, 1) })),
  ],
});

/** the plane outside the unit circle filled with the role of the starts that run away */
export function outsideFill(s: Sheet, kit: Kit, o: Base = {}): string {
  const tone = o.tone ?? ESCAPE_TONE;
  const [b, c, u] = [kit.plane.box, kit.at(null, [0, 0]), unitOn(kit)];
  return s.own(`outside_${tone}`, outsideOf(ROLE_TONES[tone]), { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, cx: c[0], cy: c[1], r: u }, o);
}

// --- what a label keeps off, and notes that follow a point ---

/** the room a number keeps from a line it is set beside, in stage units: more than the clear space the checks of layout ask for */
export const LINE_CLEAR = 1.4;

/** the marks of the arrows of a route: what a number keeps off */
export function routeMarks(kit: Kit, route: Route): Mark[] {
  return route.arrows.map(([a, b]): Mark => ({ pts: [kit.at(null, a), kit.at(null, b)], r: LINE_CLEAR }));
}

/** what a label keeps clear of on a circle of radius `radius` round the origin: a ring of marks */
export function ringMarks(kit: Kit, radius: number): Mark[] {
  const [c, u] = [kit.at(null, [0, 0]), unitOn(kit)];
  return [{ pts: circlePoints({ cx: c[0], cy: c[1], r: radius * u }), r: LINE_CLEAR }];
}

/** what the plane keeps a label off: its two axes and the numbers of their unit marks, which the shared placer does not see */
export function axesMarks(s: Sheet, kit: Kit): Mark[] {
  const [zero, one, b, n] = [kit.at(null, [0, 0]), kit.at(null, [1, 1]), kit.plane.box, heightOf(s, "number")];
  return [
    { pts: [[b.x0, zero[1]], [b.x1, zero[1]]], r: 0.3 },
    { pts: [[zero[0], b.y0], [zero[0], b.y1]], r: 0.3 },
    { box: { x0: one[0] - n, y0: zero[1] - 2.2 * n, x1: one[0] + n, y1: zero[1] + 0.5 * n } },
    { box: { x0: zero[0] - 2.2 * n, y0: one[1] - n, x1: zero[0] + 2.2 * n, y1: one[1] + n } },
  ];
}

/**
 * the free place nearest a point for a number of this text: clear of what the step has put down and of `avoid`, and the box it takes (with a gap round it) is added to `avoid`,
 * so the next number placed keeps off it
 */
export function numberSpot(s: Sheet, text: string, near: Point, avoid: Mark[]): Point {
  const spot = s.room(text, near, { role: "number", avoid });
  const [w, h, pad] = [widthOf(s, text, "number"), heightOf(s, "number"), nameGap(s)];
  avoid.push({ box: { x0: spot[0] - w / 2 - pad, y0: spot[1] - h / 2 - pad, x1: spot[0] + w / 2 + pad, y1: spot[1] + h / 2 + pad } });
  return spot;
}

// a link is set once, from the wide sheet, and serves both stages: what differs between the stages (a shift in stage units, which a pixel makes longer on a phone) is
// recorded by each sheet as it is built, and the link takes the one of the stage the picture is drawn on
const HELD = new Map<string, Partial<Record<"wide" | "narrow", unknown>>>();

/** a value of this sheet's stage under a key of its step: what the link of the wide sheet gives back for either stage */
export function perStage<T>(s: Sheet, key: string, value: T): (narrow: boolean) => T {
  const id = `${s.id}|${key}`;
  const own = HELD.get(id) ?? {};
  HELD.set(id, own);
  own[s.narrow ? "narrow" : "wide"] = value;
  return (narrow) => (own[narrow ? "narrow" : "wide"] ?? own.wide) as T;
}

/** whether the picture a link reads is drawn on the narrow stage: told by the left edge of the plane, which each stage records */
export function narrowOf(s: Sheet, kit: Kit): (read: Read<Items>) => boolean {
  const edges = perStage(s, `edge:${kit.plane.axes}`, kit.plane.box.x0);
  return (read) => {
    const x0 = read.value(kit.plane.axes, "x0");
    return Math.abs(x0 - edges(true)) < Math.abs(x0 - edges(false));
  };
}

/** a short notation (a letter, a power) that stands beside a point of the plane and goes with it when the point is read from the picture; the shift is in heights of a label */
export function tagOn(s: Sheet, kit: Kit, text: string, z: C, follow: Follow | undefined, shift: Point, tone: Tone): string {
  const [x, y] = kit.at(null, z);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const shifted = perStage<Point>(s, `tag:${text}`, [shift[0] * (lab + gap), shift[1] * (lab + gap)]);
  const narrow = narrowOf(s, kit);
  const name = s.lit(x + shifted(s.narrow)[0], y + shifted(s.narrow)[1], text, { tone, align: "center", solo: follow !== undefined });
  if (follow) {
    s.link(name, "x", (read) => kit.at(read, follow(read))[0] + shifted(narrow(read))[0]);
    s.link(name, "y", (read) => kit.at(read, follow(read))[1] + shifted(narrow(read))[1]);
  }
  return name;
}

/**
 * the boxes of a step with a plane and a record beside it (under it on a phone): those of the first half (`areasOf`), or, where a step needs a taller record under the plane
 * on a phone, the frames the step gives for the phone; a wide stage keeps its own
 */
export function areasWith(s: Sheet, three = false, phone?: { chart: Frame; side: Frame }): { chart: Box; side: Box } {
  if (!phone || !s.narrow) return pairAreas(s, three ? 3 : 2);
  return { chart: planeBox(s, phone.chart), side: frameBox(true, phone.side) };
}

// --- the starts of step `count` ---

/** the most steps tried for a start: the figure of the chapter goes by this count, so a start that has not left by then is painted in the solid tone */
export const COUNT_MOST = 100;
/** the number c of the steps `count` and `paint`, and the escape distance */
export const COUNT_C: C = C_FATE;

const STAY_CANDIDATES: C[] = [[0, 0], [-0.3, 0.2], [-0.3, 0.3], [0.2, 0.2], [-0.2, 0.4], [-0.4, 0.1], [0.1, -0.2]];

/** the first of a fixed list of starts near the centre whose orbit does not leave within the most steps tried: a start that stays */
export function startStaying(c: C = COUNT_C): C {
  return STAY_CANDIDATES.find((z) => escapeStep(z[0], z[1], c[0], c[1], COUNT_MOST) < 0) ?? [0, 0];
}

const RAY_REACH = 2;
const RAY_STEP = 0.0005;

/** a start on the ray from the centre at this angle (degrees) whose orbit leaves at exactly this step, in the middle of the stretch of the ray where that holds */
export function startLeavingAt(c: C, steps: number, degreesOfRay: number): C {
  const [ux, uy] = [Math.cos((degreesOfRay * Math.PI) / 180), Math.sin((degreesOfRay * Math.PI) / 180)];
  let [from, to] = [-1, -1];
  for (let r = 0; r <= RAY_REACH; r += RAY_STEP) {
    const found = escapeStep(r * ux, r * uy, c[0], c[1], COUNT_MOST) === steps;
    if (found && from < 0) from = r;
    if (!found && from >= 0) {
      to = r;
      break;
    }
  }
  const middle = from < 0 ? RAY_REACH : (from + (to < 0 ? RAY_REACH : to)) / 2;
  return [middle * ux, middle * uy];
}

/** the shade of a start by the count of the step, as the palette of the site takes it: -1 for a start that stays */
export const shadeOfStart = (z: C, c: C = COUNT_C): number => shadeAt(z[0], z[1], c[0], c[1], COUNT_MOST);

/** where an orbit that goes from a point inside the circle of radius `radius` to one outside it crosses the circle: the segment's point at that distance from the centre */
export function crossing(a: C, b: C, radius: number): C {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const [p, q, r] = [dx * dx + dy * dy, 2 * (a[0] * dx + a[1] * dy), a[0] * a[0] + a[1] * a[1] - radius * radius];
  const t = (-q + Math.sqrt(Math.max(0, q * q - 4 * p * r))) / (2 * p);
  return [a[0] + t * dx, a[1] + t * dy];
}

// --- layers of colours ---

const SWATCHES = new Map<string, Raster<Field>>();

/**
 * a row of cells coloured by the palette of the site from their shades (0 to 1, -1 for the solid tone): the cell of a start and the scale of the palette beside it. each
 * set of shades is one layer, so every step that names it shares it
 */
export function swatchOf(shades: readonly number[], smooth: boolean): Raster<Field> {
  const key = `${smooth}|${shades.join(",")}`;
  const known = SWATCHES.get(key);
  if (known) return known;
  const made = rasterOf<Field>({
    cols: shades.length,
    rows: 1,
    compute: () => ({ cols: shades.length, rows: 1, view: { x: 0, y: 0, w: 1 }, shade: Float32Array.from(shades) }),
    colour: (field, cells) => paintField(field, siteLook(), cells),
    stamp: () => siteLook().id,
    smooth,
  });
  SWATCHES.set(key, made);
  return made;
}

/** the shades of the scale of the palette, from 0 to 1 */
export const SCALE_CELLS = 128;
export const SCALE_SHADES: number[] = Array.from({ length: SCALE_CELLS }, (_, i) => i / (SCALE_CELLS - 1));

/** the filled plane of step `paint`: the cells across and down, and the bands it is painted in, one after the other from the top */
export const PAINT_GRID = { cols: 336, rows: 200, bands: 20 } as const;

const BANDS = new Map<string, Raster<Field>>();

/**
 * one band of the plane painted for the number c: rows of cells from the top, each band one row longer than its share so the band under it overlaps it by a row and no seam
 * shows between them where the bitmaps are smoothed. every cell is shaded by `startsField`, the same count and the same palette as the experiments of the Julia and Mandelbrot pages
 */
export function bandLayer(c: C, band: number): Raster<Field> {
  const key = `${c[0]},${c[1]}|${band}`;
  const known = BANDS.get(key);
  if (known) return known;
  const { cols, rows, bands } = PAINT_GRID;
  const per = rows / bands;
  const [first, last] = [band * per, Math.min(rows, (band + 1) * per + 1)];
  const [count, width] = [last - first, PAINT_PLANE.xMax - PAINT_PLANE.xMin];
  const cell = width / cols;
  const view: View = { x: 0, y: PAINT_PLANE.yMax - (first + count / 2) * cell, w: width };
  const made = rasterOf<Field>({
    cols,
    rows: count,
    compute: () => startsField(c, view, cols, count, COUNT_MOST),
    colour: (field, cells) => paintField(field, siteLook(), cells),
    stamp: () => siteLook().id,
    smooth: true,
  });
  BANDS.set(key, made);
  return made;
}

/** the box of a band over the box of the plane */
export function bandBox(plane: Box, band: number): Box {
  const { rows, bands } = PAINT_GRID;
  const per = rows / bands;
  const high = plane.y1 - plane.y0;
  return { x0: plane.x0, x1: plane.x1, y1: plane.y1 - ((band * per) / rows) * high, y0: plane.y1 - (Math.min(rows, (band + 1) * per + 1) / rows) * high };
}
