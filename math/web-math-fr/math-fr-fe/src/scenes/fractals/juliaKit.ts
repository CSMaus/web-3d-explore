import { sDot, sLine, sRing } from "@/scenes/kit";
import { GRAB_PX, grabRadius } from "@/scenes/stage/drag";
import { graphEdge, unitsOf } from "@/scenes/stage/frames";
import type { Edge } from "@/scenes/stage/frames";
import type { Mover } from "@/scenes/stage/drag";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { canvasSurface, rasterOf } from "@/scenes/stage/raster";
import type { Raster, Surface } from "@/scenes/stage/raster";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { ESCAPE_MOST, orbitOf, paintField, siteLook, startsField, valuesField } from "@/systems/escape";
import type { C, Field, View } from "@/systems/escape";

/**
 * the parts of the chapters on Julia sets and on the Mandelbrot set that the shared builder does not know, shared by the two halves of chapter 8 and read by chapter 9:
 *
 * - `JULIA_SPEC` and `VALUES_SPEC`, the two planes: the plane of starts (z) and the plane of the values of c;
 * - `figureLayer(c)`, the filled figure for a fixed c as a layer, worked out once a step ahead and painted with the palette of the site, with its boundary as a line of
 *   its own; `valuesLayer()`, the same for the plane of the values of c;
 * - `figureItem`, the same figure for a c that moves (and a window that is enlarged): coarse while the value changes, sharp once it has stopped, each picture worked
 *   out once and kept, so a frame that changes nothing only lays the bitmap over the canvas;
 * - `orbitItem`, the orbit of a point as a line with its dots, for any start and any c;
 * - the values of c of the chapter, and the reading of a dragged point from the drawn picture.
 *
 * the plane and the orbit of chapter 7 (`orbitKit.ts`) are the ones to take when that file exists: the two here are the chapter's own until the two are joined
 */

/** the plane of starts: a square about the centre, wide enough for every figure of the chapter (they lie within 1,6 of the centre) */
export const JULIA_SPEC: PlaneSpec = { xMin: -1.8, xMax: 1.8, yMin: -1.8, yMax: 1.8 };
/** the plane of the values of c, the window of the experiment under the page: from -2 to 1 across and from -1,5 to 1,5 up */
export const VALUES_SPEC: PlaneSpec = { xMin: -2, xMax: 1, yMin: -1.5, yMax: 1.5 };

/** the values of c of the chapter, by the step that names them */
export const C_AT = {
  circle: [0, 0],
  crumpled: [-0.1, 0.1],
  rabbit: [-0.123, 0.745],
  two: [-1, 0],
  branch: [0, 1],
  dust: [0.3, 0],
} as const satisfies Record<string, C>;

/** the cells of a figure, across: sharp for a figure that stands still, coarse for one that is being moved */
export const FINE_COLS = 240;
export const COARSE_COLS = 48;
/** the steps tried for a point of the enlargement: more than the plane, so six halvings of the frame stay sharp */
export const ZOOM_MOST = 420;

const WHOLE_PLANE: View = { x: 0, y: 0, w: JULIA_SPEC.xMax - JULIA_SPEC.xMin };
const VALUES_VIEW: View = { x: -0.5, y: 0, w: 3 };

/**
 * the share of the width of a plane that the layer under it stands in from each edge of the plane. the frame of a layer is a line a label keeps off, and the name of the
 * vertical axis stands a few pixels over the top of the plane, so a layer that began at the very edge of the plane would be touched by it; the figure is laid out for the
 * part of the plane inside, so every point of it stands where the axes say
 */
