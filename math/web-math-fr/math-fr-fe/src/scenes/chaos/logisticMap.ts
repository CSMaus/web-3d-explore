import { CALM, START } from "@/scenes/chaos/logisticData";
import { stairsItem } from "@/scenes/chaos/logisticItems";
import { MAP, frameOf, gapOf, widthOf } from "@/scenes/chaos/logisticKit";
import { unitsOf } from "@/scenes/stage/frames";
import { mapIn, propsOf } from "@/scenes/stage/parts";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import { logistic } from "@/systems/maps";

/**
 * steps 5 and 6 of the page on the logistic map (hump, mirror): the rule drawn as a curve of next year's share over this year's, and the same steps
 * drawn as a staircase between that curve and the diagonal
 */

// the first timed thing of a step comes in a little after the step has settled in
const BEGIN = ENTER_AFTER + 0.2;
// the curve is drawn over this many seconds, and the two cases of the step hump come in after it
const DRAW_OVER = 1.2;
const CASES_AT = BEGIN + DRAW_OVER + 0.6;
// the two shares of the step hump: a small one, which grows, and one near 1, which falls
const SMALL = 0.1;
const BIG = 0.95;
// the staircase of the step mirror: the seconds one segment takes, the seconds the first rung is held, and the rungs it winds through
const SEGMENT_OVER = 1.4;
const HOLD = 1;
const WIND_OVER = 6;
const WIND_RUNGS = 20;
// the dots of the two cases in pixels, and the height of the names of the cases as a share of the height of the graph
const CASE_DOT = 5;
const NAME_HEIGHT = 0.07;
// how far from its case the name of each stands along the axis, in shares of the width of the graph: the small share is nearer the diagonal, so its name stands farther off
const NAME_SHIFT = { small: 0.07, big: 0.02 };

const rule = logistic(CALM);

/** the graph of the map of the rule, alone in the field */
const graphBox = (s: Sheet): Box => frameOf(s, [14, 80, 6, 94], [4, 96, 2, 98], true);

const axesOf = (s: Sheet, box: Box): string => s.graph(box, MAP, { vertical: "axis.following", time: "axis.this" });

/** the diagonal, where next year's share equals this year's, drawn at once or from a moment on */
function diagonalOf(s: Sheet, box: Box, o: { at?: number; over?: number } = {}): string {
  const [a, b] = [mapIn(box, MAP, 0, 0), mapIn(box, MAP, 1, 1)];
  return s.seg(a[0], a[1], b[0], b[1], { tone: "muted", ...o });
}

// --- step 5, hump ---

function hump(s: Sheet): string[] {
  const box = graphBox(s);
  const axes = axesOf(s, box);
  diagonalOf(s, box);
  const curve = s.curve(box, MAP, rule, { upTo: 0 });
  s.cue(curve, "upTo", 1, BEGIN, DRAW_OVER);
  // a share and what the rule makes of it, as a dot on the curve over the diagonal's own height: up where the share grows, down where it falls; the name of each stands beside its dot
  const cases: [number, string, CanvasTextAlign][] = [[SMALL, "hump.grows", "left"], [BIG, "hump.falls", "right"]];
  const gap = gapOf(s);
  const dots = cases.map(([share, id, align]) => {
    const [from, to] = [mapIn(box, MAP, share, share), mapIn(box, MAP, share, rule(share))];
    s.seg(from[0], from[1], to[0], to[1], { tone: "two", weight: 2, at: CASES_AT });
    const dot = s.dot(to[0], to[1], { tone: "one", size: CASE_DOT, trail: 0, at: CASES_AT });
    // the name stands low in the graph at the foot of its case, on the side away from the diagonal and from the curve
    const name = mapIn(box, MAP, share + (align === "left" ? NAME_SHIFT.small : -NAME_SHIFT.big), NAME_HEIGHT);
    s.label(id, name[0] + (align === "left" ? gap : -gap), name[1], { tone: "muted", align, at: CASES_AT });
    return dot;
  });
  return [curve, axes, ...dots];
}

// --- step 6, mirror ---

// where the name of the diagonal stands, as shares of the width and the height of the graph: right of its upper end on a wide stage, and low on the right, under
// the line and clear of the curve, on a phone, where there is no room right of the graph
const DIAGONAL_NAME = { wide: [1, 1], narrow: [0.72, 0.07] };
// the pixels under the axis its numbers stand at, as the axes of the shared builder set them
const NUMBERS_PX = 15;
const NUMBERS_LEAST = 3;

function mirror(s: Sheet): string[] {
  const box = graphBox(s);
  const axes = axesOf(s, box);
  const curve = s.curve(box, MAP, rule);
  const diagonal = diagonalOf(s, box, { at: BEGIN, over: DRAW_OVER });
  const [shareAt, heightAt] = s.narrow ? DIAGONAL_NAME.narrow : DIAGONAL_NAME.wide;
  const name = mapIn(box, MAP, shareAt, heightAt);
  // the name is centred on both stages, at the middle of the room it takes
  s.label("map.diagonal", name[0] + (s.narrow ? 0 : gapOf(s) + widthOf(s, s.book.word("map.diagonal"), "label") / 2), name[1], { tone: "muted", align: "center", at: BEGIN + DRAW_OVER });
  // the staircase is built one segment at a time: up to the curve, across to the diagonal, then it winds on
  const stairs = s.own("stairs", stairsItem, { r: CALM, count: 0, ...propsOf(box) });
  const [up, across] = [BEGIN + DRAW_OVER, BEGIN + DRAW_OVER + SEGMENT_OVER];
  s.cue(stairs, "count", 0.5, up, SEGMENT_OVER);
  s.cue(stairs, "count", 1, across, SEGMENT_OVER);
  s.cue(stairs, "count", WIND_RUNGS, across + SEGMENT_OVER + HOLD, WIND_OVER);
  // the start of the staircase is written on the row of the numbers of the axis
  const row = mapIn(box, MAP, 0, 0)[1] - Math.max(NUMBERS_LEAST, unitsOf(s.narrow, NUMBERS_PX));
  s.num(mapIn(box, MAP, START, 0)[0], row, START, { tone: "ink", at: up });
  return [curve, axes, diagonal, stairs];
}

export const MAP_STEPS: Plan[] = [
  { id: "hump", layout: "solo", build: hump },
  { id: "mirror", layout: "solo", build: mirror },
];
