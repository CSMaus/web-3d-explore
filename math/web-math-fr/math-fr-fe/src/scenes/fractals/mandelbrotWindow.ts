import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { canvasSurface } from "@/scenes/stage/raster";
import type { Surface } from "@/scenes/stage/raster";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { paintField, shadeAt, siteLook } from "@/systems/escape";
import type { Field } from "@/systems/escape";

/**
 * windows of the plane of values of c as pictures under the items of a step, for the enlargements and the strips of the second half of the chapter on the Mandelbrot set.
 * a window is a centre, a width and the steps its points are followed for; the picture of one is a grid of shades worked out in slices of a few milliseconds, one after another
 * in the background, so the page stays responsive on a phone while the next enlargement is counted, and it is painted with the palette of the site once, when its last row is done.
 * while a window is being counted the item draws the picture that is finished and nearest, stretched over the new window: the reader sees the last frame larger, never a hole.
 * a window the item has not been given as a level (the frame of an enlargement on its way from one level to the next) is never counted: it shows the stretched picture
 */

/** a window the item can show: the centre, the width, the rows of its grid (its height follows the shape of the box it is drawn in), and the most steps tried for a point */
export type Level = { x: number; y: number; w: number; rows: number; most: number };

export type Picture = {
  level: Level;
  cols: number;
  /** the shades, row 0 at the top as an image is: -1 where the orbit stays */
  shade: Float32Array;
  /** the rows worked out so far */
  done: number;
  surface: Surface | null;
  /** the palette the surface was painted with */
  stamp: string;
};

/** the time one slice of the work takes, in milliseconds */
export const SLICE_MS = 8;

const KEPT = new Map<string, Picture>();

const keyOf = (level: Level, cols: number): string => [level.x, level.y, level.w, level.rows, level.most, cols].map((v) => v.toPrecision(12)).join("|");

/** the picture of a window: the same one for the same window, worked out once and kept */
export function pictureOf(level: Level, cols: number): Picture {
  const key = keyOf(level, cols);
  const known = KEPT.get(key);
  if (known) return known;
  const made: Picture = { level, cols, shade: new Float32Array(cols * level.rows), done: 0, surface: null, stamp: "" };
  KEPT.set(key, made);
  return made;
}

export const finished = (picture: Picture): boolean => picture.done >= picture.level.rows;

/** the shades of the rows from `done` on, until `until` (a time in milliseconds on the clock of the page) or the last row; the work of one slice */
export function work(picture: Picture, until: number, now: () => number = () => performance.now()): void {
  const { level, cols, shade } = picture;
  const high = (level.w * level.rows) / cols;
  while (!finished(picture) && now() < until) {
    const j = picture.done;
    const y = level.y + (0.5 - (j + 0.5) / level.rows) * high;
    for (let i = 0; i < cols; i += 1) shade[j * cols + i] = shadeAt(0, 0, level.x + ((i + 0.5) / cols - 0.5) * level.w, y, level.most);
    picture.done += 1;
  }
}

/** the whole picture counted at once: for a test, and for the page when a window is needed this moment and nothing finished can stand for it */
export function workAll(picture: Picture): void {
  work(picture, Infinity);
}

/** the shades of a finished picture as the field the palette paints */
export const fieldOf = (picture: Picture): Field => ({ cols: picture.cols, rows: picture.level.rows, view: { x: picture.level.x, y: picture.level.y, w: picture.level.w }, shade: picture.shade });

/** the bitmap of a finished picture, painted with the palette of the site, again only when the palette changes; none while the picture is not finished or the page has no canvas */
export function surfaceOf(picture: Picture): Surface | null {
  if (!finished(picture)) return null;
  const look = siteLook();
  if (picture.surface && picture.stamp === look.id) return picture.surface;
  picture.surface ??= canvasSurface(picture.cols, picture.level.rows);
  if (!picture.surface) return null;
  const cells = new Uint8ClampedArray(picture.cols * picture.level.rows * 4);
  paintField(fieldOf(picture), look, cells);
  picture.surface.put(cells);
  picture.stamp = look.id;
  return picture.surface;
}

// --- the work in the background ---

const QUEUE: Picture[] = [];
let running = false;

/** whether this page can show a bitmap at all: a page with no canvas (a test) works nothing out in the background */
const canShow = (): boolean => typeof document !== "undefined" && typeof ImageData === "function" && typeof setTimeout === "function";

/** tells the page that a picture is finished, so the canvas draws it: the plots repaint on this event whether or not the clock runs */
function announce(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("retone"));
}

function slice(): void {
  const next = QUEUE[0];
  if (!next) {
    running = false;
    return;
  }
  work(next, performance.now() + SLICE_MS);
  if (finished(next)) {
    QUEUE.shift();
    announce();
  }
  setTimeout(slice, 0);
}

/** asks for a picture to be worked out in the background; `first` puts it ahead of the others, for the window the reader is looking at */
export function ensure(picture: Picture, first = false): void {
  if (finished(picture) || !canShow()) return;
  const at = QUEUE.indexOf(picture);
  if (at >= 0 && !first) return;
  if (at >= 0) QUEUE.splice(at, 1);
  if (first) QUEUE.unshift(picture);
  else QUEUE.push(picture);
  if (!running) {
    running = true;
    setTimeout(slice, 0);
  }
}

// --- the item ---

export type WindowProps = "x0" | "y0" | "x1" | "y1" | "vx" | "vy" | "vw";