export const LAYER_INSET = 0.008;
/** the room a plane keeps round its box for what stands outside it: over its top the name of the vertical axis, and nothing else (the numbers and the name of the other axis stand inside it) */
export const planeEdge = (narrow: boolean): Edge => ({ l: 0, r: 0, t: graphEdge(narrow).t, b: 0 });
/** the part of a plane that a layer stood in from the edge shows: the centre of the plane and its width less the inset on both sides */
export const viewOf = (spec: PlaneSpec): View => ({ x: (spec.xMin + spec.xMax) / 2, y: (spec.yMin + spec.yMax) / 2, w: (spec.xMax - spec.xMin) * (1 - 2 * LAYER_INSET) });
/** the part of the plane of starts that a layer stood in from the edge shows, and the part of the plane of the values of c */
export const PLANE_VIEW: View = viewOf(JULIA_SPEC);
export const VALUES_INSET_VIEW: View = { ...VALUES_VIEW, w: VALUES_VIEW.w * (1 - 2 * LAYER_INSET) };
/** the box of a layer for a plane box: the box less the inset on every side */
export function layerBox(b: Box): Box {
  const d = (b.x1 - b.x0) * LAYER_INSET;
  return { x0: b.x0 + d, y0: b.y0 + d, x1: b.x1 - d, y1: b.y1 - d };
}

const edgeColour = (): string => ROLE_TONES.ink();

/** the layer of the filled figure for a number c, one for each c: the data are the shades, worked out once, and the bitmap is made again only when the palette or the colour of the line changes */
const FIGURES = new Map<string, Raster<Field>>();
export function figureLayer(c: C, o: { edge?: boolean; view?: View; cols?: number } = {}): Raster<Field> {
  const [view, cols] = [o.view ?? WHOLE_PLANE, o.cols ?? FINE_COLS];
  const key = `${c[0]},${c[1]}|${view.x},${view.y},${view.w}|${cols}|${o.edge === false ? "bare" : "edge"}`;
  const known = FIGURES.get(key);
  if (known) return known;
  const made = rasterOf<Field>({
    cols,
    rows: cols,
    compute: () => startsField(c, view, cols, cols),
    colour: (field, cells) => paintField(field, siteLook(), cells, o.edge === false ? {} : { edge: edgeColour() }),
    stamp: () => `${siteLook().id}|${edgeColour()}`,
    smooth: true,
  });
  FIGURES.set(key, made);
  return made;
}

/** the layer of the plane of the values of c: the shade of each c by how soon the orbit of zero escapes, one picture for the whole page */
const VALUES = new Map<boolean, Raster<Field>>();
export function valuesLayer(inset = false): Raster<Field> {
  const known = VALUES.get(inset);
  if (known) return known;
  const view = inset ? VALUES_INSET_VIEW : VALUES_VIEW;
  const made = rasterOf<Field>({
    cols: FINE_COLS,
    rows: FINE_COLS,
    compute: () => valuesField(view, FINE_COLS, FINE_COLS),
    colour: (field, cells) => paintField(field, siteLook(), cells),
    stamp: () => siteLook().id,
    smooth: true,
  });
  VALUES.set(inset, made);
  return made;
}

// --- the figure for a c that moves, and a window that is enlarged ---

export type FigureProps = "x0" | "y0" | "x1" | "y1" | "cre" | "cim" | "vx" | "vy" | "vw";

/** a figure that has been still for this many milliseconds is drawn sharp, though no frame has come between */
const SETTLE_MS = 160;
/** the sharp pictures kept: the ones last looked at */
const KEPT = 10;
const MOST_ROWS = 480;

export type Moving = {
  item: CustomItem<FigureProps>;
  /** works out the sharp picture for these values, once: what a step names a step ahead (`sheet.need`) */
  warm: (p: Record<FigureProps, number>) => void;
  /** how many pictures have been worked out, coarse and sharp, and how many frames laid one over the canvas */
  stats: () => { coarse: number; sharp: number; drawn: number };
  /** the page asks to be told when a figure that was drawn coarse has been worked out sharp, so it can draw it again */
  onSharp: (listener: () => void) => () => void;
};

/**
 * the filled figure for the number c given by `cre` and `cim`, seen through the window of centre `vx`, `vy` and width `vw`, drawn in the box `x0..x1`, `y0..y1` (the
 * window has the shape of the box). while the numbers change the figure is worked out coarse and quick; once they have not changed since the last frame, or for
 * `SETTLE_MS`, it is worked out sharp and kept, so a picture that stands still is a copy of a bitmap. the palette is the site's
 */
