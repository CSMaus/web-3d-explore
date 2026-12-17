import { CHAOS_R, FISH, MAY_RUN, RS, RULE_RUN, START, TWIN_A, TWIN_B, TWIN_START, YEARS_RUN, apartAt } from "@/scenes/chaos/logisticData";
import { gapItem, miniItem, pondItem, runItem } from "@/scenes/chaos/logisticItems";
import { GAP_YEARS, RUN_YEARS, RUN_YEARS_UPPER, TAPE, TAPE_UPPER, frameOf, gapOf, squareIn, textHeight, tightOf, upperFrameOf } from "@/scenes/chaos/logisticKit";
import { mapIn, propsOf } from "@/scenes/stage/parts";
import { plain } from "@/scenes/stage/plain";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";

/**
 * steps 10 to 12 of the page on the logistic map (nature, twin, next): the counts of the pond beside the numbers the rule gives, the two ponds that start
 * a millionth apart, and the four settings side by side
 */

// the first timed thing of a step comes in a little after the step has settled in
const BEGIN = ENTER_AFTER + 0.2;
// the numbers of the rule come in a year every this many seconds on the step nature
const YEAR_GAP = 0.9;
// the share of the room of a year that a bar fills
const BAR_FILL = 0.55;
// the two ponds run for this many seconds
const RUN_OVER = 5;
// the digits the shares of the two ponds are written with
const POND_DIGITS = 6;
// the first year the two ponds are far apart, and the seconds its mark takes to come in
const APART_YEAR = apartAt();
const MARK_OVER = 0.3;

// --- step 10, nature ---

function nature(s: Sheet): string[] {
  const [upper, lower] = s.lay.stack(2, { equal: true, full: true });
  const axesA = s.graph(upper, TAPE_UPPER, { vertical: "nature.fish" });
  const axesB = s.graph(lower, TAPE, { vertical: "nature.rule", time: "axis.year" });
  const room = ((upper.x1 - upper.x0) / TAPE.xMax) * BAR_FILL;
  const [num, gap] = [textHeight(s, "number"), gapOf(s)];
  // the counts of the pond of the first step stand at once; the numbers the rule gives come in a year at a time. a phone has no room for the numbers over six bars, so it shows the bars
  MAY_RUN.forEach((share, k) => {
    const [x, base] = mapIn(upper, TAPE_UPPER, k + 1, 0);
    const top = mapIn(upper, TAPE_UPPER, k + 1, share)[1];
    s.bar(x, base, top - base, room, { tone: "one" });
    s.num(x, top + num / 2 + gap, share * FISH, { tone: "one", digits: 0, hide: true });
  });
  RULE_RUN.forEach((share, k) => {
    const at = BEGIN + k * YEAR_GAP;
    const [x, base] = mapIn(lower, TAPE, k + 1, 0);
    const top = mapIn(lower, TAPE, k + 1, share)[1];
    s.bar(x, base, top - base, room, { tone: "two", at });
    s.num(x, top + num / 2 + gap, share, { tone: "two", digits: 3, at, hide: true });
  });
  return [axesA, axesB];
}

// --- step 11, twin ---

const POND_A = { wide: [3, 23, 18, 80], narrow: [4, 48, 1, 17] } as const;
const POND_B = { wide: [26, 46, 18, 80], narrow: [52, 96, 1, 17] } as const;
// the run of the two ponds and, under it, the graph of the gap between them: they share their years, and the lower has the numbers and the title of the years. the left
// of both leaves room for the powers of ten of the lower
const RUN_FRAME = { wide: [52, 97, 5, 50], narrow: [9, 96, 29, 60] } as const;
const GAP_FRAME = { wide: [52, 97, 51, 97], narrow: [9, 96, 61, 99] } as const;

