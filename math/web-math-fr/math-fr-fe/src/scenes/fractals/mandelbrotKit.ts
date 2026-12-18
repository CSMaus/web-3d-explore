import { sLine, sRing } from "@/scenes/kit";
import { C_RANGE } from "@/scenes/fractals/mandelbrotActs";
import { FINE_COLS, VALUES_SPEC, numbersRead, stageRead, valuesLayer } from "@/scenes/fractals/juliaKit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn, propsOf } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { fitRatio, toNumbers, toStage } from "@/scenes/stage/planeAxes";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { rasterOf } from "@/scenes/stage/raster";
import type { Raster } from "@/scenes/stage/raster";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { paintField, rampAt as rampOf, shownBytes, siteLook, valuesField } from "@/systems/escape";
import type { Field, View } from "@/systems/escape";
import { cycleOf, zeroOrbit } from "@/systems/mandelbrotStory";
import type { C } from "@/systems/complex";

/**
 * the parts of the page on the Mandelbrot set that the shared builder does not know and that the steps of both halves of the chapter name: the plane of values of c with its marks,
 * the set as a layer under the picture (the layer and the shading of chapter 8, drawn row by row when a step asks), the small plane with the orbit of zero for a given c, the line round
 * a part of the set, and the cells and the scale of the palette. every text on these pictures is made by the sheet, not by an item
 */

// --- the places of a step ---

export type Where = { wide: Frame; narrow: Frame };
export const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

// --- the planes ---

type Axes = AxesSpec & PlaneSpec;

/** the plane of values of c, the plane of chapter 8 (`VALUES_SPEC`): the whole set and the points 1 and -2, with a tick at the numbers the story names (no zero: the axes cross there) */
export const C_AXES: Axes = { ...C_RANGE, xTicks: [-2, -1, 0.25, 1], yTicks: [-1, 1] };
/** the same plane for the steps where it is small on a phone: there the number 0,25 would lie on the vertical axis, so its tick is left out (the steps `scan` and `set`, where the plane has the whole width, name it) */
export const C_AXES_SMALL: Axes = { ...C_RANGE, xTicks: [-2, -1, 1], yTicks: [-1, 1] };
/** the plane the orbit of zero is drawn on: the whole of it for a cycle, a strip along the axis for an orbit of real numbers */
export const Z_AXES: Axes = { xMin: -1.6, xMax: 2.6, yMin: -1.6, yMax: 1.6, xTicks: [1], yTicks: [1] };
export const STRIP_AXES: Axes = { xMin: -1.6, xMax: 2.6, yMin: -0.6, yMax: 0.6, xTicks: [], yTicks: [] };

/** the plane of values of c of this chapter is the one of chapter 8 */
export const SAME_AS_CHAPTER_8 = (["xMin", "xMax", "yMin", "yMax"] as const).every((k) => C_RANGE[k] === VALUES_SPEC[k]);

/** a plane of numbers with its axes in an area: the largest plane of the shape of the range that stands in it; the names of its axes are the caller's */
export function planeIn(s: Sheet, area: Box, axes: Axes, o: Base & { vertical?: string; time?: string } = {}): Plane {
  const box = fitRatio(area, (axes.xMax - axes.xMin) / (axes.yMax - axes.yMin));
  const name = s.graph(box, axes, o);
  return { box, axes: name, toStage: (at) => toStage(box, axes, at), toNumbers: (at, keep) => toNumbers(box, axes, at, keep) };
}

/** the pair of numbers a dot stands at on a drawn plane, as a function of the picture */
export const dotNumbers =
  (plane: Plane, spec: PlaneSpec, dot: string) =>
  (read: Read<Items>): C =>
    numbersRead(read, plane.axes, spec, dot);

// --- the colours of the palette of the site ---