export function movingFigure(o: { clock?: () => number; surface?: (cols: number, rows: number) => Surface | null; most?: number } = {}): Moving {
  const [clock, make] = [o.clock ?? (() => Date.now()), o.surface ?? canvasSurface];
  const counts = { coarse: 0, sharp: 0, drawn: 0 };
  const kept = new Map<string, Surface>();
  const listeners = new Set<() => void>();
  let [lastKey, changedAt] = ["", 0];
  let pending: ReturnType<typeof setTimeout> | undefined;

  // the surface of a coarse picture is made once for its size and drawn into again: a canvas is not made on every frame of a moving c
  const scratch = new Map<string, Surface | null>();
  const picture = (p: Record<FigureProps, number>, cols: number, rows: number, most: number, reuse = false): Surface | null => {
    const size = `${cols}x${rows}`;
    if (reuse && !scratch.has(size)) scratch.set(size, make(cols, rows));
    const surface = reuse ? (scratch.get(size) ?? null) : make(cols, rows);
    if (!surface) return null;
    const field = startsField([p.cre, p.cim], { x: p.vx, y: p.vy, w: p.vw }, cols, rows, most);
    const cells = new Uint8ClampedArray(cols * rows * 4);
    paintField(field, siteLook(), cells, { edge: edgeColour() });
    surface.put(cells);
    return surface;
  };

  const shape = (p: Record<FigureProps, number>, cols: number): [number, number] => [cols, Math.max(1, Math.min(MOST_ROWS, Math.round((cols * Math.abs(p.y1 - p.y0)) / Math.max(1e-9, Math.abs(p.x1 - p.x0)))))];

  const keyOf = (p: Record<FigureProps, number>): string => [p.cre, p.cim, p.vx, p.vy, p.vw, p.y1 - p.y0, p.x1 - p.x0].map((v) => v.toFixed(5)).join("|") + `|${siteLook().id}|${edgeColour()}`;
  const mostOf = (p: Record<FigureProps, number>): number => o.most ?? (p.vw < WHOLE_PLANE.w / 2 ? ZOOM_MOST : ESCAPE_MOST);
  const keep = (key: string, surface: Surface): void => {
    counts.sharp += 1;
    kept.set(key, surface);
    if (kept.size > KEPT) kept.delete(kept.keys().next().value as string);
  };
  /** the sharp picture of a figure, worked out once: what a step asks for a step ahead */
  const warm = (p: Record<FigureProps, number>): void => {
    const key = keyOf(p);
    if (kept.has(key)) return;
    const [cols, rows] = shape(p, FINE_COLS);
    const surface = picture(p, cols, rows, mostOf(p));
    if (surface) keep(key, surface);
  };

  const item: CustomItem<FigureProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "cre", "cim", "vx", "vy", "vw"],
    defaults: { cre: 0, cim: 0, vx: 0, vy: 0, vw: WHOLE_PLANE.w },
    under: true,
    draw: ({ pen, st }: Ctx, p: Record<FigureProps, number>) => {
      const key = keyOf(p);
      const now = clock();
      const still = key === lastKey;
      if (!still) [lastKey, changedAt] = [key, now];
      let surface = kept.get(key) ?? null;
      if (surface) {
        // the sharp picture of this figure is already worked out: it is now the one most recently looked at
        kept.delete(key);
        kept.set(key, surface);
      } else if (still || now - changedAt >= SETTLE_MS) {
        warm(p);
        surface = kept.get(key) ?? null;
      } else {
        const [c, r] = shape(p, COARSE_COLS);
        surface = picture(p, c, r, ESCAPE_MOST, true);
        if (surface) counts.coarse += 1;
        // a figure drawn coarse is worked out sharp once it has stood still, and the page is told so it can draw it again
        if (pending) clearTimeout(pending);
        pending = setTimeout(() => {
          pending = undefined;
          if (key !== lastKey || kept.has(key)) return;
          warm(p);
          listeners.forEach((listener) => listener());
        }, SETTLE_MS);
      }
      if (!surface) return;
      const [left, right] = [Math.min(st.px(p.x0), st.px(p.x1)), Math.max(st.px(p.x0), st.px(p.x1))];
      const [top, bottom] = [Math.min(st.py(p.y0), st.py(p.y1)), Math.max(st.py(p.y0), st.py(p.y1))];
      pen.ctx.imageSmoothingEnabled = true;
      pen.ctx.drawImage(surface.image, left, top, right - left, bottom - top);
      counts.drawn += 1;
    },
    // a layer is the ground the picture stands on: it declares its frame, a line a tie may cross and a label may not stand on, and not its area
    marks: ({ st }: Ctx, p: Record<FigureProps, number>): Mark[] => [{ pts: [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1], [p.x0, p.y0]], r: half(st, 1), through: true }],
  };
  return {
    item,
    warm,
    stats: () => ({ ...counts }),
    onSharp: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** the figure for a moving c, shared by every step that names it: one item with one cache, so a step that follows another keeps the pictures */
export const MOVING = movingFigure();

// --- the orbit of a point ---

export type OrbitProps = "x0" | "y0" | "x1" | "y1" | "zx" | "zy" | "cre" | "cim";

const ORBIT_WEIGHT = 1;
const ORBIT_DOT_PX = 2.5;

/**
 * the orbit of a start as the plane shows it: the points of the orbit, and for an orbit that escapes, the point where its last piece crosses the edge of the plane, with
 * nothing beyond. a step that names where an orbit ends on the picture (a label at the cycle, a label where an orbit leaves) reads it from here
 */
export function orbitIn(whole: PlaneSpec, start: C, c: C, count: number): C[] {
  // the orbit stops a little short of the edge of the plane, where the line round the layer stands, so the end of it is never on that line or under the name of an axis
  const [dx, dy] = [(whole.xMax - whole.xMin) * LAYER_INSET, (whole.yMax - whole.yMin) * LAYER_INSET];
  const spec: PlaneSpec = { xMin: whole.xMin + dx, xMax: whole.xMax - dx, yMin: whole.yMin + dy, yMax: whole.yMax - dy };
  const inside = ([x, y]: C): boolean => x >= spec.xMin && x <= spec.xMax && y >= spec.yMin && y <= spec.yMax;
  const path = orbitOf(start, c, count);
  const kept: C[] = [];
  for (let i = 0; i < path.length; i += 1) {
    if (inside(path[i])) {
      kept.push(path[i]);
      continue;
    }
    if (i > 0 && inside(path[i - 1])) {
      const [a, b] = [path[i - 1], path[i]];
      const reach = (lo: number, hi: number, from: number, to: number): number => (to === from ? Infinity : to > from ? (hi - from) / (to - from) : (lo - from) / (to - from));
      const t = Math.min(1, reach(spec.xMin, spec.xMax, a[0], b[0]), reach(spec.yMin, spec.yMax, a[1], b[1]));
      kept.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
    break;
  }
  return kept;
}

/**
 * the orbit of the start (`zx`, `zy`) under z squared plus c, as a line through its points with a dot on each, drawn over the plane box `x0..x1`, `y0..y1` of `spec`.
 * it takes `count` steps and is cut where it has gone far past the escape distance. the start itself is not drawn: it is the dot the reader holds
 */
export function orbitItem(spec: PlaneSpec, count: number, tone: Tone): CustomItem<OrbitProps> {
  const pointsOf = (p: Record<OrbitProps, number>): Point[] => orbitIn(spec, [p.zx, p.zy], [p.cre, p.cim], count).map(([x, y]) => mapIn(p, spec, x, y));
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "zx", "zy", "cre", "cim"],
    draw: ({ pen, st }: Ctx, p: Record<OrbitProps, number>) => {
      const points = pointsOf(p);
      if (points.length > 1) sLine(pen, st, points, ROLE_TONES[tone](), ORBIT_WEIGHT);
      // a dot on every point of the orbit but the start
      for (const [x, y] of points.slice(1)) sDot(pen, st, x, y, ORBIT_DOT_PX, ROLE_TONES[tone]());
    },
    marks: ({ st }: Ctx, p: Record<OrbitProps, number>): Mark[] => [{ pts: pointsOf(p), r: half(st, ORBIT_WEIGHT) }],
  };
}