function twin(s: Sheet): string[] {
  const [boxA, boxB] = [squareIn(frameOf(s, POND_A.wide, POND_A.narrow)), squareIn(frameOf(s, POND_B.wide, POND_B.narrow))];
  const pondA = s.own("pondA", pondItem, { fill: START, ...propsOf(boxA) }, { solo: true });
  const pondB = s.own("pondB", pondItem, { fill: START, ...propsOf(boxB) }, { solo: true, off: true });
  const run = upperFrameOf(s, RUN_FRAME.wide, RUN_FRAME.narrow);
  const axes = s.graph(run, RUN_YEARS_UPPER, { vertical: "axis.share" });
  const gapBox = frameOf(s, GAP_FRAME.wide, GAP_FRAME.narrow, true);
  const gapAxes = s.graph(gapBox, GAP_YEARS, { vertical: "gap.name", time: "axis.year" });
  const gapGraph = s.own("gap", gapItem, { count: 0, ...propsOf(gapBox) }, { solo: true, off: true });
  // the second run is dashed, so it differs from the first without the colour, and it follows the first by the clock
  const dashed = s.own("runB", runItem(TWIN_START, "sky", true), { r: CHAOS_R, count: 0, ...propsOf(run) }, { solo: true, off: true });
  const solid = s.own("runA", runItem(START, "one", false), { r: CHAOS_R, count: 0, ...propsOf(run) }, { solo: true });
  s.cue(solid, "count", (values) => (values.twin > 0 ? YEARS_RUN : 0), BEGIN, RUN_OVER);
  // the numbers under the ponds follow the run; the third is the gap between them, with its name
  const [num, lab, gap] = [textHeight(s, "number"), textHeight(s, "label"), tightOf(s)];
  const numberA = s.num((boxA.x0 + boxA.x1) / 2, boxA.y0 - gap - num / 2, START, { tone: "one", digits: POND_DIGITS, solo: true });
  const numberB = s.num((boxB.x0 + boxB.x1) / 2, boxB.y0 - gap - num / 2, START, { tone: "sky", digits: POND_DIGITS, solo: true, off: true });
  // the first year the two are far apart is marked on the run: a line from the axis and its name, which come in when the run reaches that year
  const x = mapIn(run, RUN_YEARS, APART_YEAR, 0)[0];
  const marker = s.frame(x, run.y0, x, run.y1, { tone: "muted", off: true });
  s.book.words.add("year.mark");
  s.words.add("year.mark");
  const year = s.lit(x, run.y1 + gap + lab / 2, `${s.book.word("year.mark")} ${APART_YEAR}`, { tone: "muted", align: "center", off: true });
  const apartAfter = BEGIN + (RUN_OVER * APART_YEAR) / YEARS_RUN;
  for (const item of [marker, year]) s.cue(item, "alpha", (values) => (values.twin > 0 ? 1 : 0), apartAfter, MARK_OVER);
  s.link(dashed, "count", (read) => read.value(solid, "count"));
  const at = (series: Float64Array) => (read: Read<Items>) => series[Math.min(YEARS_RUN, Math.floor(read.value(solid, "count")))];
  s.link(pondA, "fill", at(TWIN_A));
  s.link(pondB, "fill", at(TWIN_B));
  s.link(numberA, "value", at(TWIN_A));
  s.link(numberB, "value", at(TWIN_B));
  // the gap graph is drawn up to the year the run has reached
  s.link(gapGraph, "count", (read) => read.value(solid, "count"));
  // the button runs the two ponds, or puts them back at the start
  s.act("twin", (value) => {
    const shown = value > 0 ? 1 : 0;
    return { [pondB]: { alpha: shown }, [dashed]: { alpha: shown }, [numberB]: { alpha: shown }, [gapGraph]: { alpha: shown } };
  });
  return [pondA, pondB, axes, gapAxes];
}

// --- step 12, next ---

const MINI_FRAMES = {
  wide: [[2, 24, 16, 84], [27, 49, 16, 84], [52, 74, 16, 84], [77, 99, 16, 84]],
  narrow: [[8, 46, 12, 40], [54, 92, 12, 40], [8, 46, 56, 84], [54, 92, 56, 84]],
} as const;

function next(s: Sheet): string[] {
  const [num, gap] = [textHeight(s, "number"), gapOf(s)];
  const minis = RS.map((r, k) => {
    const box = frameOf(s, MINI_FRAMES.wide[k], MINI_FRAMES.narrow[k]);
    const mini = s.own(`mini${k}`, miniItem(r), propsOf(box));
    s.lit((box.x0 + box.x1) / 2, box.y1 + gap + num / 2, `r = ${plain(r)}`, { tone: "ink", align: "center" });
    return mini;
  });
  return minis;
}

export const END: Plan[] = [
  { id: "nature", layout: "stack", build: nature },
  { id: "twin", layout: "pair", acts: ["twin"], build: twin },
  { id: "next", layout: "rows", build: next },
];
