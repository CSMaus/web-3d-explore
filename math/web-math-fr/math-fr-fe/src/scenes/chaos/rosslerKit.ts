import type { Zone } from "@/scenes/chaos/rosslerView";
import type { Point } from "@/scenes/stage/geometry";
import { frameBox, graphEdge, titleSpots, unitsOf, TEXT_SIZES } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { plain } from "@/scenes/stage/plain";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import { throwSpan } from "@/systems/rosslerRun";

/**
 * what the steps of the page on stretching and folding share: the times of the steps, the ranges of the graphs, and the boxes of the pictures on the
 * wide stage and on a phone. the sizes of text, the colours of the roles and the places of labels are the shared builder's
 */

// the clock of each step in seconds from its entry: the first cue comes after everything of the step before has gone out
export const BEGIN = ENTER_AFTER + 0.4;
export const TRAIL_OVER = 5;
export const PEAKS_OVER = 6;
export const STRETCH_OVER = 4;
export const DOUGH_OVER = 6;
export const HUMP_OVER = 9;
export const MARK_OVER = 1;
export const TAFFY_OVER = 8;
// the machine rests in the middle of its fourth fold, with the band standing in two layers, so the last picture shows the folding as well as the stretching
export const TAFFY_END = 3.8;
// the span of the path the first steps follow
export const SPAN = throwSpan();
// the share of the span before the throw at which the spiral is named, in time units
export const SPIRAL_BACK = 5;
// the time the chart of x covers, the peak heights listed, and the number of peaks marked on a line
export const WINDOW = 45;
export const HEIGHT_N = 6;
export const MARKS_N = 12;
// the slider of the setting c on the step that turns it: its range and where it starts
export const KNOB = { min: 2, max: 6, step: 0.1, start: 2 };
// the time the top view of the knob step goes round in, and the time it covers
export const TOP_SECONDS = 15;
export const TOP_SPAN = 45;

// the time after the row's start at which the step stretch ends: the row has been thrown up and let down once and has gone round again, so it lies folded
export const STRETCH_END = 14;

/** the chart of x against time: x runs from -9 to 11.4 at the chaotic setting, and the heights written over the first peaks need room over them */
export const X_SPEC: AxesSpec = { xMax: WINDOW, yMin: -10, yMax: 27, xTicks: [10, 20, 30, 40], yTicks: [-10, 0, 10, 20], xNumbers: false };
/** the range of the strips of heights: the peaks of x stand between 3.7 and 11.4 at the four settings, so the strip is as tall as that and two heights 0.5 apart stand apart */
export const STRIP_SPEC: AxesSpec = { xMax: 1, yMin: 3, yMax: 12, xTicks: [], yTicks: [] };
/** the plot of each peak against the next one: both run from 0 to 12 */
export const HUMP_SPEC: AxesSpec = { xMax: 12, yMin: 0, yMax: 12, xTicks: [4, 8, 12], yTicks: [4, 8, 12] };

/** the frames of the field of the pictures, in percent: the chart with a strip beside it and the space over a small picture, wide and on a phone */
// `chartC` and `sideC` are the same on a wide stage; on a phone the chart of the steps that choose a setting is as tall as a third of the picture, and the path under it as large as is left
const FRAMES = {
  wide: { chart: [4, 62, 12, 90], side: [64, 98, 6, 94], chartC: [4, 62, 12, 90], sideC: [64, 98, 6, 94] },
  narrow: { chart: [4, 96, 13, 64], side: [4, 96, 68, 99], chartC: [4, 96, 8, 66], sideC: [4, 96, 67, 100] },
} as const satisfies Record<string, Record<string, Frame>>;

const framesOf = (narrow: boolean) => (narrow ? FRAMES.narrow : FRAMES.wide);

/** the box of a graph in its frame, with the room its numbers and titles take left out */
export const plotOf = (s: Sheet, frame: keyof (typeof FRAMES)["wide"]): Box => frameBox(s.narrow, framesOf(s.narrow)[frame], graphEdge(s.narrow));

/** the box of a frame as it stands, for a picture that has no numbers round it */
export const boxOf = (s: Sheet, frame: keyof (typeof FRAMES)["wide"]): Zone => frameBox(s.narrow, framesOf(s.narrow)[frame]);

/** how wide a strip of heights is, the gap between a chart and its strips, and the room the heading of a strip takes over it, in stage units on a wide stage and on a phone */
const STRIP = { wide: 4, narrow: 6 };
const STRIP_GAP = { wide: 4, narrow: 4 };
// on a phone two strips stand this far apart from each other at least, so the two settings written over them do not meet: the gap grows for the second
const STRIP_GAP_TWO_NARROW = 8;