const SAME_WINDOW = 1e-6;

/** the level a window of the item stands at, or -1 when it stands at none (it is on its way from one to another) */
export function levelAt(levels: readonly Level[], p: Record<"vx" | "vy" | "vw", number>): number {
  return levels.findIndex((l) => Math.abs(l.w - p.vw) <= SAME_WINDOW * l.w && Math.abs(l.x - p.vx) <= SAME_WINDOW * l.w && Math.abs(l.y - p.vy) <= SAME_WINDOW * l.w);
}

export type Windowed = {
  item: CustomItem<WindowProps>;
  /** the pictures of every level, asked for in the background: what a step names a step ahead (`sheet.need`) */
  warm: () => void;
  /** the picture of each level */
  pictures: Picture[];
};

/** the world rectangle a picture holds: from its left to its right and from its bottom to its top, in numbers of the plane */
const holds = (picture: Picture): { x0: number; x1: number; y0: number; y1: number } => {
  const { x, y, w, rows } = picture.level;
  const h = (w * rows) / picture.cols;
  return { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 };
};

/**
 * an item that shows the plane of values of c through the windows `levels`, each a picture of `cols` columns. its pose gives the box it fills (`x0` to `y1`, y up) and the
 * window it shows (`vx`, `vy`, `vw`); where that is a level its picture is drawn, and where the picture is not yet counted or the window is between two levels the finished
 * picture that covers the window best is drawn stretched to it
 */
export function windowItem(levels: readonly Level[], cols: number): Windowed {
  const pictures = levels.map((level) => pictureOf(level, cols));
  const shown: { last: Picture | null } = { last: null };
  const finishedOnes = (): { picture: Picture; surface: Surface }[] =>
    pictures.flatMap((picture) => {
      const surface = surfaceOf(picture);
      return surface ? [{ picture, surface }] : [];
    });
  const item: CustomItem<WindowProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "vx", "vy", "vw"],
    under: true,
    draw: ({ pen, st }: Ctx, p: Record<WindowProps, number>) => {
      if (typeof pen.ctx.drawImage !== "function") return;
      const k = levelAt(levels, p);
      if (k >= 0) ensure(pictures[k], true);
      const [left, right] = [Math.min(st.px(p.x0), st.px(p.x1)), Math.max(st.px(p.x0), st.px(p.x1))];
      const [top, bottom] = [Math.min(st.py(p.y0), st.py(p.y1)), Math.max(st.py(p.y0), st.py(p.y1))];
      pen.ctx.imageSmoothingEnabled = true;
      const exact = k >= 0 ? surfaceOf(pictures[k]) : null;
      if (exact) {
        shown.last = pictures[k];
        pen.ctx.drawImage(exact.image, left, top, right - left, bottom - top);
        return;
      }
      // the window is being counted, or is between two levels: the finished picture that covers it with the least to spare, else the one shown last, else any
      const height = (p.vw * (p.y1 - p.y0)) / (p.x1 - p.x0);
      const want = { x0: p.vx - p.vw / 2, x1: p.vx + p.vw / 2, y0: p.vy - height / 2, y1: p.vy + height / 2 };
      const ready = finishedOnes();
      const covers = ready.filter(({ picture }) => {
        const r = holds(picture);
        return r.x0 <= want.x0 + SAME_WINDOW && r.x1 >= want.x1 - SAME_WINDOW && r.y0 <= want.y0 + SAME_WINDOW && r.y1 >= want.y1 - SAME_WINDOW;
      });
      const base = covers.sort((a, b) => a.picture.level.w - b.picture.level.w)[0] ?? ready.find(({ picture }) => picture === shown.last) ?? ready[0];
      if (!base) return;
      const r = holds(base.picture);
      const cut = { x0: Math.max(want.x0, r.x0), x1: Math.min(want.x1, r.x1), y0: Math.max(want.y0, r.y0), y1: Math.min(want.y1, r.y1) };
      if (cut.x1 <= cut.x0 || cut.y1 <= cut.y0) return;
      const [w, h] = [r.x1 - r.x0, r.y1 - r.y0];
      const [cols, rows] = [base.picture.cols, base.picture.level.rows];
      // the part of the image that lies in the window, in pixels of the image (row 0 at the top), and where it goes on the canvas
      const [sx, sw] = [((cut.x0 - r.x0) / w) * cols, ((cut.x1 - cut.x0) / w) * cols];
      const [sy, sh] = [((r.y1 - cut.y1) / h) * rows, ((cut.y1 - cut.y0) / h) * rows];
      const across = (x: number): number => left + ((x - want.x0) / (want.x1 - want.x0)) * (right - left);
      const down = (y: number): number => bottom - ((y - want.y0) / (want.y1 - want.y0)) * (bottom - top);
      pen.ctx.drawImage(base.surface.image, sx, sy, sw, sh, across(cut.x0), down(cut.y1), across(cut.x1) - across(cut.x0), down(cut.y0) - down(cut.y1));
    },
    // a picture is the ground the picture stands on: it declares its frame, a line a tie may cross and a label may not stand on, and not its area
    marks: ({ st }: Ctx, p: Record<WindowProps, number>): Mark[] => [{ pts: [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1], [p.x0, p.y0]], r: half(st, 1), through: true }],
  };
  return { item, warm: () => pictures.forEach((picture) => ensure(picture)), pictures };
}
