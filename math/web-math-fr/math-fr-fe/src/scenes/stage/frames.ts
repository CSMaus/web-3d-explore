import { NARROW_STAGE } from "@/scenes/kit";
import { CAMERA_WIDE, COLUMNS_FROM, fieldSizes } from "@/scenes/stage/field";
import type { Point } from "@/scenes/stage/geometry";
import { CALC_PIXELS, TEXT_PIXELS } from "@/scenes/stage/type";

/**
 * where things stand in the field of a camera scene: a frame is a part of the field in percent, and these functions turn a frame and the
 * pixels of text into stage units on each stage. every chapter of the topic places its pictures through them
 */

/** a frame of the field in percent: `[x0, x1, y0, y1]`, x from the left and y from the top */
export type Frame = readonly [x0: number, x1: number, y0: number, y1: number];

/** the room around a plot that text takes, in pixels of the canvas: left, right, top, bottom */
export type Edge = { l: number; r: number; t: number; b: number };

/** the sizes of text in pixels that a frame keeps room for */
export type TextPx = { main: number; number: number; label: number; calc: number };

/** the sizes of the agreement, the same on both stages */
export const TEXT_SIZES: TextPx = { main: TEXT_PIXELS.main, number: TEXT_PIXELS.number, label: TEXT_PIXELS.label, calc: CALC_PIXELS };

const CANVASES = fieldSizes();
const wideCanvas = CANVASES.filter((c) => c.win >= COLUMNS_FROM)[0];
const narrowCanvas = CANVASES.filter((c) => c.win < COLUMNS_FROM)[0];

/**
 * the field of a step on each stage: the wide stage is the field itself, the narrow stage is the 1 to 1 field, 100 by 100 (`offset` is the left
 * edge of the field on its stage, 0 on both). `unit` is the pixels one stage unit comes to on the canvas the checks use
 */
export const FIELD = {
  wide: { offset: 0, w: CAMERA_WIDE.w, h: CAMERA_WIDE.h, unit: wideCanvas.w / CAMERA_WIDE.w },
  narrow: { offset: 0, w: NARROW_STAGE.w, h: NARROW_STAGE.h, unit: narrowCanvas.w / NARROW_STAGE.w },
};

const PERCENT = 100;
const LEAST_AREA = 1;
const NO_EDGE: Edge = { l: 0, r: 0, t: 0, b: 0 };
export const fieldOf = (narrow: boolean) => (narrow ? FIELD.narrow : FIELD.wide);

/** the pixels one stage unit is worth on a stage, and the stage units that this many pixels come to */
export const unitPx = (narrow: boolean): number => fieldOf(narrow).unit;
export const unitsOf = (narrow: boolean, px: number): number => px / fieldOf(narrow).unit;

/**
 * the centre and the size, in stage units, of a frame of the field with the room of its text taken off its sides: `edge` is in
 * pixels, because text does not grow with the scale of an item, so what is fitted is what is left; the centre is that of what is left
 */
export function frameArea(narrow: boolean, frame: Frame, edge: Edge = NO_EDGE): { x: number; y: number; w: number; h: number } {
  const f = fieldOf(narrow);
  const [l, r, t, b] = [edge.l, edge.r, edge.t, edge.b].map((px) => px / f.unit);
  const [cx, cy] = [f.offset + (f.w * (frame[0] + frame[1])) / (2 * PERCENT), f.h * (1 - (frame[2] + frame[3]) / (2 * PERCENT))];
  // a frame the room of its text leaves nothing of keeps a plot of a unit, so what is placed in it is never turned over or lost
  return { x: cx + (l - r) / 2, y: cy + (b - t) / 2, w: Math.max(LEAST_AREA, (f.w * (frame[1] - frame[0])) / PERCENT - l - r), h: Math.max(LEAST_AREA, (f.h * (frame[3] - frame[2])) / PERCENT - t - b) };
}

/** the box of a frame in stage units, y up from the bottom of the field */
export function frameBox(narrow: boolean, frame: Frame, edge: Edge = NO_EDGE): { x0: number; y0: number; x1: number; y1: number } {
  const a = frameArea(narrow, frame, edge);
  return { x0: a.x - a.w / 2, y0: a.y - a.h / 2, x1: a.x + a.w / 2, y1: a.y + a.h / 2 };
}

