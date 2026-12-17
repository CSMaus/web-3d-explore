import { noteItem } from "@/scenes/chaos/lorenzDraw";
import { spaceItem } from "@/scenes/chaos/lorenzItems";
import type { SpaceProp } from "@/scenes/chaos/lorenzItems";
import { word } from "@/scenes/chaos/lorenzText";
import { TEXT_SIZES, frameBox, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { CustomItem } from "@/scenes/stage/types";
import { DT, STRONG, axesOf, pathOf, screenOf } from "@/systems/lorenzStory";

// the width of a glyph of a label in heights of its text, with room for the spacing of its face
const GLYPH_WIDTH = 0.68;

/**
 * the small helpers the steps of the page share: a box of the field by frames of each stage, the place inside a box, the space of states as an item of a step,
 * and a name or a number set at a point as an item of the scene
 */

/** the box of a frame of the field on the stage of a sheet: the wide frame on a wide stage, the narrow one on a phone */
export const zone = (s: Sheet, wide: Frame, narrow: Frame): Box => frameBox(s.narrow, s.narrow ? narrow : wide);

/** a value for the wide stage and one for the narrow */
export const onStage = <T>(s: Sheet, wide: T, narrow: T): T => (s.narrow ? narrow : wide);

/** the height of a line of text of a kind, in stage units on the stage of a sheet */
export const heightOf = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);

/** the point of a box at shares of its width and height, the height counted from its bottom */
export const spot = (b: Box, across: number, up: number): Point => [b.x0 + across * (b.x1 - b.x0), b.y0 + up * (b.y1 - b.y0)];

/** the middle of a box */
export const middle = (b: Box): Point => spot(b, 0.5, 0.5);

/** a box inside another one, by shares of its width and height, the height counted from its bottom */
export const within = (b: Box, x0: number, x1: number, y0: number, y1: number): Box => {
  const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
  return { x0: b.x0 + x0 * w, x1: b.x0 + x1 * w, y0: b.y0 + y0 * h, y1: b.y0 + y1 * h };
};

const NOTES = new Map<string, CustomItem<"x" | "y">>();
/** a name at a point as an item of the scene: the same look is the same definition */
export function note(s: Sheet, key: string, text: () => string, tone: Tone, align: CanvasTextAlign, x: number, y: number, o: Base = {}): string {
  const look = `note_${key}_${tone}_${align}`;
  if (!NOTES.has(look)) NOTES.set(look, noteItem(text, tone, align));
  return s.own(look, NOTES.get(look) as CustomItem<"x" | "y">, { x, y }, o);
}

/** a word of the table of labels as a name at a point, in a picture where a label would stand on the picture in space */
export const say = (s: Sheet, id: string, tone: Tone, align: CanvasTextAlign, x: number, y: number, o: Base = {}): string => {
  s.book.words.add(id);
  return note(s, id, () => word(id), tone, align, x, y, o);
};

// the picture in space is drawn by the canvas under the stage, so no check sees it: a name that stands on it is kept off it by the points the page itself works out
// the path is taken every this many steps, and each axis in this many points
const TRACE_STEP = 4;
const AXIS_POINTS = 12;
// the room a name keeps round its text, in heights of its text, and the rings of places tried round the place wanted: this many in all, each a half height farther, at this many angles
const CLEAR_PAD = 0.3;
const RINGS = 40;
const RING_STEP = 0.5;
const ANGLES = 16;

const traces = new Map<string, Point[]>();
/** where the points of the three axes and of the first path, up to a time, stand on the stage when the picture is drawn in a box of it */
export function traceOf(box: Box, upTo: number): Point[] {
  const key = `${box.x0} ${box.y0} ${box.x1} ${box.y1} ${upTo}`;
  const known = traces.get(key);
  if (known) return known;
  const out: Point[] = [];
  for (const axis of axesOf(STRONG)) {
    const [from, to] = [[axis.xs[0], axis.xs[1], axis.xs[2]], [axis.xs[3], axis.xs[4], axis.xs[5]]];
    for (let i = 0; i <= AXIS_POINTS; i += 1) out.push(screenOf(from.map((v, d) => v + ((to[d] - v) * i) / AXIS_POINTS), box));
  }
  const path = pathOf(STRONG, 0);
  const last = Math.min(path.count - 1, Math.floor(upTo / DT));
  for (let k = 0; k <= last; k += TRACE_STEP) out.push(screenOf([path.xs[k * 3], path.xs[k * 3 + 1], path.xs[k * 3 + 2]], box));
  traces.set(key, out);
  return out;
}

/**
 * the place nearest to the one wanted where a text of this size, centred there, stands inside a box and clear of every point and of every box given: the place
 * wanted when it is clear, else the nearest clear place on rings round it
 */
export function clearSpot(want: Point, size: { w: number; h: number }, frame: Box, hits: readonly Point[], boxes: readonly Box[] = []): Point {
  const pad = size.h * CLEAR_PAD;
  const [rx, ry] = [size.w / 2 + pad, size.h / 2 + pad];
  const clear = ([x, y]: Point): boolean =>
    x - rx >= frame.x0 &&
    x + rx <= frame.x1 &&
    y - ry >= frame.y0 &&
    y + ry <= frame.y1 &&
    !hits.some(([hx, hy]) => Math.abs(hx - x) < rx && Math.abs(hy - y) < ry) &&
    !boxes.some((b) => x + rx > b.x0 && x - rx < b.x1 && y + ry > b.y0 && y - ry < b.y1);
  if (clear(want)) return want;
  for (let ring = 1; ring <= RINGS; ring += 1) {
    const reach = ring * RING_STEP * size.h;
    for (let a = 0; a < ANGLES; a += 1) {
      const angle = (2 * Math.PI * a) / ANGLES;
      const at: Point = [want[0] + Math.cos(angle) * reach, want[1] + Math.sin(angle) * reach];
      if (clear(at)) return at;
    }
  }
  return want;
}

/** the box a text of this size takes when it is centred at a point */
export const boxAround = ([x, y]: Point, size: { w: number; h: number }): Box => ({ x0: x - size.w / 2, y0: y - size.h / 2, x1: x + size.w / 2, y1: y + size.h / 2 });

/** the width a text of a kind takes in stage units on the stage of a sheet, from the characters in it (a label is set in a wide face) */
export const widthOf = (s: Sheet, text: string, kind: keyof typeof TEXT_SIZES = "label"): number => text.length * GLYPH_WIDTH * heightOf(s, kind);

/** the space of states as the item of a step: its box on the stage and its own values, the same item on every step that shows it */
export function spaceOn(s: Sheet, box: Box, own: Partial<Record<SpaceProp, number>> = {}, o: Base = {}): string {
  return s.use("space", spaceItem, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, heat: STRONG, ...own }, o);
}