/** the colour of a point of the plane at a shade of `escape.ts` (-1 for a point whose orbit stays), as the layer paints it, as css */
export function shadeColour(shade: number): string {
  const look = siteLook();
  const stops = look.ramp.slice(0, 5).map(shownBytes);
  const [r, g, b] = shade < 0 ? shownBytes(look.body) : rampOf(stops, shade);
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

// --- the set as a layer ---

/** the size of the bitmap of the set: the columns across and the rows down; the colouring that goes down the plane on the step `scan` goes down these rows */
export const SET_COLS = FINE_COLS;
export const SET_ROWS = FINE_COLS;

/** a layer of a window of the plane of values of c, painted with the palette of the site: the heavy count is worked out once, a step ahead, and the colours again only when the palette changes */
export function windowRaster(cols: number, view: View): Raster<Field> {
  return rasterOf<Field>({
    cols,
    rows: cols,
    compute: () => valuesField(view, cols, cols),
    colour: (field, cells) => paintField(field, siteLook(), cells),
    stamp: () => siteLook().id,
    smooth: true,
  });
}

/** the whole set, over the plane of values of c of the page: the layer of chapter 8 */
export const SET_RASTER = valuesLayer();

export type RevealProps = "x0" | "y0" | "x1" | "y1" | "reveal";

/** the frame a layer declares: one point at the corner of its box, which a tie may pass and no label keeps clear of, since a layer is the ground the picture stands on */
function cornerMark(_ctx: Ctx, p: Record<"x0" | "y0", number>): Mark[] {
  return [{ pts: [[p.x0, p.y0]], r: 0.01, through: true }];
}

/**
 * a layer drawn from the top down: the rows above `reveal` (of `rows`) show and the rest does not yet, so the colouring goes down the plane before the reader's eyes. the bitmap is
 * the layer's own and is not worked out again: the one frame that has no new row only lays it over the canvas
 */
export function revealing<T>(raster: Raster<T>, rows: number): CustomItem<RevealProps> {
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "reveal"],
    under: true,
    draw: (ctx: Ctx, p: Record<RevealProps, number>) => {
      const { pen, st } = ctx;
      const [top, bottom] = [Math.min(st.py(p.y0), st.py(p.y1)), Math.max(st.py(p.y0), st.py(p.y1))];
      const cut = top + (bottom - top) * clamp01(p.reveal / rows);
      if (cut <= top) return;
      pen.ctx.save();
      pen.ctx.beginPath();
      pen.ctx.rect(Math.min(st.px(p.x0), st.px(p.x1)), top, Math.abs(st.px(p.x1) - st.px(p.x0)), cut - top);
      pen.ctx.clip();
      raster.item.draw(ctx, p);
      pen.ctx.restore();
    },
    marks: cornerMark,
  };
}

export type CellProps = "x0" | "y0" | "x1" | "y1";

/** a layer with no reveal: the bitmap of a raster over its box, declaring its corner */
export function plainLayer<T>(raster: Raster<T>): CustomItem<CellProps> {
  return { kind: "custom", props: ["x0", "y0", "x1", "y1"], under: true, draw: (ctx: Ctx, p: Record<CellProps, number>) => raster.item.draw(ctx, p), marks: cornerMark };
}

const LAYER_ITEMS = new WeakMap<object, [CustomItem<CellProps>, string]>();
let layered = 0;

/** a layer of a raster over a box on a step: its data is asked for ahead of the reader, and the item is the same on every step that names the raster */
export function layerOver<T>(s: Sheet, box: Box, raster: Raster<T>, o: Base = {}): string {
  let held = LAYER_ITEMS.get(raster);
  if (!held) {
    layered += 1;
    held = [plainLayer(raster), `mandelbrot_layer_${layered}`];
    LAYER_ITEMS.set(raster, held);
  }
  s.need(raster.data);
  return s.use(held[1], held[0], propsOf(box), o);
}

/** the one item of the set: the same on every step that names it, so it stays where it stands from one step to the next */
export const SET_ITEM = revealing(SET_RASTER, SET_ROWS);

/** the set under the picture, over a box, shown down to the row `reveal` (all of them where it is left out); its data is asked for ahead of the reader */
export function setLayer(s: Sheet, box: Box, o: Base & { reveal?: number } = {}): string {
  s.need(SET_RASTER.data);
  const { reveal, ...rest } = o;
  return s.use("mandelbrot_set", SET_ITEM, { ...box, reveal: reveal ?? SET_ROWS }, rest);
}

// --- a mark that is empty, the cells of the palette ---

type DotProps = "x" | "y";
const RING_PX = 5;

/** an empty mark: a ring where the solid dot of the same size would stand (the points whose orbit leaves) */
export const RING_ITEM: CustomItem<DotProps> = {
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<DotProps, number>) => sRing(pen, st, p.x, p.y, RING_PX / st.unit, ROLE_TONES.one(), 1.5),
  marks: ({ st }: Ctx, p: Record<DotProps, number>): Mark[] => [{ pts: [[p.x, p.y]], r: RING_PX / st.unit }],
};

/** a box filled with the colour a point of the plane takes in the picture of the set: the colour of the palette at its shade */
export const cellOf = (shade: number): CustomItem<CellProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<CellProps, number>) => {
    pen.ctx.fillStyle = shadeColour(shade);
    pen.ctx.fillRect(Math.min(st.px(p.x0), st.px(p.x1)), Math.min(st.py(p.y0), st.py(p.y1)), Math.abs(st.px(p.x1) - st.px(p.x0)), Math.abs(st.py(p.y1) - st.py(p.y0)));
  },
  marks: (_ctx: Ctx, p: Record<CellProps, number>): Mark[] => [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }],
});

const SCALE_PARTS = 48;
/** the scale of the palette: the ramp from its first colour to its last across the box, one strip after another */
export const SCALE_ITEM: CustomItem<CellProps> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<CellProps, number>) => {
    for (let i = 0; i < SCALE_PARTS; i += 1) {
      pen.ctx.fillStyle = shadeColour((i + 0.5) / SCALE_PARTS);
      const [a, b] = [p.x0 + ((p.x1 - p.x0) * i) / SCALE_PARTS, p.x0 + ((p.x1 - p.x0) * (i + 1)) / SCALE_PARTS];
      pen.ctx.fillRect(st.px(a), Math.min(st.py(p.y0), st.py(p.y1)), Math.abs(st.px(b) - st.px(a)) + 1, Math.abs(st.py(p.y1) - st.py(p.y0)));
    }
  },
  marks: (_ctx: Ctx, p: Record<CellProps, number>): Mark[] => [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }],
};