// what the numbers and axis names of a graph take around its plot, as the graph draws them: the side numbers stand SIDE_PX or SIDE_LEAST stage
// units left of the axis and are about a number and a tenth wide; the numbers of the time axis stand NUMBER_PX (or NUMBER_LEAST units) under it,
// a number high; the name of the vertical axis stands over the axis a gap above its top, a label high, and the name of the time axis a gap under those numbers
const SIDE_PX = 10;
const SIDE_LEAST = 1.6;
const NUMBER_PX = 22;
const NUMBER_LEAST = 3;
const NAME_GAP_PX = 4;
const TIME_GAP_PX = 12;
const SIDE_WIDTHS = 1.1;
const ROW_TEXTS = 2.4;
const ROW_LEAST_TEXTS = 1.5;
const CHAR_SHARE = 0.6;
const WIDEST_FLAT = 7;
const WIDEST_STEADY = 4;
const STEADY_COLS = 4;
const TIE_GAP_PX = 4;

/**
 * which text a graph keeps room for: the names of its axes and the numbers of its time axis; both are on by default. `timeTitle` is the title of
 * its time axis, which is on with the names; a graph that stands over another one with the same time axis keeps room for neither numbers nor title
 */
export type Need = { names?: boolean; times?: boolean; timeTitle?: boolean };

/**
 * the room the numbers and the axis names of a graph take around its plot, in pixels of a stage; `right` is the room at the right in number
 * heights. `need` takes the room of the names, or of the time numbers, away for a graph that does not show them. `text` is the sizes of the
 * page's text, those of the agreement unless a page that is not rebuilt gives its own
 */
export const graphEdge = (narrow: boolean, right = 0.6, need: Need = {}, text: TextPx = TEXT_SIZES): Edge => {
  const [names, times] = [need.names ?? true, need.times ?? true];
  const title = need.timeTitle ?? names;
  const unit = unitPx(narrow);
  const numbers = Math.max(NUMBER_PX, NUMBER_LEAST * unit) + text.number / 2;
  const [over, under] = [names ? NAME_GAP_PX + text.label : text.number / 2, times || title ? numbers : NUMBER_PX / 2];
  // the title of the time axis stands this far under the numbers, so its plate and the plates of the numbers do not meet
  return { l: Math.max(SIDE_PX, SIDE_LEAST * unit) + SIDE_WIDTHS * text.number, r: right * text.number, t: over, b: under + (title ? TIME_GAP_PX + text.label : 0) };
};

/** how far, in stage units, the title of the vertical axis stands over the top of a plot and the title of the time axis under its bottom: in the middle of the room `graphEdge` keeps for them */
export const titleSpots = (narrow: boolean, text: TextPx = TEXT_SIZES): { up: number; down: number } => {
  const edge = graphEdge(narrow, 0.6, {}, text);
  return { up: unitsOf(narrow, edge.t - text.label / 2), down: unitsOf(narrow, edge.b - text.label / 2) };
};

/** the plot area of a graph that fills a frame, with the room of its text kept clear */
export const plotIn = (narrow: boolean, frame: Frame, edge: Edge = graphEdge(narrow)): { x: number; y: number; w: number; h: number } => frameArea(narrow, frame, edge);

/**
 * the pose values of a table that fills a frame: the columns stand as far apart as the frame divides them, so the texts do not
 * meet on the narrow stage, and the rows no farther apart than a row of text asks. `cols` counts the column of the heads, `rows` the row of the heads
 */
export function tablePose(
  narrow: boolean,
  frame: Frame,
  cols = 3,
  rows = 4,
  widest = cols >= STEADY_COLS ? WIDEST_STEADY : WIDEST_FLAT,
  text: TextPx = TEXT_SIZES,
): { x: number; y: number; k: number; pitch: number; rowGap: number } {
  const a = frameArea(narrow, frame);
  const size = unitsOf(narrow, text.number);
  // rows never nearer than 1.5 text heights and columns never nearer than the widest cell (`widest` characters) and a text height: a frame too small
  // for that is outgrown, never overlapped
  return { x: a.x, y: a.y, k: 1, pitch: Math.max(a.w / cols, widest * CHAR_SHARE * size + size), rowGap: Math.max(ROW_LEAST_TEXTS * size, Math.min(a.h / rows, ROW_TEXTS * size)) };
}

/** the point where a tie from `from` stops at a text or shape of this half size in pixels (`half`) centred on `at`: on the border of its box, a small gap short of it, never inside */
export function tieStop(narrow: boolean, at: Point, from: Point, half: { w: number; h: number }, gap = TIE_GAP_PX): Point {
  const [dx, dy] = [from[0] - at[0], from[1] - at[1]];
  const length = Math.hypot(dx, dy);
  if (length === 0) return at;
  const [hw, hh] = [unitsOf(narrow, half.w + gap), unitsOf(narrow, half.h + gap)];
  const reach = Math.min(Math.abs(dx) > 0 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 0 ? hh / Math.abs(dy) : Infinity);
  return [at[0] + dx * reach, at[1] + dy * reach];
}
