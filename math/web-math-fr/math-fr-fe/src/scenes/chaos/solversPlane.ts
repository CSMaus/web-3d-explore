import { CIRCLE, along, circleAt, squareIn } from "@/scenes/chaos/solversKit";
import type { Plane } from "@/scenes/chaos/solversKit";
import { loopOf, placeIn, traceOf, walkerOf } from "@/scenes/chaos/solversParts";
import { TEXT_SIZES, graphEdge, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { numberOf, segmentOf } from "@/scenes/stage/items";
import { propsOf } from "@/scenes/stage/parts";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { TURN } from "@/systems/solvers";

/**
 * the plane of the state as a step names it: the axes with the titles, the loop of the exact answer, the paths of the methods, the arrows and pieces that are
 * lines of the shared builder, and the key that names the lines of a picture. a chapter step says which plane, in which box, and what stands on it
 */

// the places of the loop the anchor of its item stands at: a share of a turn
const LOOP_ANCHOR_AT = 0.62;
// the length of the strokes of an arrow head, in pixels, and the angle they leave the shaft at
const HEAD_PX = 11;
const HEAD_ANGLE = 0.5;
const ARROW_WEIGHT = 2;
// the key: the height of a row, the length of a sample of a line, the gap between a sample and its name and between two entries of a row, in pixels
// (a row is a label with the plate round it and the clear space two labels keep apart, which is more on a wide stage, where the plate is larger)
const ROW_PX = { wide: 54, narrow: 36 };
const SAMPLE_PX = 28;
const NAME_GAP_PX = 10;
const ENTRY_GAP_PX = 22;
const SAMPLE_DOT = 5;
const MARK_PX = 30;
const VALUE_PX = 24;
const SAMPLE_WEIGHT = 2;
// how wide a glyph of a label is, in heights of its text
const GLYPH = 0.6;
// the same for the place of a number after a name, where a name wider than the guess would meet the number
const VALUE_GLYPH = 0.7;
// the share of the field a plane takes on a wide stage (its width) and on a phone (its height); the rest is the panel of the step
const PLANE_SHARE = { wide: 0.46, narrow: 0.7 };
const PANEL_GAP = { wide: 90, narrow: 14 };

const made = new Map<string, unknown>();
/** the definition of an item that is told apart by its key: one definition for one look, whichever step asks for it */
function once<T>(key: string, make: () => T): T {
  if (!made.has(key)) made.set(key, make());
  return made.get(key) as T;
}

/** the field of a step in two: the area of the plane, and the panel for the formula, the key and the numbers (beside it on a wide stage, under it on a phone) */
export function splitOf(s: Sheet, phoneShare: number = PLANE_SHARE.narrow): { plane: Box; panel: Box } {
  const [f, n] = [s.lay.full, s.narrow];
  const gap = unitsOf(n, n ? PANEL_GAP.narrow : PANEL_GAP.wide);
  if (n) {
    const cut = f.y1 - phoneShare * (f.y1 - f.y0);
    return { plane: { ...f, y0: cut }, panel: { ...f, y1: cut - gap } };
  }
  const cut = f.x0 + PLANE_SHARE.wide * (f.x1 - f.x0);
  return { plane: { ...f, x1: cut }, panel: { ...f, x0: cut + gap } };
}

/** the square plot of a plane in an area of the field, with the room its numbers and titles take left round it */
export function plotOf(s: Sheet, area: Box): Box {
  const [e, n] = [graphEdge(s.narrow), s.narrow];
  return squareIn({ x0: area.x0 + unitsOf(n, e.l), x1: area.x1 - unitsOf(n, e.r), y0: area.y0 + unitsOf(n, e.b), y1: area.y1 - unitsOf(n, e.t) });
}

/** the axes of the plane in a box, with the titles of the two axes */
export function axesIn(s: Sheet, box: Box, plane: Plane, o: Base = {}): string {
  return s.graph(box, plane.spec, { vertical: "axis.speed", time: "axis.place", ...o });
}

/** the loop of the exact answer on a plane */
export function loopIn(s: Sheet, box: Box, plane: Plane, o: Base = {}): string {
  const at = placeIn(box, plane.spec, circleAt(TURN * LOOP_ANCHOR_AT));
  return s.own(`loop_${plane.key}`, once(`loop_${plane.key}`, () => loopOf(plane.spec, CIRCLE)), { ...propsOf(box), x: at[0], y: at[1] }, o);
}

/** a path of a method on a plane, drawn up to `n` pieces */
export function traceIn(
  s: Sheet,
  box: Box,
  plane: Plane,
  path: { key: string; pts: Point[] },
  look: { tone: Tone; weight: number; dots?: boolean },
  n: number,
  o: Base = {},
): string {
  const id = `trace_${plane.key}_${path.key}_${look.tone}${look.weight}${look.dots ? "d" : ""}`;
  return s.own(id, once(id, () => traceOf(plane.spec, path.pts, look.tone, look.weight, { dots: look.dots })), { ...propsOf(box), x: 0, y: 0, n }, o);
}

/**
 * the dot that goes round on a plane: its item, and where it stands on the stage, read from the drawn picture. the page sets its place with a link, so
 * everything that stands at the dot follows it
 */
export function walkerIn(s: Sheet, box: Box, plane: Plane, path: { key: string; at: (turn: number) => Point }, o: Base = {}): { name: string; stand: (read: Read<Items>) => Point } {
  const def = once(`walker_${plane.key}_${path.key}`, () => walkerOf(plane.spec, path.at));
  const name = s.own(`walker_${plane.key}_${path.key}`, def, { ...propsOf(box), turn: 0, x: 0, y: 0 }, { ...o, solo: true });
  const stand = (read: Read<Items>): Point => def.stand((prop) => read.value(name, prop));
  s.link(name, "x", (read) => stand(read)[0]);
  s.link(name, "y", (read) => stand(read)[1]);
  return { name, stand };
}

type Line = { weight?: number } & Base;
/** a line of a state to a state on a plane; with `off` it is the item of an act, which brings it in and moves it */
export function lineIn(s: Sheet, box: Box, plane: Plane, from: Point, to: Point, o: Line = {}): string {
  const [a, b] = [placeIn(box, plane.spec, from), placeIn(box, plane.spec, to)];
  return line(s, [a[0], a[1], b[0], b[1]], o);
}

/** a line of the stage; with `off` it is made as an item of its own that an act or a link sets, which the shared builder's lines are not */
function line(s: Sheet, at: [number, number, number, number], o: Line): string {
  if (!o.off) return s.seg(at[0], at[1], at[2], at[3], o);
  const [tone, weight] = [o.tone ?? "ink", o.weight ?? 1];
  const look = `act_${tone}${weight}`;
  return s.own(look, once(look, () => segmentOf(ROLE_TONES[tone], weight)), { x0: at[0], y0: at[1], x1: at[2], y1: at[3], draw: 1 }, o);
}

/** the places of the three lines of an arrow from a state along a direction for some length in states: the shaft and the two strokes of its head */
export function arrowAt(narrow: boolean, box: Box, plane: Plane, from: Point, dir: Point, length: number): [number, number, number, number][] {
  const [a, b] = [placeIn(box, plane.spec, from), placeIn(box, plane.spec, along(from, dir, length))];
  const [angle, head] = [Math.atan2(b[1] - a[1], b[0] - a[0]), unitsOf(narrow, HEAD_PX)];
  const strokes = [-1, 1].map((side): [number, number, number, number] => {
    const t = angle + Math.PI + side * HEAD_ANGLE;
    return [b[0], b[1], b[0] + Math.cos(t) * head, b[1] + Math.sin(t) * head];
  });
  return [[a[0], a[1], b[0], b[1]], ...strokes];
}

/** an arrow from a state along a direction: three lines, named in the order the places of `arrowAt` are */
export function arrowIn(s: Sheet, box: Box, plane: Plane, from: Point, dir: Point, length: number, o: Line = {}): string[] {
  return arrowAt(s.narrow, box, plane, from, dir, length).map((at) => line(s, at, { weight: ARROW_WEIGHT, ...o }));
}

/** the pose of an arrow's three lines at places given */
export const arrowPose = (names: string[], places: [number, number, number, number][], extra: Record<string, number> = {}): Record<string, object> =>
  Object.fromEntries(names.map((name, i) => [name, { x0: places[i][0], y0: places[i][1], x1: places[i][2], y1: places[i][3], ...extra }]));

/**
 * one line of the key: the sample of a line or of a dot (not with `plain`), and the id of its name; a `mark` is a digit that stands at its line on the picture, and
 * stands before the sample; a `value` is a number that stands after the name
 */
export type Entry = { id: string; tone: Tone; weight?: number; dot?: boolean; mark?: string; plain?: boolean; value?: number };

/** the height of a row of the key in pixels on a stage, and in stage units: the rows of every panel of the page are this tall */
export const rowPx = (s: Sheet): number => (s.narrow ? ROW_PX.narrow : ROW_PX.wide);
export const rowHeight = (s: Sheet): number => unitsOf(s.narrow, rowPx(s));

/** how wide an entry of the key is, in pixels: its mark, its sample, its name and its number */
function entryPx(s: Sheet, e: Entry): number {
  const name = s.book.word(e.id).length * GLYPH * TEXT_SIZES.label;
  const shown = e.value === undefined ? 0 : (VALUE_GLYPH - GLYPH) * s.book.word(e.id).length * TEXT_SIZES.label + NAME_GAP_PX + VALUE_PX;
  return (e.mark ? MARK_PX : 0) + (e.plain ? 0 : SAMPLE_PX + NAME_GAP_PX) + name + shown;
}

/** where each entry of the key stands: the entries run along a row and break to the next row when one would not fit the width (in stage units) */
function rowsOf(s: Sheet, width: number, entries: Entry[]): { x: number; row: number }[] {
  const px = (value: number): number => unitsOf(s.narrow, value);
  let [x, row] = [0, 0];
  return entries.map((e) => {
    const room = px(entryPx(s, e));
    if (x > 0 && x + room > width) [x, row] = [0, row + 1];
    const at = { x, row };
    x += room + px(ENTRY_GAP_PX);
    return at;
  });
}

/** the room a key takes in an area of this width, in stage units: the rows its entries break into, a row tall each */
export function keyHeight(s: Sheet, width: number, entries: Entry[]): number {
  const places = rowsOf(s, width, entries);
  return rowHeight(s) * (Math.max(...places.map((p) => p.row)) + 1);
}

/**
 * the key of the lines of a picture: a sample of each beside its name, in an area, in rows from its top. it is how the loop and the paths are named, since a name
 * beside a line has no clear place on a plane that is crossed by its axes. `hide` leaves the whole key out on a phone
 */
export function keyIn(s: Sheet, area: Box, entries: Entry[], o: { hide?: boolean } = {}): string[] {
  const px = (value: number): number => unitsOf(s.narrow, value);
  const row = rowHeight(s);
  const names: string[] = [];
  const keep = { hide: o.hide };
  rowsOf(s, area.x1 - area.x0, entries).forEach((place, i) => {
    const e = entries[i];
    const [x, y] = [area.x0 + place.x, area.y1 - row / 2 - place.row * row];
    let at = x;
    if (e.mark) {
      names.push(s.lit(at, y, e.mark, { tone: "ink", ...keep }));
      at += px(MARK_PX);
    }
    if (!e.plain) {
      names.push(e.dot ? s.dot(at + px(SAMPLE_PX) / 2, y, { tone: e.tone, size: SAMPLE_DOT, trail: 0, ...keep }) : s.seg(at, y, at + px(SAMPLE_PX), y, { tone: e.tone, weight: e.weight ?? SAMPLE_WEIGHT, ...keep }));
      at += px(SAMPLE_PX + NAME_GAP_PX);
    }
    names.push(s.label(e.id, at, y, { tone: "ink", ...keep }));
    if (e.value !== undefined) names.push(s.num(at + px(s.book.word(e.id).length * VALUE_GLYPH * TEXT_SIZES.label + NAME_GAP_PX), y, e.value, { tone: "ink", align: "left", digits: 0, ...keep }));
  });
  return names;
}

/** a number whose text is made by `format` from its value, such as an error in powers of ten or a calculation: a number of its own kind, at a place */
export function figureIn(s: Sheet, key: string, format: (value: number) => string, at: Point, value: number, o: Base & { align?: CanvasTextAlign } = {}): string {
  const [tone, align] = [o.tone ?? "ink", o.align ?? "center"];
  const look = `figure_${key}_${tone}${align}`;
  return s.own(look, once(look, () => numberOf(ROLE_TONES[tone], align, format)), { x: at[0], y: at[1], value }, o);
}
