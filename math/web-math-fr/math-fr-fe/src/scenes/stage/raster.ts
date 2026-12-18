import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Lazy } from "@/scenes/stage/prepare";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/**
 * the layer for a heavy picture: a filled set, a cluster of thousands of particles. it is a grid of coloured cells worked out ahead of the reader (`compute`,
 * the heavy part, which the step before the one that shows it asks for) and turned into a bitmap once (`colour`, which runs again only when the stamp of the
 * colours changes, such as the theme). a frame that changes nothing only lays the bitmap over the canvas, so a still picture costs a copy and not a computation.
 * it is drawn under every other item of the scene, at the box its pose gives
 */

/** the bitmap behind a layer: a surface that takes the cells as bytes and gives the image to draw */
export type Surface = { put: (cells: Uint8ClampedArray) => void; image: CanvasImageSource };

/** a surface of `cols` by `rows` cells on a canvas of the page; none where the page has no canvas to make one on */
export function canvasSurface(cols: number, rows: number): Surface | null {
  // where the browser has no canvas to draw on (jsdom has neither `ImageData` nor a 2d context) there is no surface: the layer keeps its data and draws nothing
  if (typeof document === "undefined" || typeof ImageData !== "function") return null;
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  const ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  if (!ctx || typeof ctx.putImageData !== "function") return null;
  return {
    put: (cells) => ctx.putImageData(new ImageData(new Uint8ClampedArray(cells), cols, rows), 0, 0),
    image: canvas,
  };
}

export type RasterSpec<T> = {
  cols: number;
  rows: number;
  /** the heavy work: what the layer is made from (iteration counts, particle places), worked out once */
  compute: () => T;
  /** the colours: writes the RGBA bytes of the cells, row 0 at the top as an image is, from what `compute` gave; cheap, and run again only when `stamp` changes */
  colour: (data: T, cells: Uint8ClampedArray) => void;
  /** what the colours depend on, such as the palette of the theme: a bitmap is made again when it changes */
  stamp?: () => string;
  /** makes the surface; the canvas of the page unless a test gives its own */
  surface?: (cols: number, rows: number) => Surface | null;
  /** whether the cells are smoothed when the bitmap is stretched over its box; off by default, so a cell stays a cell */
  smooth?: boolean;
};

type RasterProps = "x0" | "y0" | "x1" | "y1";

export type Raster<T> = {
  /** the item of the layer */
  item: CustomItem<RasterProps>;
  /** the data of the layer, worked out ahead of the reader by the step that shows it (`sheet.need`) */
  data: Lazy<T>;
  /** how many times the heavy work, and the colouring, have run: a frame that changes nothing adds to neither */
  stats: () => { computed: number; coloured: number; drawn: number };
};

/** a layer item for a spec: its data and its bitmap are kept in it, so every step that names it shares them */
export function rasterOf<T>(spec: RasterSpec<T>): Raster<T> {
  const counts = { computed: 0, coloured: 0, drawn: 0 };
  const data = lazyOf(() => {
    counts.computed += 1;
    return spec.compute();
  });
  let surface: Surface | null = null;
  let stamped: string | null = null;
  const bitmap = (): Surface | null => {
    const stamp = spec.stamp?.() ?? "";
    if (surface && stamped === stamp) return surface;
    // the data is worked out whether or not there is a canvas to show it on, so a page without one (a test) holds the same numbers a browser does
    const worked = data();
    surface ??= (spec.surface ?? canvasSurface)(spec.cols, spec.rows);
    if (!surface) return null;
    const cells = new Uint8ClampedArray(spec.cols * spec.rows * 4);
    spec.colour(worked, cells);
    surface.put(cells);
    stamped = stamp;
    counts.coloured += 1;
    return surface;
  };
  const item: CustomItem<RasterProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    under: true,
    draw: ({ pen, st }: Ctx, p: Record<RasterProps, number>) => {
      const made = bitmap();
      if (!made) return;
      const [left, right] = [Math.min(st.px(p.x0), st.px(p.x1)), Math.max(st.px(p.x0), st.px(p.x1))];
      const [top, bottom] = [Math.min(st.py(p.y0), st.py(p.y1)), Math.max(st.py(p.y0), st.py(p.y1))];
      // a context that cannot draw an image (a stub of a test page) is left alone
      if (typeof pen.ctx.drawImage !== "function") return;
      pen.ctx.imageSmoothingEnabled = spec.smooth === true;
      pen.ctx.drawImage(made.image, left, top, right - left, bottom - top);
      counts.drawn += 1;
    },
    // a layer is the ground the picture stands on: it declares its frame, a line a tie may cross and a label may stand over, and not its area
    marks: ({ st }: Ctx, p: Record<RasterProps, number>): Mark[] => [{ pts: [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1], [p.x0, p.y0]], r: half(st, 1), through: true }],
  };
  return { item, data, stats: () => ({ ...counts }) };
}

// every layer gets a number once, so the steps that name it share one item
const KEYS = new WeakMap<object, number>();
let keyed = 0;
const keyOf = (thing: object): number => {
  const known = KEYS.get(thing);
  if (known !== undefined) return known;
  keyed += 1;
  KEYS.set(thing, keyed);
  return keyed;
};

/**
 * the layer over a box. its data is asked for ahead of the reader (`need`); the item is the same on every step that names the layer, so it stays where the next
 * step has it too. its box is moved by an act or a cue like any item's
 */
export function layerOn<T>(s: Sheet, box: Box, raster: Raster<T>, o: Base = {}): string {
  s.need(raster.data);
  return s.use(`g_raster_${keyOf(raster)}`, raster.item, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 }, o);
}