// --- the line round a part of the set ---

/**
 * a closed line given in the numbers of the plane of values of c, drawn over the box of the plane in the colour of a role: the edge of the heart, of the circle on the left, of a bud.
 * it is the same line on both stages, because it is drawn from the box of the plane
 */
export function outlineOf(line: readonly C[], spec: PlaneSpec, colour: () => string, weight: number): CustomItem<CellProps> {
  const drawn = (p: Record<CellProps, number>): [number, number][] => line.map(([re, im]) => mapIn(p, spec, re, im));
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<CellProps, number>) => sLine(pen, st, drawn(p), colour(), weight),
    marks: ({ st }: Ctx, p: Record<CellProps, number>): Mark[] => [{ pts: drawn(p), r: half(st, weight), through: true }],
  };
}

// --- the small plane with the orbit of zero ---

/** the most points a cycle has that the small plane has room for */
export const MOST_VERTICES = 5;

/** where the orbit and the cycle are drawn for a c: how many points of the orbit from the start (muted) and whether the points of the cycle (a polygon) are drawn */
export type OrbitLook = { path: number; cycle: boolean };

/** the places of the points of the cycle of c in a polygon of `MOST_VERTICES` vertices: the vertex k of a cycle of p points is point k mod p, so a shorter cycle puts the spare vertices on its own */
export function vertexOf(c: C, k: number): C {
  const cycle = cycleOf(c) ?? [[0, 0]];
  return cycle[k % cycle.length];
}

/**
 * the small plane with the orbit of zero for the c that `follow` gives (a point the reader moves, or a bud they chose): the first points of the orbit, joined, in a muted tone, and
 * the cycle it comes to as dots joined into a polygon in the colour of the second role. everything follows the drawn picture through links, so it can never disagree with the c on the
 * big plane. it gives back the plane and the names of what it draws
 */
export function orbitPane(s: Sheet, area: Box, axes: Axes, start: C, follow: (read: Read<Items>) => C, look: OrbitLook): { plane: Plane; cycle: string[]; path: string[]; sides: string[] } {
  const plane = planeIn(s, area, axes);
  const at = (read: Read<Items>, z: C): Point => stageRead(read, plane.axes, axes, z);
  const path: string[] = [];
  const sides: string[] = [];
  const orbit = zeroOrbit(start, look.path);
  // the points of the orbit: a muted dot for each and a line from each to the next
  for (let k = 0; k <= look.path; k += 1) {
    const [x, y] = plane.toStage(orbit[k]);
    const name = s.dot(x, y, { tone: "muted", size: 2, solo: true, trail: 0 });
    s.link(name, "x", (read) => at(read, zeroOrbit(follow(read), look.path)[k])[0]);
    s.link(name, "y", (read) => at(read, zeroOrbit(follow(read), look.path)[k])[1]);
    path.push(name);
  }
  for (let k = 0; k < look.path; k += 1) {
    const [a, b] = [plane.toStage(orbit[k]), plane.toStage(orbit[k + 1])];
    const name = s.seg(a[0], a[1], b[0], b[1], { tone: "muted", weight: 1, solo: true });
    s.link(name, "x0", (read) => at(read, zeroOrbit(follow(read), look.path)[k])[0]);
    s.link(name, "y0", (read) => at(read, zeroOrbit(follow(read), look.path)[k])[1]);
    s.link(name, "x1", (read) => at(read, zeroOrbit(follow(read), look.path)[k + 1])[0]);
    s.link(name, "y1", (read) => at(read, zeroOrbit(follow(read), look.path)[k + 1])[1]);
    sides.push(name);
  }
  const cycle: string[] = [];
  if (look.cycle) {
    // the sides first, so the dots stand over them: side k joins vertex k to vertex k + 1, the last back to the first
    for (let k = 0; k < MOST_VERTICES; k += 1) {
      const [a, b] = [plane.toStage(vertexOf(start, k)), plane.toStage(vertexOf(start, k + 1))];
      const name = s.seg(a[0], a[1], b[0], b[1], { tone: "two", weight: 2, solo: true });
      s.link(name, "x0", (read) => at(read, vertexOf(follow(read), k))[0]);
      s.link(name, "y0", (read) => at(read, vertexOf(follow(read), k))[1]);
      s.link(name, "x1", (read) => at(read, vertexOf(follow(read), k + 1))[0]);
      s.link(name, "y1", (read) => at(read, vertexOf(follow(read), k + 1))[1]);
      sides.push(name);
    }
    for (let k = 0; k < MOST_VERTICES; k += 1) {
      const [x, y] = plane.toStage(vertexOf(start, k));
      const name = s.dot(x, y, { tone: "two", size: 4, solo: true, trail: 0 });
      s.link(name, "x", (read) => at(read, vertexOf(follow(read), k))[0]);
      s.link(name, "y", (read) => at(read, vertexOf(follow(read), k))[1]);
      cycle.push(name);
    }
  }
  return { plane, cycle, path, sides };
}