// --- the point that is dragged ---

type RingProps = "x" | "y";
/** the ring of the reach of a point, as the shared one, but declaring the disc it draws, so the checks of layout see it */
const RING: CustomItem<RingProps> = {
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<RingProps, number>) => sRing(pen, st, p.x, p.y, GRAB_PX / st.unit, ROLE_TONES.muted(), 1),
  // the ring is a faint hint of the reach and a label may cross it, so it declares no line to keep clear of; the check of layout takes a ring by its centre and the two
  // corners of its box, so those three are declared, each as a point
  marks: ({ st }: Ctx, p: Record<RingProps, number>): Mark[] => {
    const reach = GRAB_PX / st.unit;
    const corners: Point[] = [[p.x, p.y], [p.x - reach, p.y - reach], [p.x + reach, p.y + reach]];
    return corners.map((at): Mark => ({ pts: [at], r: half(st, 1) }));
  },
};

/** what the ring of a dragged point declares at a stage point, for a label that is put at a free place and must keep off it: the point and the two corners of the box of its ring */
export function ringMarks(s: Sheet, at: Point): Mark[] {
  const [reach, r] = [grabRadius(s.narrow), unitsOf(s.narrow, 1) / 2];
  return ([[at[0], at[1]], [at[0] - reach, at[1] - reach], [at[0] + reach, at[1] + reach]] as Point[]).map((pts): Mark => ({ pts: [pts], r }));
}

