import { BEGIN, DOUGH_OVER, SPAN, SPIRAL_BACK, STRETCH_END, STRETCH_OVER, TAFFY_END, TAFFY_OVER, TRAIL_OVER, freeSpot, heightOf, plateAt, widthOf } from "@/scenes/chaos/rosslerKit";
import { chainLength, gapSpot, machineItem, obstaclesOf, placeOnPath, rowItem, spaceItem } from "@/scenes/chaos/rosslerParts";
import type { Held } from "@/scenes/chaos/rosslerParts";
import { prepareView } from "@/scenes/chaos/rosslerView";
import type { Zone } from "@/scenes/chaos/rosslerView";
import { TEXT_SIZES, tieStop } from "@/scenes/stage/frames";
import { lazyOf } from "@/scenes/stage/prepare";
import { plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import type { Items, Read } from "@/scenes/stage/types";
import { CHAOS, MOST_PULLS, doughTime, raisinGap } from "@/systems/rosslerRun";

/**
 * steps 1 to 6 of the page on stretching and folding (taffy, raisins, rule, path, stretch, dough): the machine that pulls and folds a band of mass, the rule
 * of the three equations, the path of the point in space with the stretching and the folding named on it, the row of neighbouring starts on that path,
 * and the machine and the row side by side
 */

// the machine's casing on the wide stage and on a phone, and the small one that stands beside the rule
const MACHINE = { wide: { x0: 14, y0: 7, x1: 86, y1: 36 }, narrow: { x0: 4, y0: 30, x1: 96, y1: 72 } };
const MACHINE_SMALL = { x0: 70, y0: 25, x1: 98, y1: 41 };
// the two machines of the step dough, side by side on the wide stage and one over the other on a phone, in boxes as large as the picture of the path's, and as
// tall as the stage lets them be, so that the mass and the path of the point stand in one scale
const MACHINE_HALF = { wide: { x0: 4, y0: 3, x1: 44, y1: 43 }, narrow: { x0: 4, y0: 51, x1: 96, y1: 99 } };
// where the picture of the path in space stands on the wide stage and on a phone, and the room under it for the lengths of the row
const SPACE = { wide: { x0: 22, y0: 2, x1: 78, y1: 43 }, narrow: { x0: 2, y0: 3, x1: 98, y1: 82 } };
const SPACE_HALF = { wide: { x0: 56, y0: 3, x1: 96, y1: 43 }, narrow: { x0: 4, y0: 2, x1: 96, y1: 50 } };
const RECORDS = { wide: { now: [14, 30], first: [14, 18] }, narrow: { now: [28, 93], first: [72, 93] } } as const;
// the digits after the decimal sign of the lengths of the row, and how far from its record the name of a length stands (over it on a wide stage, under it on a phone), in stage units
const LENGTH_DIGITS = 1;
const NAME_UNDER = { wide: 4.8, narrow: 9.5 };
// a phase of the machine at which its band stands folded in two layers, for the small machine of the rule
const FOLDED = 1.75;
// the seconds a name of the machine takes to come and to go, and the height of a name over the casing in heights of its text
const NAME_OVER = 0.3;
const NAME_RISE = 1.6;
const NAME_RISE_NARROW = 2.4;
// the size of a dot that marks a part of the path, in pixels
const MARK_SIZE = 5;
// the height of a label in pixels, and the width of one of its glyphs, for the line that joins a name to the dot it names
const LABEL_PX = TEXT_SIZES.label;
const GLYPH_PX = 0.6 * TEXT_SIZES.label;
// the room the plate of a label takes round its text, in pixels
const PLATE_PX = 6;
// the height of a name that stands over the casing, and how wide of the casing each of the two names stands from its left end
const NAMES_AT = { stretch: 0.25, fold: 0.75 };

const machineBox = (s: Sheet): Zone => (s.narrow ? MACHINE.narrow : MACHINE.wide);
const spaceBox = (s: Sheet): Zone => (s.narrow ? SPACE.narrow : SPACE.wide);

// --- step 1, taffy ---

/** the time at which the machine has run to a phase, from the entry of the step */
const timeAt = (phase: number): number => BEGIN + (phase / TAFFY_END) * TAFFY_OVER;

function taffy(s: Sheet): string[] {
  const box = machineBox(s);
  const machine = s.use("machine", machineItem, { ...box, phase: 0, raisins: 0 });
  s.cue(machine, "phase", TAFFY_END, BEGIN, TAFFY_OVER);
  // the two movements are named while they happen: the band is pulled out (stretching), then folded back (folding), three times
  const [y, w] = [box.y1 + heightOf(s, "label") * NAME_RISE, box.x1 - box.x0];
  const stretch = s.label("stretch.name", box.x0 + NAMES_AT.stretch * w, y, { align: "center", tone: "two", off: true });
  const fold = s.label("fold.name", box.x0 + NAMES_AT.fold * w, y, { align: "center", tone: "sky", off: true });
  // the machine rests in the middle of its last fold, so the last picture shows the band folded in two layers, and both names stand then
  for (let k = 0; k < TAFFY_END; k += 1) {
    s.cue(stretch, "alpha", 1, timeAt(k), NAME_OVER);
    if (k + 0.5 < TAFFY_END) {
      if (k + 1 < TAFFY_END) s.cue(stretch, "alpha", 0, timeAt(k + 0.5), NAME_OVER);
      s.cue(fold, "alpha", 1, timeAt(k + 0.5), NAME_OVER);
      if (k + 1 < TAFFY_END) s.cue(fold, "alpha", 0, timeAt(k + 1), NAME_OVER);
    }
  }
  return [machine];
}

// --- step 2, raisins ---

function raisins(s: Sheet): string[] {
  const props = { ...machineBox(s), phase: 0, raisins: 1 };
  const machine = s.use("machine", machineItem, props);
  s.act("pull", (value) => ({ [machine]: { phase: Math.min(value, MOST_PULLS) } }));
  // the number of the gap of the two raisins is read from the drawn machine, so it can never disagree with it, and stands over the middle of the two
  const start = gapSpot((k) => props[k]);
  const gap = s.num(start[0], start[1], raisinGap(0), { tone: "ink", digits: 2, solo: true });
  const held = (read: Read<Items>): Held => (k) => read.value(machine, k as "x0");
  s.link(gap, "value", (read) => raisinGap(read.value(machine, "phase" as "x0")));
  s.link(gap, "x", (read) => gapSpot(held(read))[0]);
  s.link(gap, "y", (read) => gapSpot(held(read))[1]);
  // the name of the number stands over the casing, in two lines on a phone, where one line is wider than the casing
  const box = machineBox(s);
  s.caption("gap.name", (box.x0 + box.x1) / 2, box.y1 + heightOf(s, "label") * (s.narrow ? NAME_RISE_NARROW : NAME_RISE), s.narrow ? 2 : 1);
  return [machine, gap];
}

// --- step 3, rule ---

// the places of the three formulas and of the two names of the parts of the third, on the wide stage and on a phone: the name of the product stands over its
// frame and the name of the setting under its letter; the x of each is that of its part of the third formula, read from the picture of the step (the first line of the name of the product stands at its y)
const RULE = {
  wide: { x: 40, ys: [37, 28, 14], chars: [10, 11, 13], product: [44, 20.6], setting: [51, 7.6] },
  narrow: { x: 50, ys: [92, 77, 44], chars: [10, 11, 13], product: [61, 62.5], setting: [81, 32.5] },
};
// the rows of text a formula of the rule takes: the fraction and its line, a little over one and a half rows on its own
const FORMULA_ROWS = 1.4;
// the lines the name of the product is set in, on each stage
const PRODUCT_ROWS = { wide: 1, narrow: 2 };

function rule(s: Sheet): string[] {
  const at = s.narrow ? RULE.narrow : RULE.wide;
  const product = (): string => inColour(ROLE_TONES.two, "\\boxed{z\\,x}");
  const setting = (): string => inColour(ROLE_TONES.sky, "\\underline{c}");
  const tex = [() => "\\frac{dx}{dt}=-y-z", () => "\\frac{dy}{dt}=x+0.2\\,y", () => `\\frac{dz}{dt}=0.2+${product()}-${setting()}\\,z`];
  const formulas = tex.map((f, i) => s.formula(f, at.x, at.ys[i], { chars: at.chars[i], rows: FORMULA_ROWS }));
  s.caption("one.product", at.product[0], at.product[1], s.narrow ? PRODUCT_ROWS.narrow : PRODUCT_ROWS.wide, { tone: "two" });
  s.label("knob.name", at.setting[0], at.setting[1], { align: "center", tone: "sky" });
  // the small machine beside the rule, a side item that a phone has no room for
  s.use("machine", machineItem, { ...MACHINE_SMALL, phase: FOLDED, raisins: 0 }, { side: 1, hide: true });
  return formulas;
}

// --- step 4, path ---

const spaceProps = (zone: Zone, o: { from: number; to: number }) => ({ ...zone, c: CHAOS, from: o.from, to: o.to, head: 1 });

/** the share of the path's span at which a time is passed, and so when the name of the part of the path that stands there comes */
const shareOfSpan = (t: number): number => (t - SPAN.from) / (SPAN.to - SPAN.from);

function path(s: Sheet): string[] {
  s.need(lazyOf(prepareView));
  const zone = spaceBox(s);
  const space = s.use("space", spaceItem, spaceProps(zone, { from: SPAN.from, to: SPAN.from }));
  s.cue(space, "to", SPAN.to, BEGIN, TRAIL_OVER);
  // the spiral and the throw are each marked on the path where it is passed, and named by the dot that marks them
  const parts = [
    { t: SPAN.peak - SPIRAL_BACK, tone: "two" as const, id: "stretch.name" },
    { t: SPAN.peak, tone: "sky" as const, id: "fold.name" },
  ];
  // a name stands at the nearest place clear of the path and its axes, with a short line to the dot that marks its part
  const spots = parts.map((part) => placeOnPath(CHAOS, part.t, zone));
  const avoid = [...obstaclesOf(CHAOS, SPAN.from, SPAN.to, zone), ...spots];
  const taken: Box[] = [];
  parts.forEach((part, i) => {
    const chars = s.book.word(part.id).length;
    const centre = freeSpot(spots[i], { w: widthOf(s, chars, "label"), h: heightOf(s, "label") }, avoid, taken, s.lay.full);
    taken.push(plateAt(s, centre, chars, "label"));
    const comes = BEGIN + shareOfSpan(part.t) * TRAIL_OVER;
    const mark = s.dot(spots[i][0], spots[i][1], { tone: part.tone, size: MARK_SIZE, off: true, trail: 0 });
    const name = s.label(part.id, centre[0], centre[1], { align: "center", tone: part.tone, off: true });
    const end = tieStop(s.narrow, centre, spots[i], { w: (chars * GLYPH_PX) / 2 + PLATE_PX, h: LABEL_PX / 2 + PLATE_PX });
    s.seg(spots[i][0], spots[i][1], end[0], end[1], { tone: part.tone, at: comes, over: NAME_OVER });
    s.cue(mark, "alpha", 1, comes, NAME_OVER);
    s.cue(name, "alpha", 1, comes, NAME_OVER);
  });
  return [space];
}

// --- step 5, stretch ---

/** the records of the length of the row now and at its start, over the picture of the path, each with its name: one decimal place, as the readings of the page */
function lengths(s: Sheet, row: string): string[] {
  const at = s.narrow ? RECORDS.narrow : RECORDS.wide;
  const now = s.record((v) => `${inColour(ROLE_TONES.two, "\\ell")}=${plainTo(v, LENGTH_DIGITS)}`, chainLength(0), (read) => chainLength(read.value(row, "run")), at.now[0], at.now[1], { chars: 8 });
  const first = s.formula(() => `${inColour(ROLE_TONES.muted, "\\ell_0")}=${plainTo(chainLength(0), LENGTH_DIGITS)}`, at.first[0], at.first[1], { chars: 9 });
  // the names stand over their records on a wide stage, and under them in two lines on a phone, where two names of one line would meet
  const named: [string, readonly number[]][] = [["length.now", at.now], ["length.first", at.first]];
  for (const [id, [x, y]] of named) {
    if (s.narrow) s.caption(id, x, y - NAME_UNDER.narrow, 2);
    else s.label(id, x, y + NAME_UNDER.wide, { align: "center" });
  }
  return [now, first];
}

function stretch(s: Sheet): string[] {
  s.need(lazyOf(prepareView));
  const zone = spaceBox(s);
  s.use("space", spaceItem, spaceProps(zone, { from: SPAN.from, to: SPAN.to }), { side: 1 });
  const row = s.use("row", rowItem, { ...zone, run: 0, pair: 0, ghost: 1 });
  s.cue(row, "run", STRETCH_END, BEGIN, STRETCH_OVER);
  lengths(s, row);
  return [row];
}

// --- step 6, dough ---

function dough(s: Sheet): string[] {
  s.need(lazyOf(prepareView));
  const [halfMachine, halfSpace] = s.narrow ? [MACHINE_HALF.narrow, SPACE_HALF.narrow] : [MACHINE_HALF.wide, SPACE_HALF.wide];
  const machine = s.use("machine", machineItem, { ...halfMachine, phase: 0, raisins: 1 });
  s.cue(machine, "phase", TAFFY_END, BEGIN, DOUGH_OVER);
  s.use("space", spaceItem, spaceProps(halfSpace, { from: SPAN.from, to: SPAN.to }), { side: 1 });
  const row = s.use("row", rowItem, { ...halfSpace, run: STRETCH_END, pair: 0, ghost: 1 });
  s.cue(row, "run", doughTime(), BEGIN, DOUGH_OVER);
  s.cue(row, "pair", 1, BEGIN, NAME_OVER);
  return [machine, row];
}

export const OPEN: Plan[] = [
  { id: "taffy", layout: "solo", build: taffy },
  { id: "raisins", layout: "solo", acts: ["pull"], build: raisins },
  { id: "rule", layout: "source", build: rule },
  { id: "path", layout: "solo", build: path },
  { id: "stretch", layout: "solo", build: stretch },
  { id: "dough", layout: "pair", build: dough },
];
