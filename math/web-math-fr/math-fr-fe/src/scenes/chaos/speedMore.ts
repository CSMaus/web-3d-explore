import { fractionOf, heightOf, nameGap, splitDown, towards, unitOf, widthOf } from "@/scenes/chaos/speedKit";
import { areaOf } from "@/scenes/chaos/speedLens";
import { BACK, MINI, SPEED, chartOf, middleOf } from "@/scenes/chaos/speedSpecs";
import { unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { propsOf } from "@/scenes/stage/parts";
import { plain } from "@/scenes/stage/plain";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import { PIECES, brakeSpeed, brakeWay, sumStart, sumTerms } from "@/systems/derivative";

/**
 * steps 10 to 12 of the page on the derivative (second, back, next): the derivative of a derivative on the graph of the speed, the sums by pieces
 * that come to the way, and the two records ds/dt = 20 - 5t and dx/dt = -0.8x that hand the chapter on to the next
 */

// the tangent of the speed is read between two moments this far apart, in seconds, and the triangle passes along the line between these moments: from where it
// starts to the right, then to the left, then back; the numbers at its legs go with it, so the way stays where they have room on a phone
const TRIANGLE_RUN = 1;
const TRIANGLE_PATH = [{ at: 0.9, over: 0.6, from: 1.2 }, { at: 1.8, over: 1.2, from: 0.6 }, { at: 3.2, over: 0.6, from: 1 }];
const TRIANGLE_START = 1;
// the change of the speed stands this many name gaps right of the vertical leg
const DV_OFF = 2.8;
// the room of the small graph of the way over the formula in the side panel on a wide stage, in stage units, and the room its title takes over it
const MINI_ROOM = 16;
const MINI_TITLE = 5.5;
// the bars of the step back: the most there are, and the share of a piece that a bar fills, so that bars stand apart
const MOST_BARS = 16;
const BAR_FILL = 0.92;
// the most bars whose numbers stand over them, on a wide stage and on a phone, and the digits the numbers have
const NUMBERS_UP_TO = { wide: 8, narrow: 4 };
const NUMBER_DIGITS = 4;
// the sum of the pieces is one line of calculation in the size of a number, over the middle of the panel under the graph, and the words for the true way over it on a phone
const SUM_ROWS = { narrow: 5.5 };
// the moment and the speed where the words for the true way stand on the graph of the wide stage
const TRUE_AT = { t: 3, v: 20 };
// the most terms a sum is written with in full: with more, the first and the last
const TERMS_IN_FULL = 4;

// --- step 10, second ---

// the width of the formula in glyphs
const FORMULA_CHARS = 12;

function second(s: Sheet): string[] {
  const c = chartOf(s.lay.chart, SPEED);
  const axes = s.graph(c.box, SPEED, { vertical: "axis.speed", time: "axis.time" });
  const line = s.curve(c.box, SPEED, brakeSpeed, { tone: "two" });
  // the side panel, from the top: on a wide stage the small graph of the way (a side item, with its title) over the formula; on a phone the formula alone
  const [top, formulaRoom] = s.narrow ? [s.lay.side, s.lay.side] : splitDown(s.lay.side, MINI_ROOM);
  const mini = chartOf({ x0: top.x0 + 4, x1: top.x1 - 1, y0: top.y0 + 1.5, y1: top.y1 - MINI_TITLE }, MINI);
  s.graph(mini.box, MINI, { vertical: "axis.path", side: 1, hide: true });
  s.curve(mini.box, MINI, brakeWay, { side: 1, hide: true });
  // the triangle on the straight line of the speed goes along the line once; its numbers stand at its legs and go with it
  const pose = (from: number): { legH: [Point, Point]; legV: [Point, Point] } => {
    const [a, corner, b] = [c.at(from, brakeSpeed(from)), c.at(from + TRIANGLE_RUN, brakeSpeed(from)), c.at(from + TRIANGLE_RUN, brakeSpeed(from + TRIANGLE_RUN))];
    return { legH: [a, corner], legV: [corner, b] };
  };
  const start = pose(TRIANGLE_START);
  const rise = brakeSpeed(TRIANGLE_START + TRIANGLE_RUN) - brakeSpeed(TRIANGLE_START);
  const legH = s.seg(start.legH[0][0], start.legH[0][1], start.legH[1][0], start.legH[1][1], { tone: "ink" });
  const legV = s.seg(start.legV[0][0], start.legV[0][1], start.legV[1][0], start.legV[1][1], { tone: "two", weight: 2 });
  const [dtText, dvText] = [`Δt = ${plain(TRIANGLE_RUN)} ${unitOf(s, "s")}`, `Δv = ${plain(rise)} ${unitOf(s, "ms")}`];
  const label = heightOf(s, "label");
  // the time stands over the horizontal leg, from its left end on (the line of the speed is under it), the change of the speed right of the vertical one
  const gap = nameGap(s);
  const dtAt = (legs: ReturnType<typeof pose>): Point => [legs.legH[0][0] + gap + widthOf(s, dtText, "label") / 2, legs.legH[0][1] + label / 2 + gap];
  // the change of the speed stands a clear space off the end of the time, so the two never crowd
  const dvAt = (legs: ReturnType<typeof pose>): Point => [legs.legV[0][0] + gap * DV_OFF + widthOf(s, dvText, "label") / 2, (legs.legV[0][1] + legs.legV[1][1]) / 2];
  const [dtPlace, dvPlace] = [dtAt(start), dvAt(start)];
  const dt = s.lit(dtPlace[0], dtPlace[1], dtText, { align: "center", tone: "ink" });
  const dv = s.lit(dvPlace[0], dvPlace[1], dvText, { align: "center", tone: "two" });
  for (const step of TRIANGLE_PATH) {
    const to = pose(step.from);
    const values: [string, string, number][] = [
      [legH, "x0", to.legH[0][0]], [legH, "y0", to.legH[0][1]], [legH, "x1", to.legH[1][0]], [legH, "y1", to.legH[1][1]],
      [legV, "x0", to.legV[0][0]], [legV, "y0", to.legV[0][1]], [legV, "x1", to.legV[1][0]], [legV, "y1", to.legV[1][1]],
      [dt, "x", dtAt(to)[0]], [dt, "y", dtAt(to)[1]], [dv, "x", dvAt(to)[0]], [dv, "y", dvAt(to)[1]],
    ];
    for (const [item, prop, value] of values) s.cue(item, prop, value, step.at, step.over);
  }
  const [cx, cy] = middleOf(formulaRoom);
  const em = heightOf(s, "main");
  const formula = s.formula(() => `\\frac{dv}{dt}=${plain(rise / TRIANGLE_RUN)}\\ \\text{${unitOf(s, "ms")}}^2`, cx, cy, { chars: FORMULA_CHARS, rows: 2 });
  const spots = fractionOf(s, formula);
  const [midV, midH]: Point[] = [[start.legV[0][0], (start.legV[0][1] + start.legV[1][1]) / 2], [(start.legH[0][0] + start.legH[1][0]) / 2, start.legH[0][1]]];
  s.tie(formula, towards(spots.top, midV, em), legV, midV, { tone: "two" });
  s.tie(formula, towards(spots.bottom, midH, em), legH, midH, { tone: "ink" });
  return [axes, line, legH, legV];
}

// --- step 11, back ---

/** the sum of the pieces written for the reader as one calculation: the terms (all of them for a few, the first and the last for many), an equals sign and the sum */
function sumText(s: Sheet, piece: number): string {
  const terms = sumTerms(piece).map((t) => plain(t));
  const written = terms.length <= TERMS_IN_FULL ? terms.join(" + ") : `${terms[0]} + … + ${terms[terms.length - 1]}`;
  return `${written} = ${plain(sumStart(piece))} ${unitOf(s, "m")}`;
}

function back(s: Sheet): string[] {
  const c = chartOf(s.lay.chart, BACK);
  const [number, narrow] = [heightOf(s, "number"), s.narrow];
  const axes = s.graph(c.box, BACK, { vertical: "axis.speed", time: "axis.time" });
  s.own("area", areaOf(BACK, brakeSpeed), propsOf(c.box));
  const base = c.at(0, 0)[1];
  const perSecond = (c.box.x1 - c.box.x0) / BACK.xMax;
  // the bars are drawn first and the line of the speed over them, so the bars are seen standing out over it
  const bars = Array.from({ length: MOST_BARS }, () => s.bar(c.box.x0, base, 0, 1, { tone: "one", off: true }));
  const line = s.curve(c.box, BACK, brakeSpeed, { tone: "two" });
  const figures = bars.map(() => s.num(c.box.x0, base, 0, { tone: "ink", digits: NUMBER_DIGITS, off: true }));
  const area = s.lay.side;
  const [mx, my] = middleOf(area);
  // the true way is named on the graph on a wide stage, and over the sum on a phone; the sum is one line in the size of a number, in the ink of the exact answer
  if (narrow) s.label("true.area", mx, area.y1 - SUM_ROWS.narrow, { align: "center" });
  else s.label("true.area", c.at(TRUE_AT.t, TRUE_AT.v)[0], c.at(TRUE_AT.t, TRUE_AT.v)[1], { align: "center" });
  const sum = s.lit(mx, narrow ? my - SUM_ROWS.narrow / 2 : my, sumText(s, PIECES[0]), { align: "center", tone: "ink", role: "number" });
  s.act("halve", (value) => {
    const piece = PIECES[Math.min(PIECES.length - 1, Math.max(0, Math.round(value)))];
    const count = Math.round(c.spec.xMax / piece);
    const showNumbers = count <= (narrow ? NUMBERS_UP_TO.narrow : NUMBERS_UP_TO.wide);
    const pose: Record<string, object> = { [sum]: { text: sumText(s, piece) } };
    bars.forEach((name, i) => {
      if (i >= count) {
        pose[name] = { alpha: 0 };
        pose[figures[i]] = { alpha: 0 };
        return;
      }
      const speed = brakeSpeed(i * piece);
      const x = c.at(i * piece + piece / 2, 0)[0];
      const top = c.at(0, speed)[1];
      pose[name] = { x, base, height: top - base, width: perSecond * piece * BAR_FILL, alpha: 1 };
      pose[figures[i]] = showNumbers ? { x, y: top + number / 2 + nameGap(s), value: speed * piece, alpha: 1 } : { alpha: 0 };
    });
    return pose;
  });
  return [axes, line, sum, ...bars];
}

// --- step 12, next ---

// where the two records stand on a wide stage and on a phone, as the middle of each in stage units: the records are larger than the main text and stand near the middle of the field
const RECORDS = { wide: [[26, 24.5], [74, 24.5]], narrow: [[50, 80], [50, 34]] } as const;
// the size of the two records in pixels, the same on both stages, and the width of each in glyphs
const RECORD_PX = 40;
const RECORD_CHARS = { known: 13, depends: 12 };
// the lines the words under a record are set in: two on both stages, so both name the same items
const NAME_ROWS = 2;
// the gap between a record and the first line of the words under it, over half a line
const CAPTION_GAP = 1.4;
// the places of the two letters x of the second record, in heights of its text (the main size, scaled to the size of the record): the middle of the x of the numerator from the left edge of
// the record, the middle of the x at its end from the right edge, and the line that joins them over the record, over the tops of its letters, where the dots that stand for the two letters are
// (worked out from the metrics of the font of the formula, which sets it 1.21 times the text it stands in)
const X_IN_NUMERATOR = 0.83;
const X_AT_END = 0.35;
const JOIN_RISE = 0.62;
const JOIN_DOT = 3;

function next(s: Sheet): string[] {
  const place = s.narrow ? RECORDS.narrow : RECORDS.wide;
  const em = unitsOf(s.narrow, RECORD_PX);
  const rows = NAME_ROWS;
  const under = (formula: string): number => Number(s.pose[formula].y) - Number(s.pose[formula].h) / 2 - heightOf(s, "label") / 2 - CAPTION_GAP;
  const known = s.formula(() => `\\frac{ds}{dt}=20-5t`, place[0][0], place[0][1], { chars: RECORD_CHARS.known, rows: 2, px: RECORD_PX });
  const depends = s.formula(() => `\\frac{dx}{dt}=-0.8x`, place[1][0], place[1][1], { chars: RECORD_CHARS.depends, rows: 2, px: RECORD_PX });
  s.caption("known.ahead", place[0][0], under(known), rows);
  s.caption("depends.self", place[1][0], under(depends), rows);
  // the line between the two letters x of the second record: a dot over each letter and a tie between the dots that runs over the record, clear of its other letters
  const [x, y, w] = [Number(s.pose[depends].x), Number(s.pose[depends].y), Number(s.pose[depends].w)];
  const high = y + JOIN_RISE * em;
  const [first, last] = [s.dot(x - w / 2 + X_IN_NUMERATOR * em, high, { tone: "two", size: JOIN_DOT }), s.dot(x + w / 2 - X_AT_END * em, high, { tone: "two", size: JOIN_DOT })];
  s.tie(first, [x - w / 2 + X_IN_NUMERATOR * em, high], last, [x + w / 2 - X_AT_END * em, high], { tone: "two", within: depends });
  return [depends];
}

export const MORE: Plan[] = [
  { id: "second", layout: "pair", build: second },
  { id: "back", layout: "pair", acts: ["halve"], build: back },
  { id: "next", layout: "rows", build: next },
];
