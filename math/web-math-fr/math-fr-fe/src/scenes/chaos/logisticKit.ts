import { YEARS_CHAIN, YEARS_RUN } from "@/scenes/chaos/logisticData";
import { TEXT_SIZES, frameBox, graphEdge, unitPx, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { AxesSpec } from "@/scenes/stage/parts";
import type { Box, Sheet } from "@/scenes/stage/sheet";

/**
 * what the steps of the page on the logistic map share and the shared builder does not know: the graphs it draws, the frames of its pictures on the two stages,
 * and the small helpers that place a number beside what it belongs to. the sizes of text, the colours and the places of the titles are the shared builder's
 */

/** the label id of the unit written after a number of fish on the picture: its text stands in the file of the page, in each language */
export const FISH_UNIT = "unit.fish";

/** the approved text of the unit of fish in the language of the page, asked for as a label so the check of the labels of a step sees it */
export function fishUnit(s: Sheet): string {
  s.book.words.add(FISH_UNIT);
  s.words.add(FISH_UNIT);
  return s.book.word(FISH_UNIT);
}

const SHARE_TICKS = [0.5, 1];

/** the map of the rule: this year's share across, next year's up */
export const MAP: AxesSpec = { xMax: 1, yMin: 0, yMax: 1, xTicks: SHARE_TICKS, yTicks: SHARE_TICKS };
/** the first years of the chain of the step repeat */
export const CHAIN_YEARS: AxesSpec = { xMax: YEARS_CHAIN, yMin: 0, yMax: 1, xTicks: [0, 2, 4, 6, 8], yTicks: SHARE_TICKS };
/** the years of a run of the setting steps and of the twin step */
export const RUN_YEARS: AxesSpec = { xMax: YEARS_RUN, yMin: 0, yMax: 1, xTicks: [0, 10, 20, 30, 40], yTicks: SHARE_TICKS };
/** the years of a graph with another graph under it on the same years: no numbers under it, the lower graph has them */
export const RUN_YEARS_UPPER: AxesSpec = { ...RUN_YEARS, xNumbers: false };
/** the years of the graph of the gap between the two ponds: the same years as the run, and no numbers on the vertical axis, which its own item writes as powers of ten */
export const GAP_YEARS: AxesSpec = { ...RUN_YEARS, xTicks: [0, 10, 20, 30, 40], yTicks: [] };
// the years of the tapes: the year k stands at k, the bars are as high as a share, with room over the highest for its number
const TAPE_TOP = 1.25;
const TAPE_YEARS = [1, 2, 3, 4, 5, 6];
export const TAPE: AxesSpec = { xMax: TAPE_YEARS.length + 1, yMin: 0, yMax: TAPE_TOP, xTicks: TAPE_YEARS, yTicks: [] };
/** the tape of the first step: more room over the highest bar, where on a phone the numbers of neighbouring bars stand at two heights under the name of the vertical axis */
export const TAPE_FIRST: AxesSpec = { ...TAPE, yMax: 1.9 };
/** the same for the upper tape of two that share their years: no numbers under it */
export const TAPE_UPPER: AxesSpec = { ...TAPE, xNumbers: false };
/** the years of the tape, from the first */
export const TAPE_FROM = TAPE_YEARS[0];

/** a frame of the field on this stage: the first on a wide stage, the second on a phone; a graph's plot keeps the room of its numbers and titles when `plot` is set */
export const frameOf = (s: Sheet, wide: Frame, narrow: Frame, plot = false): Box => frameBox(s.narrow, s.narrow ? narrow : wide, plot ? graphEdge(s.narrow) : undefined);

/** the plot frame of a graph that has another graph under it on the same years: it keeps no room for the numbers and the title of its time axis, which the lower one has */
export const upperFrameOf = (s: Sheet, wide: Frame, narrow: Frame): Box => frameBox(s.narrow, s.narrow ? narrow : wide, graphEdge(s.narrow, undefined, { times: false, timeTitle: false }));

/** the largest square inside a box, in its middle */
export function squareIn(box: Box): Box {
  const side = Math.min(box.x1 - box.x0, box.y1 - box.y0);
  const [cx, cy] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  return { x0: cx - side / 2, y0: cy - side / 2, x1: cx + side / 2, y1: cy + side / 2 };
}

/** the pond stands in the same place on the steps that keep it, so it never moves between them */
export function pondBox(s: Sheet): Box {
  return squareIn(frameOf(s, [3, 27, 18, 84], [34, 66, 10, 38]));
}

/** the point at the shares `fx` from the left and `fy` from the bottom of a box */
export const inBox = (box: Box, fx: number, fy: number): [number, number] => [box.x0 + fx * (box.x1 - box.x0), box.y0 + fy * (box.y1 - box.y0)];

/** the height in stage units of a text of this kind on this sheet's stage, and the gap a text keeps from what it names */
export const textHeight = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);
const GAP_PX = 12;
export const gapOf = (s: Sheet): number => unitsOf(s.narrow, GAP_PX);
/** the smaller gap of a number that stands right at the edge of a thing */
const TIGHT_PX = 6;
export const tightOf = (s: Sheet): number => unitsOf(s.narrow, TIGHT_PX);
/** the width of a text of this kind, from the width of a glyph, in stage units on this sheet's stage */
const GLYPH = 0.62;
export const widthOf = (s: Sheet, text: string, kind: keyof typeof TEXT_SIZES): number => (text.length * GLYPH * TEXT_SIZES[kind]) / unitPx(s.narrow);

/**
 * the heights numbers stand at beside a graph: each at the height of its own level, and no two nearer than `apart`, spread round their middle where they
 * would meet; the whole stays between `low` and `high`. `levels` are the heights in order from the lowest
 */
export function spread(levels: number[], apart: number, low: number, high: number): number[] {
  const out = [...levels];
  for (let k = 1; k < out.length; k += 1) out[k] = Math.max(out[k], out[k - 1] + apart);
  const over = out.length ? Math.max(0, out[out.length - 1] - high) : 0;
  const shifted = out.map((v) => v - over);
  const under = shifted.length ? Math.max(0, low - shifted[0]) : 0;
  return shifted.map((v) => v + under);
}
