import { bulbFrame } from "@/gl/bulbFrame";
import { useLook } from "@/lib/store";
import { MAIN, clusterLayerOf } from "@/scenes/fractals/dlaKit";
import { sLine } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { rasterOf } from "@/scenes/stage/raster";
import type { Raster } from "@/scenes/stage/raster";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { BULB_RADIUS, HORIZONTAL, VERTICAL, cutOf, screenOf, zoomFor } from "@/systems/bulbBody";
import type { Camera, PlaneOf } from "@/systems/bulbBody";
import { BULB_POWER } from "@/systems/bulbRecipe";
import { bytesOf, paintField, siteLook, startsField } from "@/systems/escape";
import type { Field } from "@/systems/escape";
import { FERN_DEPTH, coastOf, fernOf, kochPoints } from "@/systems/similar";
import { LSYS_PRESETS, expand, parseRules, turtle } from "@/systems/lsystem";

/**
 * the parts of the second half of the page on the three-dimensional set: the solid at a power as a picture whose power and fineness the reader's slider sets (the frame of the
 * shader of the experiment, `gl/bulbFrame.ts`, drawn one time for each power and each turn of the camera and kept), the cut of the solid by a plane, the ellipse that stands for
 * the plane, the picture beside the frame of the step `zoom`, and the small pictures of the last step (a coast, a curve, a fern, a bush, a cluster, a trail, the two flat sets).
 * where the browser has no WebGL (a test, an old phone) the pictures made of the shader stay empty and nothing falls
 */

type Box4 = "x0" | "y0" | "x1" | "y1";
/** the frame a layer declares: one point at the corner of its box, which a tie may pass and no label keeps clear of, since a layer is the ground the picture stands on */
const corner = (_: Ctx, p: Record<"x0" | "y0", number>): Mark[] => [{ pts: [[p.x0, p.y0]], r: 0.01, through: true }];
const palette = () => useLook.getState().palette;
const stampOf = (): string => {
  const p = palette();
  return `${p.id}:${p.ramp.join("")}:${p.back}`;
};

// --- the solid at a power ---

/** the camera of the picture of the solid in the story: the turn and the rise the frame of the first half uses too */
export const BODY_CAMERA: Camera = { spin: 0.6, elevation: 0.45, zoom: 1 };
/** the camera that looks straight down the axis of the solid, a little short of it, for the view from above */
export const TOP_CAMERA: Camera = { spin: 0.6, elevation: 1.5, zoom: 1 };
/** the cells of a fine picture and of a coarse one, which stands while the slider moves */
export const FINE_CELLS = 288;
export const COARSE_CELLS = 72;
/** the frames of the turn of the camera round the solid: a whole turn is this many pictures */
export const TURN_FRAMES = 18;
const KEPT = 60;

/** the frame of the shader at a power and a camera, as a layer: its bytes are drawn once, when the layer is first drawn, and again only when the palette changes */
function frameRaster(n: number, cells: number, camera: Camera): Raster<Uint8ClampedArray | null> {
  let kept: { stamp: string; bytes: Uint8ClampedArray | null } | null = null;
  const frame = (): Uint8ClampedArray | null => {
    const stamp = stampOf();
    if (kept?.stamp === stamp) return kept.bytes;
    const p = palette();
    kept = { stamp, bytes: bulbFrame(cells, cells, { power: n, ramp: p.ramp, back: p.back, spin: camera.spin, elevation: camera.elevation, zoom: camera.zoom }) };
    return kept.bytes;
  };
  return rasterOf<Uint8ClampedArray | null>({
    cols: cells,
    rows: cells,
    compute: frame,
    colour: (_, out) => {
      const bytes = frame();
      if (bytes) out.set(bytes);
    },
    stamp: stampOf,
    smooth: true,
  });
}

/** a small memory of pictures by key: the oldest goes when it holds more than `KEPT` */
function memoryOf<T>(): (key: string, make: () => T) => T {
  const held = new Map<string, T>();
  return (key, make) => {
    const known = held.get(key);
    if (known) return known;
    const made = make();
    held.set(key, made);
    if (held.size > KEPT) held.delete(held.keys().next().value as string);
    return made;
  };
}

export type ViewProps = Box4 | "n" | "fine" | "turn";

/**
 * the solid as a layer whose power is its value `n`: the power is held to a whole number, `fine` is 1 for the fine picture and 0 for the coarse one (the page sets it 0 while
 * a slider moves and 1 after it has rested), and with `orbit` the value `turn` (from 0 to 1) takes the camera once round the solid in `TURN_FRAMES` pictures. each picture is made
 * the first time it is drawn and kept
 */