/** the chart of a step and its strips: the chart's plot, narrowed by the room of `count` strips, and the box of each strip at the height of the plot */
export function chartWithStrips(s: Sheet, count: number): { chart: Box; strips: Box[] } {
  const plot = plotOf(s, "chartC");
  const [width, gap] = s.narrow ? [STRIP.narrow, count > 1 ? STRIP_GAP_TWO_NARROW : STRIP_GAP.narrow] : [STRIP.wide, STRIP_GAP.wide];
  const room = count * (width + gap);
  const strips = Array.from({ length: count }, (_, i): Box => ({ x0: plot.x1 - room + gap + i * (width + gap), x1: plot.x1 - room + gap + i * (width + gap) + width, y0: plot.y0, y1: plot.y1 }));
  return { chart: { ...plot, x1: plot.x1 - room }, strips };
}

/** the height at which the title of the vertical axis of a graph stands, over its plot */
export const titleOver = (s: Sheet, box: Box): number => box.y1 + titleSpots(s.narrow).up;

// how far under the bottom of a plot the numbers of its time axis stand, in pixels: just under the plot's edge, so that the title of the axis, which stands lower,
// is clear of the last of them
const NUMBERS_UNDER_PX = 12;
// how far lower than the shared graph's place, in stage units, the title of the time axis stands on a wide stage
const TITLE_DROP = 1.5;

/**
 * the numbers of the time axis of a graph whose axis runs through the middle of the plot, set under the plot instead, so that no curve lies on them: the graph is
 * drawn with `xNumbers: false` and these stand where the room of its numbers is
 */
export function timeNumbers(s: Sheet, box: Box, spec: AxesSpec): void {
  const y = box.y0 - unitsOf(s.narrow, NUMBERS_UNDER_PX);
  for (const t of spec.xTicks) s.lit(mapIn(box, spec, t, 0)[0], y, plain(t), { tone: "muted", align: "center" });
}

/** the titles of the two axes of a graph, each a letter of the notation, at the places the shared graph puts its titles at */
export function axisLetters(s: Sheet, box: Box, vertical: string, across: string): void {
  const spots = titleSpots(s.narrow);
  s.lit(box.x0 + 1.5, box.y1 + spots.up, vertical, { tone: "muted", align: "left" });
  // on a wide stage the title of the time axis stands a little lower than the shared graph puts it, clear of the last number of the axis that stands near it
  s.lit(box.x1, box.y0 - spots.down - (s.narrow ? 0 : TITLE_DROP), across, { tone: "muted", align: "right" });
}

/** the height in stage units of a text of this kind on this sheet's stage */
export const heightOf = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);

/** the width in stage units of a text of this many characters: about a glyph is this share of its height */
const GLYPH = 0.6;
export const widthOf = (s: Sheet, chars: number, kind: keyof typeof TEXT_SIZES): number => chars * GLYPH * heightOf(s, kind);

// the search for a clear place for a name: the distances from the point it names, in stage units, and the directions it tries at each
const NEAR = { from: 2.5, to: 40, step: 1.5 };
const TURNS = 24;
// the clear space kept round the plate of a name, and the room a plate takes beyond its text, in stage units
const CLEAR = 1.2;
const PLATE = 1;

/** whether a box holds any of the points, grown by a clear space */
const holds = (b: Box, pts: readonly Point[], grow: number): boolean => pts.some(([x, y]) => x > b.x0 - grow && x < b.x1 + grow && y > b.y0 - grow && y < b.y1 + grow);

/**
 * the nearest place to a point where a name of this size stands clear of the given points and of the boxes already taken, inside an area: the centre of its
 * plate. it is looked for on rings round the point, so the name stands as near as there is room, and a short line can join the two
 */
export function freeSpot(near: Point, size: { w: number; h: number }, avoid: readonly Point[], taken: readonly Box[], area: Box): Point {
  const [hw, hh] = [size.w / 2 + PLATE, size.h / 2 + PLATE];
  for (let r = NEAR.from; r <= NEAR.to; r += NEAR.step) {
    for (let k = 0; k < TURNS; k += 1) {
      const turn = (2 * Math.PI * k) / TURNS;
      const [x, y] = [near[0] + r * Math.cos(turn), near[1] + r * Math.sin(turn)];
      const box: Box = { x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh };
      const inside = box.x0 >= area.x0 && box.x1 <= area.x1 && box.y0 >= area.y0 && box.y1 <= area.y1;
      const grown = { x0: box.x0 - CLEAR, y0: box.y0 - CLEAR, x1: box.x1 + CLEAR, y1: box.y1 + CLEAR };
      const meets = taken.some((t) => t.x0 < grown.x1 && grown.x0 < t.x1 && t.y0 < grown.y1 && grown.y0 < t.y1);
      if (inside && !meets && !holds(box, avoid, CLEAR)) return [x, y];
    }
  }
  return near;
}

/** the box a name of this many characters of this kind takes round its centre */
export const plateAt = (s: Sheet, at: Point, chars: number, kind: keyof typeof TEXT_SIZES): Box => {
  const [w, h] = [widthOf(s, chars, kind), heightOf(s, kind)];
  return { x0: at[0] - w / 2 - PLATE, y0: at[1] - h / 2 - PLATE, x1: at[0] + w / 2 + PLATE, y1: at[1] + h / 2 + PLATE };
};
