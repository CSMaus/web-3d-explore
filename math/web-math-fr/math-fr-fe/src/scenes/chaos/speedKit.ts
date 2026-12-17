import { dialItem } from "@/scenes/chaos/speedItems";
import { GLYPH } from "@/scenes/chaos/speedSpecs";
import { TEXT_SIZES, tieStop, unitPx, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { plain } from "@/scenes/stage/plain";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import { brakeSpeed, MOMENT } from "@/systems/derivative";

/**
 * the small parts the steps of the page on the derivative share and the shared builder does not know: the speedometer, a tie from a thing to a
 * text, the places of the two parts of a fraction in a formula, and a box split in two
 */

/** the titles of the axes of a graph of the way and of a graph of a speed */
export const TITLES = { vertical: "axis.path", time: "axis.time" } as const;

/** the label ids of the units written after a number on the picture: their texts stand in the file of the page, in each language */
export const UNIT_IDS = { m: "unit.m", s: "unit.s", ms: "unit.ms" } as const;

/** the approved text of a unit in the language of the page, asked for as a label so the check of the labels of a step sees it */
export function unitOf(s: Sheet, unit: keyof typeof UNIT_IDS): string {
  const id = UNIT_IDS[unit];
  s.book.words.add(id);
  s.words.add(id);
  return s.book.word(id);
}

// the speedometer: the share of the radius the highest number of its arc stands at (the sine of its angle), the least radius, the gap between its parts in stage units, and the ring of its numbers
const RISE = 0.95;
const LEAST_RADIUS = 3;
const GAP = 1;
// the gap that keeps the plates of two texts one above the other apart: two pads and a margin; the share of the area that the reading takes on a phone
export const PLATE_GAP = 1.8;
const READING_SHARE = 0.46;
const RING_LEAST = 3.4;
const RING_PX = 17;
// the gap between the end of a tie and the thing it starts from, in pixels
const TIE_START_PX = 6;

export type Speedo = { dial: string; reading: string; name: string; centre: Point; readingAt: Point; readingSize: { w: number; h: number } };

/** the text of the reading of the speedometer at the moment of the chapter */
export const readingText = (s: Sheet): string => `${plain(brakeSpeed(MOMENT))} ${unitOf(s, "ms")}`;

/**
 * the speedometer in an area: the dial with its needle at the speed of the moment, its name over it and the reading in the main size under it,
 * all in the middle of the area, as large as the area lets the dial be
 */
export function speedo(s: Sheet, area: Box, o: Base = {}): Speedo {
  const n = s.narrow;
  const [num, lab, main] = [unitsOf(n, TEXT_SIZES.number), unitsOf(n, TEXT_SIZES.label), unitsOf(n, TEXT_SIZES.main)];
  const ring = Math.max(RING_LEAST, unitsOf(n, RING_PX));
  // on a wide stage the reading stands under the dial; on a phone it stands at the left of it, and the dial in the right part of the area
  const dialArea: Box = n ? { ...area, x0: area.x0 + READING_SHARE * (area.x1 - area.x0) } : area;
  const [w, h] = [dialArea.x1 - dialArea.x0, area.y1 - area.y0];
  const below = n ? num / 2 + PLATE_GAP : main + GAP;
  const over = num / 2 + PLATE_GAP + lab;
  const r = Math.max(LEAST_RADIUS, Math.min(w / 2 - ring - num, (h - below - over) / RISE - ring));
  const total = below + RISE * (r + ring) + over;
  const base = area.y0 + (h - total) / 2 + below;
  const x = (dialArea.x0 + dialArea.x1) / 2;
  const dial = s.own("dial", dialItem, { x, y: base, r, v: brakeSpeed(MOMENT), kmh: 0 }, o);
  const readingAt: Point = n ? [area.x0 + (READING_SHARE * (area.x1 - area.x0)) / 2, base + (RISE * (r + ring)) / 2] : [x, base - GAP - main / 2];
  const reading = s.lit(readingAt[0], readingAt[1], readingText(s), { ...o, role: "reading", align: "center", tone: "two" });
  const name = s.label("speedo.name", x, base + RISE * (r + ring) + num / 2 + PLATE_GAP + lab / 2, { ...o, align: "center" });
  return { dial, reading, name, centre: [x, base], readingAt, readingSize: { w: (readingText(s).length * GLYPH * TEXT_SIZES.main) / 2, h: TEXT_SIZES.main / 2 } };
}

/** a tie from a point near a thing to a text that stops at the border of the text's box, with a small gap at the thing's end */
export function tieToText(s: Sheet, from: string, fromAt: Point, to: string, toAt: Point, half: { w: number; h: number }, o: Base & { weight?: number } = {}): string {
  const end = tieStop(s.narrow, toAt, fromAt, half);
  const [dx, dy] = [end[0] - fromAt[0], end[1] - fromAt[1]];
  const length = Math.hypot(dx, dy) || 1;
  const gap = TIE_START_PX / unitPx(s.narrow);
  return s.tie(from, [fromAt[0] + (dx / length) * gap, fromAt[1] + (dy / length) * gap], to, end, o);
}

// where the two parts of a fraction at the left of a formula stand, in heights of its text: the middle of the fraction from the left edge, and the numerator and the denominator from the middle of the formula
const FRACTION_LEFT = 0.7;
const FRACTION_RISE = 0.62;

/** the places of the numerator and the denominator of a fraction at the left of a formula that stands in a pose, for the ties that join them to what they stand for */
export function fractionOf(s: Sheet, formula: string): { top: Point; bottom: Point } {
  const [x, y, w] = [Number(s.pose[formula].x), Number(s.pose[formula].y), Number(s.pose[formula].w)];
  const em = unitsOf(s.narrow, TEXT_SIZES.main);
  const centre = x - w / 2 + FRACTION_LEFT * em;
  return { top: [centre, y + FRACTION_RISE * em], bottom: [centre, y - FRACTION_RISE * em] };
}

/** a box split in two: the top part is this tall, and the rest is under it */
export const splitDown = (box: Box, top: number): [Box, Box] => [{ ...box, y0: box.y1 - top }, { ...box, y1: box.y1 - top }];

/** the point a given distance from a point towards another */
export function towards(from: Point, to: Point, distance: number): Point {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  return [from[0] + (dx / length) * distance, from[1] + (dy / length) * distance];
}

/** about how wide, in stage units on this sheet's stage, a text of this kind is: the width of a glyph is a share of the height of the text */
export const widthOf = (s: Sheet, text: string, kind: keyof typeof TEXT_SIZES): number => (text.length * GLYPH * TEXT_SIZES[kind]) / unitPx(s.narrow);

// the gap between a thing and the text that names it, in pixels: wider than a dot, so the plate of the text never covers it
const NAME_GAP_PX = 10;

/** the gap between a thing and the text that names it, in stage units on this sheet's stage */
export const nameGap = (s: Sheet): number => unitsOf(s.narrow, NAME_GAP_PX);

/** the height in stage units of a text of this kind on this sheet's stage */
export const heightOf = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);