export function bodyViewOf(camera: Camera, orbit: boolean): CustomItem<ViewProps> {
  const memory = memoryOf<Raster<Uint8ClampedArray | null>>();
  const rasterFor = (p: Record<ViewProps, number>): Raster<Uint8ClampedArray | null> => {
    const [n, fine] = [Math.round(p.n), p.fine >= 0.5];
    const index = orbit ? Math.floor(Math.max(0, p.turn) * TURN_FRAMES + 1e-6) % TURN_FRAMES : 0;
    const turned: Camera = { ...camera, spin: camera.spin + (2 * Math.PI * index) / TURN_FRAMES };
    return memory(`${n}|${fine ? 1 : 0}|${index}`, () => frameRaster(n, fine ? FINE_CELLS : COARSE_CELLS, turned));
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "n", "fine", "turn"],
    defaults: { n: BULB_POWER, fine: 1, turn: 0 },
    under: true,
    draw: (ctx: Ctx, p: Record<ViewProps, number>) => rasterFor(p).item.draw(ctx, p),
    marks: corner,
  };
}

/** the solid seen from the side, with the camera going round it, at the power its `n` says; and the same seen from above */
export const BODY_VIEW = bodyViewOf(BODY_CAMERA, true);
export const TOP_VIEW = bodyViewOf(TOP_CAMERA, false);

// --- the cut of the solid by a plane ---

const CUT_CELLS = 150;

type CutProps = Box4 | "n";

/** the cells of the solid in a plane through its centre as a layer, the cells that hold it in the colour of the figure and the rest left clear; its power is its value `n` */
export function cutViewOf(plane: PlaneOf, cols: number = CUT_CELLS): CustomItem<CutProps> {
  const memory = memoryOf<Raster<Uint8Array>>();
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "n"],
    defaults: { n: BULB_POWER },
    under: true,
    draw: (ctx: Ctx, p: Record<CutProps, number>) => {
      const n = Math.round(p.n);
      memory(`${n}`, () => cutRaster(n, plane, cols)).item.draw(ctx, p);
    },
    marks: corner,
  };
}

function cutRaster(n: number, plane: PlaneOf, cols: number): Raster<Uint8Array> {
  return rasterOf<Uint8Array>({
    cols,
    rows: cols,
    compute: () => cutOf(n, plane, cols),
    colour: (cells, out) => {
      const [r, g, b] = bytesOf(ROLE_TONES.one());
      cells.forEach((held, i) => {
        if (held) out.set([r, g, b, 255], i * 4);
      });
    },
    stamp: () => ROLE_TONES.one(),
  });
}

/** the cut of the horizontal plane through the centre, at the power its `n` says (the flat figure beside the solid), and the cut of the vertical plane (the side view of the ray) */
export const CUT_HORIZONTAL = cutViewOf(HORIZONTAL);
export const CUT_VERTICAL = cutViewOf(VERTICAL, 180);

/** the cut of the vertical plane at the power of the page, as a raster: its cells are worked out a step ahead of the one that shows it */
export const SIDE_SECTION: Raster<Uint8Array> = cutRaster(BULB_POWER, VERTICAL, 180);

type RingProps = Box4;
const RING_POINTS = 96;

/**
 * the horizontal plane through the centre as the camera of the shader sees it: an ellipse of the radius of the solid round the centre of a picture of the solid, in the box of
 * that picture. it is the line where the plane cuts the picture's space; the solid stands inside it
 */
export const planeRingOf = (camera: Camera, tone: "one" | "two"): CustomItem<RingProps> => {
  const line = (p: Record<RingProps, number>): Point[] => {
    const [cx, cy, r] = [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.x1 - p.x0) / 2];
    return Array.from({ length: RING_POINTS + 1 }, (_, i): Point => {
      const a = (2 * Math.PI * i) / RING_POINTS;
      const [u, v] = screenOf([BULB_RADIUS * Math.cos(a), BULB_RADIUS * Math.sin(a), 0], camera);
      return [cx + u * r, cy + v * r];
    });
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<RingProps, number>) => sLine(pen, st, line(p), ROLE_TONES[tone](), 2),
    marks: ({ st }: Ctx, p: Record<RingProps, number>): Mark[] => [{ pts: line(p), r: half(st, 2) }],
  };
};

// --- the picture beside the frame of the step zoom ---

const ZOOM_CELLS = 192;
const zoomMemory = memoryOf<Raster<Uint8ClampedArray | null>>();

/** the picture of the enlargement `k`: the solid seen from the distance of the camera that brings the eye `k` halvings nearer the surface */
export const zoomRaster = (k: number): Raster<Uint8ClampedArray | null> =>
  zoomMemory(`${k}`, () => frameRaster(BULB_POWER, ZOOM_CELLS, { ...BODY_CAMERA, zoom: zoomFor(BULB_POWER, BODY_CAMERA, k) }));

type PaneProps = Box4 | "k";

/** the picture the frame of the step `zoom` holds: the enlargement its value `k` says, made when it is first drawn */
export const ZOOM_PANE: CustomItem<PaneProps> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "k"],
  defaults: { k: 0 },
  under: true,
  draw: (ctx: Ctx, p: Record<PaneProps, number>) => zoomRaster(Math.round(p.k)).item.draw(ctx, p),
  marks: corner,
};