/**
 * a dot on a plane that the reader drags without landing on it (the shared `sheet.mover`), with a ring that declares a frame: the check of layout holds every item of a
 * scene to one, and the ring of the shared mover declares none. the two numbers of the point are the values of the acts `acts.x` and `acts.y`, as with the shared one
 */
export function grabOn(s: Sheet, plane: Plane, spec: PlaneSpec, from: C, acts: { x: string; y: string }): Mover {
  const [x, y] = plane.toStage(from);
  const held = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
  const ring = s.own("grab", RING, { x, y }, { solo: true });
  const dot = s.dot(x, y, { tone: "one", solo: true, trail: 0, size: 5 });
  s.act(acts.x, (v) => {
    const at = mapIn(plane.box, spec, held(v, spec.xMin, spec.xMax), 0)[0];
    return { [dot]: { x: at }, [ring]: { x: at } };
  });
  s.act(acts.y, (v) => {
    const at = mapIn(plane.box, spec, 0, held(v, spec.yMin, spec.yMax))[1];
    return { [dot]: { y: at }, [ring]: { y: at } };
  });
  return { dot, ring, radius: grabRadius(s.narrow), at: plane.toStage, numbers: (at) => plane.toNumbers(at, true) };
}

// --- reading the drawn picture ---

type Box4 = { x0: number; y0: number; x1: number; y1: number };

/** the box a plane has been drawn at, read from its axes: a link is set once and serves both stages, so it never takes the box from the wide sheet */
export const boxRead = (read: Read<Items>, axes: string): Box4 => ({ x0: read.value(axes, "x0"), y0: read.value(axes, "y0"), x1: read.value(axes, "x1"), y1: read.value(axes, "y1") });

/** the pair of numbers an item stands at on a drawn plane */
export function numbersRead(read: Read<Items>, axes: string, spec: PlaneSpec, item: string): C {
  const b = boxRead(read, axes);
  return [spec.xMin + ((read.value(item, "x") - b.x0) / (b.x1 - b.x0)) * (spec.xMax - spec.xMin), spec.yMin + ((read.value(item, "y") - b.y0) / (b.y1 - b.y0)) * (spec.yMax - spec.yMin)];
}

/** the stage point of a pair of numbers on a drawn plane */
export function stageRead(read: Read<Items>, axes: string, spec: PlaneSpec, at: C): Point {
  return mapIn(boxRead(read, axes), spec, at[0], at[1]);
}

/** the number c as the record of a formula writes it: two digits after the point, the sign of the imaginary part in front of it */
export const cTex = (c: C): string => {
  const [re, im] = c.map((v) => (Math.abs(v) < 0.005 ? 0 : v));
  return `c = ${re.toFixed(2)} ${im < 0 ? "-" : "+"} ${Math.abs(im).toFixed(2)}i`;
};