// --- a filled ball ---

type BallProps = "cx" | "cy" | "r";
const BALL_POINTS = 48;

/** a disc filled in one colour, which declares its outline: the lit ball of the step `light` */
export const solidOf = (colour: () => string): CustomItem<BallProps> => {
  const outline = (p: Record<BallProps, number>): Point[] => Array.from({ length: BALL_POINTS + 1 }, (_, i): Point => [p.cx + p.r * Math.cos((2 * Math.PI * i) / BALL_POINTS), p.cy + p.r * Math.sin((2 * Math.PI * i) / BALL_POINTS)]);
  return {
    kind: "custom",
    props: ["cx", "cy", "r"],
    draw: ({ pen, st }: Ctx, p: Record<BallProps, number>) => {
      pen.ctx.fillStyle = colour();
      pen.ctx.beginPath();
      pen.ctx.arc(st.px(p.cx), st.py(p.cy), p.r * st.unit, 0, 2 * Math.PI);
      pen.ctx.fill();
    },
    marks: ({ st }: Ctx, p: Record<BallProps, number>): Mark[] => [{ pts: outline(p), r: half(st, 1) }],
  };
};

// --- the small pictures of the last step ---

const SMALL_CELLS = 96;
const DOT = 2;

/** a picture of lines in one colour as a layer, fitted to the square of the layer with its longer side whole; the lines are made when it is first drawn */
export function linesRaster(make: () => Point[][]): Raster<Point[][]> {
  return rasterOf<Point[][]>({
    cols: SMALL_CELLS,
    rows: SMALL_CELLS,
    compute: make,
    colour: (runs, out) => {
      const all = runs.flat();
      const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
      const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
      const scale = (SMALL_CELLS - 2 * DOT - 2) / Math.max(x1 - x0, y1 - y0, 1e-9);
      const [ox, oy] = [(SMALL_CELLS - (x1 - x0) * scale) / 2, (SMALL_CELLS - (y1 - y0) * scale) / 2];
      const [r, g, b] = bytesOf(ROLE_TONES.one());
      const dot = (x: number, y: number): void => {
        for (let j = 0; j < DOT; j += 1) {
          for (let i = 0; i < DOT; i += 1) {
            const [col, row] = [Math.round(x) + i, Math.round(y) + j];
            if (col >= 0 && col < SMALL_CELLS && row >= 0 && row < SMALL_CELLS) out.set([r, g, b, 255], (row * SMALL_CELLS + col) * 4);
          }
        }
      };
      for (const run of runs) {
        run.slice(1).forEach((q, i) => {
          const p = run[i];
          const long = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * scale));
          for (let k = 0; k <= long; k += 1) {
            const t = k / long;
            // the image has its first row at the top, the figures their first number at the bottom
            dot(ox + (p[0] + (q[0] - p[0]) * t - x0) * scale, SMALL_CELLS - oy - (p[1] + (q[1] - p[1]) * t - y0) * scale - DOT);
          }
        });
      }
    },
    stamp: () => ROLE_TONES.one(),
  });
}

const BUSH_PASSES = 4;
const BUSH_WORD_CAP = 60000;

/** the coast, the curve of Koch, the fern and the bush of the chapters on self-similarity and on rewriting, each as its own small layer */
export const COAST_SMALL = linesRaster(() => [coastOf().pts]);
export const KOCH_SMALL = linesRaster(() => [kochPoints(4)]);
export const FERN_SMALL = linesRaster(() => [fernOf(FERN_DEPTH).pts]);
export const BUSH_SMALL = linesRaster(() => {
  const plant = LSYS_PRESETS.plant;
  const { word } = expand(plant.axiom, parseRules(plant.rules), BUSH_PASSES, BUSH_WORD_CAP);
  return turtle(word, plant.angle, 0, () => 0).map((s): Point[] => [[s.x0, s.y0], [s.x1, s.y1]]);
});

/** the filled Julia set of the chapter before the last: the starts that stay under the step z squared plus c for a c on the edge of the Mandelbrot set */
const JULIA_C: [number, number] = [-0.4, 0.6];
const JULIA_VIEW = { x: 0, y: 0, w: 3.2 };
export const JULIA_SMALL: Raster<Field> = rasterOf<Field>({
  cols: SMALL_CELLS,
  rows: SMALL_CELLS,
  compute: () => startsField(JULIA_C, JULIA_VIEW, SMALL_CELLS, SMALL_CELLS),
  colour: (field, cells) => paintField(field, siteLook(), cells),
  stamp: () => siteLook().id,
  smooth: true,
});

/** the cluster of the chapter on growth by sticking, as the layer of that chapter makes it (its window is this many cells across) */
export const CLUSTER_COLS = 111;
export const CLUSTER_SMALL = clusterLayerOf({ cols: CLUSTER_COLS, data: MAIN });
export const CLUSTER_PARTICLES = 2000;
