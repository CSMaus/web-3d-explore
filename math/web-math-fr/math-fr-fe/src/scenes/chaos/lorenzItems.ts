import { blend } from "@/lib/draw";
import { circle, head, inkItem, outline } from "@/scenes/chaos/lorenzDraw";
import type { Ink } from "@/scenes/chaos/lorenzDraw";
import { word } from "@/scenes/chaos/lorenzText";
import type { Point } from "@/scenes/stage/geometry";
import { decimalOf, plainTo } from "@/scenes/stage/plain";
import { roomOf } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { sizeOf } from "@/scenes/stage/type";
import type { Ctx, LayerItem } from "@/scenes/stage/types";
import { GAP, PAPER_FROM, PAPER_SPAN, SAMPLE, STRONG, WEATHER_TOP, heatNear, lossTimes, partedAt, rolledAt, sharedAt, startDigits, turnsOf, weatherOf, weatherPartedAt, wingsOf } from "@/systems/lorenzStory";

/**
 * the custom items of the Lorenz page: the paper strip, the pot, the tape of wings, the scale of the thermometer, the graph of the growing difference and the
 * space of states (a layer under the canvas). each is a list of lines, boxes, dots and texts that is drawn and declared alike (`lorenzDraw.ts`)
 */
type Box = { x0: number; y0: number; x1: number; y1: number };
type Corner = "x0" | "y0" | "x1" | "y1";
const CORNERS = ["x0", "y0", "x1", "y1"] as const;
const boxOf = (p: Record<Corner, number>): Box => ({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 });

// the time the tapes and the graph show
export const TIME_SPAN = 32;
const THIN = 1;
const CURVE = 2;
const HEAVY = 3;

// --- the paper strip: the weather as a line ---

const PAPER_PAD = 0.8;
const PAPER_MARGIN = 1.4;
const WEATHER_LINE = 2;
// the strip is drawn every this many samples
const PAPER_STRIDE = 3;

const weatherPoint = (p: Box, series: Float64Array, i: number): Point => {
  const amp = (p.y1 - p.y0) / 2 - PAPER_MARGIN;
  return [p.x0 + PAPER_PAD + ((i * SAMPLE) / PAPER_SPAN) * (p.x1 - p.x0 - 2 * PAPER_PAD), (p.y0 + p.y1) / 2 + (series[i] / WEATHER_TOP) * amp];
};

/** the column of the strip where the two weathers part, at the top edge of the strip */
export const splitAt = (p: Box): Point => [p.x0 + PAPER_PAD + (weatherPartedAt() / PAPER_SPAN) * (p.x1 - p.x0 - 2 * PAPER_PAD), p.y1];

/** where a row of the weather is drawn up to, in units of time: a line of the first run, a line of the run typed in from the middle, and the column where they part */
export const paperItem = inkItem(
  ["x0", "y0", "x1", "y1", "a", "b", "mark"] as const,
  (_ctx, p): Ink => {
    const { first, second } = weatherOf();
    const box = boxOf(p);
    const run = (series: Float64Array, from: number, to: number): Point[] => {
      const last = Math.min(first.length - 1, Math.floor(to / SAMPLE));
      const pts: Point[] = [];
      for (let i = Math.floor(from / SAMPLE); i <= last; i += PAPER_STRIDE) pts.push(weatherPoint(box, series, i));
      if (last >= Math.floor(from / SAMPLE) && last % PAPER_STRIDE !== 0) pts.push(weatherPoint(box, series, last));
      return pts;
    };
    const [one, two] = [run(first, 0, p.a), run(second, PAPER_FROM, p.b)];
    const [x] = splitAt(box);
    return {
      lines: [
        { pts: outline(box), tone: "muted", weight: THIN },
        ...(one.length > 1 ? [{ pts: one, tone: "one" as const, weight: WEATHER_LINE }] : []),
        ...(two.length > 1 ? [{ pts: two, tone: "two" as const, weight: WEATHER_LINE }] : []),
        ...(p.mark > 0 && p.b >= weatherPartedAt() ? [{ pts: [[x, p.y0], [x, p.y1]] as Point[], tone: "ink" as const, weight: CURVE }] : []),
      ],
    };
  },
  { a: 0, b: 0, mark: 0 },
);

// --- the pot: water, a flame under it, heat on its way up, the water as particles going round ---

const FLAME_SHARE = 0.22;
const FLAMES = 5;
const FLAME_REACH = 0.9;
const ARROWS = 4;
const PARTICLES = 12;
const RING_SHARE = 0.36;
const RING_WIDTH = 0.3;
const PARTICLE_PX = 4;
const QUIET_SPIN = 0.3;
const POT_TOP = 0.08;
const STOVE = 0.4;
// the arrow of the roll stands on a ring this much wider than the water's, at this angle, and runs this far round
const SPIN_RING = 1.35;
const SPIN_AT = Math.PI / 4;
const SPIN_RUN = 0.9;
const ARROW_HEAD = 1.2;

export const POT_PROPS = ["x0", "y0", "x1", "y1", "fire", "rise", "swirl", "time", "turns", "spin", "heat"] as const;

/** where the roll's arrow runs: round the water, in the way the water turns (the sign of `spin`) */
export function rollArrow(centre: Point, r: number, spin: number): Point[] {
  const dir = spin > 0 ? 1 : -1;
  const from = SPIN_AT - dir * SPIN_RUN;
  const arc = Array.from({ length: 9 }, (_, i): Point => {
    const a = from + (dir * SPIN_RUN * i) / 8;
    return [centre[0] + Math.cos(a) * r * SPIN_RING, centre[1] + Math.sin(a) * r * SPIN_RING];
  });
  return arc;
}

/**
 * a pot of water in section: the stove under it, the flame, the heat going up through it, the water going round as particles warm at the bottom and
 * cool at the top, and an arrow that shows which way it goes round
 */
export const potItem = inkItem(
  POT_PROPS,
  (_ctx, p): Ink => {
    const [w, h] = [p.x1 - p.x0, p.y1 - p.y0];
    const base = p.y0 + h * FLAME_SHARE;
    const lid = p.y1 - h * POT_TOP;
    const tongue = (w / FLAMES) * FLAME_REACH;
    const lines: NonNullable<Ink["lines"]> = [
      { pts: [[p.x0, p.y0 + STOVE], [p.x1, p.y0 + STOVE]], tone: "muted", weight: CURVE },
      { pts: [[p.x0, lid], [p.x0, base], [p.x1, base], [p.x1, lid]], tone: "muted", weight: CURVE },
      { pts: [[p.x0, base], [p.x1, base]], tone: "two", weight: HEAVY },
      { pts: [[p.x0, lid], [p.x1, lid]], tone: "sky", weight: CURVE },
    ];
    if (p.fire > 0.01) {
      for (let k = 0; k < FLAMES; k += 1) {
        const left = p.x0 + (w * (k + 0.5)) / FLAMES - tongue / 2;
        const tall = (base - p.y0 - 1.5) * p.fire * (k % 2 === 0 ? 1 : 0.7);
        lines.push({ pts: [[left, base - 0.6], [left + tongue / 2, base - 0.6 - tall], [left + tongue, base - 0.6]], tone: "two", weight: CURVE });
      }
    }
    for (let k = 0; k < ARROWS; k += 1) {
      const x = p.x0 + (w * (k + 0.5)) / ARROWS;
      const [from, to]: Point[] = [[x, base + 1], [x, base + (lid - base) * 0.35]];
      lines.push({ pts: [from, to], tone: "two", weight: THIN, alpha: p.rise }, ...head(from, to, ARROW_HEAD).map((pts) => ({ pts, tone: "two" as const, weight: THIN, alpha: p.rise })));
    }
    const centre: Point = [(p.x0 + p.x1) / 2, (base + lid) / 2];
    const r = Math.min(w * RING_WIDTH, (lid - base) * RING_SHARE);
    lines.push({ pts: circle(centre[0], centre[1], r), tone: "muted", weight: THIN, alpha: p.swirl });
    const dots: NonNullable<Ink["dots"]> = [];
    for (let k = 0; k < PARTICLES; k += 1) {
      const a = 2 * Math.PI * (k / PARTICLES + p.turns);
      dots.push({ at: [centre[0] + Math.cos(a) * r, centre[1] + Math.sin(a) * r], px: PARTICLE_PX, colour: blend(ROLE_TONES.sky(), ROLE_TONES.two(), (1 - Math.sin(a)) / 2), alpha: p.swirl });
    }
    if (Math.abs(p.spin) > QUIET_SPIN) {
      const arc = rollArrow(centre, r, p.spin);
      const shown = p.swirl * Math.min(1, Math.abs(p.spin));
      lines.push({ pts: arc, tone: "ink", weight: CURVE, alpha: shown }, ...head(arc[arc.length - 2], arc[arc.length - 1], ARROW_HEAD).map((pts) => ({ pts, tone: "ink" as const, weight: CURVE, alpha: shown })));
    }
    return { lines, dots };
  },
  { fire: 1, rise: 0, swirl: 1, time: 0, turns: 0, spin: 0, heat: STRONG },
);

const SWATCH = 1.6;

/** what the two colours of the water mean: a swatch and a name for each, one under the other */
export const legendItem = inkItem(CORNERS, (ctx, p): Ink => {
  const row = sizeOf(ctx.st, "label");
  const names: [string, "two" | "sky"][] = [[word("water.warm"), "two"], [word("water.cool"), "sky"]];
  const mid = (p.y0 + p.y1) / 2;
  const side = Math.min(SWATCH, row);
  return {
    boxes: names.map(([, tone], k) => ({ box: { x0: p.x0, y0: mid + (k === 0 ? 1 : -1) * row * 0.7 - side / 2, x1: p.x0 + side, y1: mid + (k === 0 ? 1 : -1) * row * 0.7 + side / 2 }, tone })),
    texts: names.map(([s], k) => ({ s, x: p.x0 + side * 1.8, y: mid + (k === 0 ? 1 : -1) * row * 0.7, tone: "muted" as const, align: "left" as CanvasTextAlign })),
  };
});

// --- the tape: rows of bands, each band the wing a start is on, the names of the rows, and the legend ---

const SWATCH_GAP = 1.2;
const LEGEND_STEP = 0.55;
// the least room between the end of the first name of the legend and the swatch of the second, in gaps
const LEGEND_APART = 3;
const WINGS_TONES = { right: "one", left: "sky" } as const;

/** the bands of one row: one for each stretch of the path on a wing, up to a time */
function bands(box: Box, y: number, band: number, wings: Int8Array, upTo: number): NonNullable<Ink["boxes"]> {
  const out: NonNullable<Ink["boxes"]> = [];
  const end = Math.min(wings.length - 1, Math.floor(upTo / SAMPLE));
  const at = (t: number) => box.x0 + (t / TIME_SPAN) * (box.x1 - box.x0);
  let from = 0;
  for (let i = 1; i <= end + 1; i += 1) {
    if (i > end || wings[i] !== wings[from]) {
      out.push({ box: { x0: at(from * SAMPLE), y0: y - band / 2, x1: at(Math.min(i * SAMPLE, upTo)), y1: y + band / 2 }, tone: wings[from] > 0 ? WINGS_TONES.right : WINGS_TONES.left });
      from = i;
    }
  }
  return out;
}

export const TAPE_PROPS = ["x0", "y0", "x1", "y1", "t1", "t2", "other", "rows", "names", "heat"] as const;

/**
 * one or two rows of bands against time, up to the times t1 and t2. with `other` at 0 both rows are the first start; with it at 1 the second row is the
 * second start, and the place where the two part for good is marked on both. `names` 1 writes first run and second run over the rows, 2 first start and
 * second start. the legend of the two wings stands under the rows
 */
export const tapeItem = inkItem(
  TAPE_PROPS,
  (ctx, p): Ink => {
    const rho = heatNear(p.heat || STRONG);
    const row = sizeOf(ctx.st, "label");
    const band = row * 0.8;
    const box = boxOf(p);
    const second = p.other > 0.5 ? GAP : 0;
    const two = p.rows > 1;
    const named = p.names > 0;
    const block = (named ? row + band / 2 : 0) + band / 2 + SWATCH_GAP;
    const firstY = p.y1 - SWATCH_GAP - (named ? row + band / 2 : band / 2);
    const secondY = firstY - block - band / 2 + (named ? 0 : band / 2);
    const names = p.names > 1 ? [word("start.first"), word("start.second")] : [word("run.first"), word("run.second")];
    const out: Ink = { boxes: [...bands(box, firstY, band, wingsOf(rho, 0), p.t1)], lines: [], texts: [] };
    if (named) out.texts?.push({ s: names[0], x: p.x0, y: firstY + band / 2 + row / 2, tone: "muted", align: "left" });
    let lowest = firstY - band / 2;
    if (two) {
      if (named) out.texts?.push({ s: names[1], x: p.x0, y: secondY + band / 2 + row / 2, tone: "muted", align: "left" });
      out.boxes?.push(...bands(box, secondY, band, wingsOf(rho, second), p.t2));
      lowest = secondY - band / 2;
      const parted = partedAt(rho);
      if (second > 0 && Math.min(p.t1, p.t2) >= parted) {
        const x = p.x0 + (parted / TIME_SPAN) * (p.x1 - p.x0);
        out.lines?.push({ pts: [[x, secondY - band / 2], [x, firstY + band / 2]], tone: "ink", weight: CURVE });
      }
    }
    const legendY = Math.max(p.y0 + row / 2, lowest - row / 2 - SWATCH_GAP);
    const side = Math.min(band, row);
    // the second name stands at its share of the width, and never nearer to the end of the first than a few gaps, whatever the language and the width
    let free = p.x0;
    [[WINGS_TONES.right, "wing.right"], [WINGS_TONES.left, "wing.left"]].forEach(([tone, id], i) => {
      const x = i === 0 ? p.x0 : Math.max(p.x0 + LEGEND_STEP * (p.x1 - p.x0), free + LEGEND_APART * SWATCH_GAP);
      out.boxes?.push({ box: { x0: x, y0: legendY - side / 2, x1: x + side, y1: legendY + side / 2 }, tone: tone as "one" | "sky" });
      out.texts?.push({ s: word(id), x: x + side + SWATCH_GAP, y: legendY, tone: "muted", align: "left" });
      free = x + side + SWATCH_GAP + roomOf(ctx.pen, ctx.st, word(id), row).w;
    });
    return out;
  },
  { rows: 1, names: 0, other: 0, heat: STRONG, t1: 0, t2: 0 },
);

// --- the scale of the thermometer: the digits measured against the turns the two pots stay together ---

const SCALE_MARKS = 3;
const SCALE_PAD = 0.5;
const scaleFrom = () => turnsOf(startDigits()) - (turnsOf(startDigits() + 1) - turnsOf(startDigits())) * SCALE_PAD;
const scaleTo = () => turnsOf(startDigits() + SCALE_MARKS) + (turnsOf(startDigits() + 1) - turnsOf(startDigits())) * SCALE_PAD;
const MARK_R = 2;
const MARK_SHARE = 0.2;
const SCALE_ROWS = 6;
const SCALE_EDGE = 0.8;
// the turns of the scale are written to this many digits after the decimal sign, and the turns one more digit buys as the scale works them out
const TURN_DIGITS = 1;
const stepWritten = (digits: number): string => plainTo(turnsOf(digits) - turnsOf(digits - 1), TURN_DIGITS);

/**
 * what the scale writes for `shown` digits measured over the first: the turns each digit buys, one for each, and from two on the sum of them as it is worked out
 * with the total after an approximate sign (the total is the real difference of the two forecasts, not the sum of the rounded steps)
 */
export function priceWritten(first: number, shown: number): { steps: string[]; sum: string | null } {
  const steps = Array.from({ length: shown }, (_, k) => stepWritten(first + k + 1));
  return { steps, sum: shown > 1 ? `${steps.join(" + ")} ≈ ${plainTo(turnsOf(first + shown) - turnsOf(first), TURN_DIGITS)}` : null };
}

/**
 * a line of turns the pots stay together, with a mark for each digit measured up to `sel` and its digits under it; between two marks stand the tenfold step
 * under the line and the turns it buys over it, and over all the turns bought
 */
export const scaleItem = inkItem(
  ["x0", "y0", "x1", "y1", "sel", "first"] as const,
  (ctx, p): Ink => {
    const row = sizeOf(ctx.st, "label");
    const num = sizeOf(ctx.st, "number");
    // seven rows spread over the whole box: the title of the turns, their sums, the steps over the line, the line, the tenfold factors, the digits, the title of the digits
    const space = (p.y1 - p.y0 - row) / SCALE_ROWS;
    const mid = (p.y0 + p.y1) / 2;
    const [overSteps, overSums, underFactors, underDigits] = [mid + space, mid + space * 2, mid - space, mid - space * 2];
    const radius = Math.min(space * MARK_SHARE, MARK_R);
    const turnX = (turns: number) => p.x0 + SCALE_EDGE + ((turns - scaleFrom()) / (scaleTo() - scaleFrom())) * (p.x1 - p.x0 - 2 * SCALE_EDGE);
    const out: Ink = { lines: [{ pts: [[turnX(scaleFrom()), mid], [turnX(scaleTo()), mid]], tone: "muted", weight: CURVE }], texts: [] };
    out.texts?.push({ s: word("scale.turns"), x: p.x0, y: p.y1 - row / 2, tone: "muted", align: "left" }, { s: word("scale.digits"), x: p.x0, y: p.y0 + row / 2, tone: "muted", align: "left" });
    const shown = Math.round(p.sel) - p.first;
    for (let k = 0; k <= shown; k += 1) {
      const digits = p.first + k;
      const x = turnX(turnsOf(digits));
      out.lines?.push({ pts: circle(x, mid, radius), tone: "ink", weight: CURVE }, { pts: [[x, mid - radius], [x, underDigits + num / 2 + 0.8]], tone: "muted", weight: THIN });
      out.texts?.push({ s: String(digits), x, y: underDigits, tone: "ink", align: "center", role: "number" });
      if (k > 0) {
        const before = turnX(turnsOf(digits - 1));
        out.lines?.push({ pts: [[before + radius, mid], [x - radius, mid]], tone: "two", weight: HEAVY });
        out.texts?.push({ s: `+${stepWritten(digits)}`, x: (before + x) / 2, y: overSteps, tone: "two", align: "center" }, { s: "×10", x: (before + x) / 2, y: underFactors, tone: "two", align: "center" });
      }
    }
    // from two steps on, the sum is written as it is worked out, the steps as they stand over the line, and the total is approximate
    const { sum } = priceWritten(p.first, shown);
    if (sum) {
      const [from, to] = [turnX(turnsOf(p.first)), turnX(turnsOf(p.first + shown))];
      out.texts?.push({ s: sum, x: (from + to) / 2, y: overSums, tone: "two", align: "center", role: "number" });
    }
    return out;
  },
  { sel: 0, first: 0 },
);

// --- the graph of the growing difference: the difference against the turns of the roll, in stairs, a step for each digit lost ---

/** the turns the graph reaches: the turns of the roll in the time of the whole run, rounded up to a multiple of its tick */
export const GROWTH_TICK = 6;
export const growthTurns = (): number => Math.ceil(rolledAt(TIME_SPAN) / GROWTH_TICK) * GROWTH_TICK;
const GROWTH_TICKS = (): number[] => Array.from({ length: growthTurns() / GROWTH_TICK + 1 }, (_, i) => i * GROWTH_TICK);
const POWERS = [-8, -4, 0];
const SUPER: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const powerOf = (n: number): string => `10${[...String(n)].map((c) => SUPER[c] ?? c).join("")}`;
const GROWTH_BOTTOM = -8;
const GROWTH_TOP = 1;
const GROWTH_HEAD_PX = 5;
const GROWTH_TICK_LEN = 0.9;
const GROWTH_GAP = 1.2;

export const GROWTH_PROPS = ["x0", "y0", "x1", "y1", "t", "heat", "term"] as const;

/** the difference a step of the graph stands for, 10 to the power `level`, written out in the decimal sign of the language of the page */
const written = (level: number): string => (level >= 0 ? String(10 ** level) : `0${decimalOf()}${"0".repeat(-level - 1)}1`);
const GROWTH_HEAD_GAP = 1.4;

/**
 * the graph: the turns of the roll along, the difference between the two pots up, as a power of ten. the line climbs by one step each time a digit of the
 * two starts is lost, and stands still while they stay together; the point at its end and the difference written out stand at the time `t`. with `term` at 1
 * the word for what it shows stands over its climb
 */
export const growthItem = inkItem(
  GROWTH_PROPS,
  (ctx, p): Ink => {
    const rho = heatNear(p.heat || STRONG);
    const [row, num, main] = [sizeOf(ctx.st, "label"), sizeOf(ctx.st, "number"), sizeOf(ctx.st, "main")];
    const left = roomOf(ctx.pen, ctx.st, powerOf(POWERS[0]), num).w + 2.4;
    // from the bottom up: the title of the time axis, its numbers, the axis; from the top down: the title of the vertical axis, and the plot
    const plot: Box = { x0: p.x0 + left, y0: p.y0 + row + num + 2 * GROWTH_GAP + GROWTH_TICK_LEN, x1: p.x1 - num * 1.2, y1: p.y1 - row - GROWTH_GAP };
    const at = (turns: number, power: number): Point => [plot.x0 + (turns / growthTurns()) * (plot.x1 - plot.x0), plot.y0 + ((power - GROWTH_BOTTOM) / (GROWTH_TOP - GROWTH_BOTTOM)) * (plot.y1 - plot.y0)];
    const now = Math.min(p.t, TIME_SPAN);
    const level = Math.max(GROWTH_BOTTOM, -sharedAt(rho, now));
    const stairs: Point[] = [at(0, GROWTH_BOTTOM)];
    lossTimes(rho).forEach((time, i) => {
      if (time > now) return;
      stairs.push(at(rolledAt(time), GROWTH_BOTTOM + i), at(rolledAt(time), GROWTH_BOTTOM + i + 1));
    });
    const dot = at(rolledAt(now), level);
    stairs.push(dot);
    const text = written(level);
    const wide = roomOf(ctx.pen, ctx.st, text, num).w;
    // the written difference stands right of the end of the line, at the height of its point, where nothing of the line is; with no room there, it stands at the right
    // edge of the plot, above the line when the line is low and under its point when it is high
    const fits = dot[0] + GROWTH_HEAD_GAP + wide <= plot.x1 + num;
    const own = fits
      ? { x: dot[0] + GROWTH_HEAD_GAP, y: Math.min(plot.y1 - num / 2, dot[1] + num * 0.9), align: "left" as CanvasTextAlign }
      : { x: plot.x1 + num, y: Math.max(plot.y0 + num / 2 + GROWTH_GAP, dot[1] - num * 1.4), align: "right" as CanvasTextAlign };
    // with the name of what it shows over it the graph is read as a whole, and the difference written at its end is not: that number has no name there
    const named = p.term > 0.5;
    const out: Ink = {
      lines: [
        { pts: [[plot.x0, plot.y0], [plot.x1, plot.y0]], tone: "muted", weight: THIN, through: true },
        { pts: [[plot.x0, plot.y0], [plot.x0, plot.y1]], tone: "muted", weight: THIN, through: true },
        { pts: stairs, tone: "two", weight: HEAVY },
      ],
      dots: [{ at: dot, px: GROWTH_HEAD_PX, tone: "two" }],
      texts: [
        ...(named ? [] : [{ s: text, ...own, tone: "ink" as const, role: "number" as const }]),
        { s: word("gap.name"), x: p.x0, y: p.y1 - row / 2, tone: "muted", align: "left" },
        { s: word("turns.name"), x: p.x1, y: p.y0 + row / 2, tone: "muted", align: "right" },
        ...(p.term > 0.5 ? [{ s: word("chaos.name"), x: plot.x0 + 2, y: plot.y1 - main / 2 - 1, tone: "ink" as const, align: "left" as CanvasTextAlign, role: "main" as const }] : []),
      ],
    };
    for (const t of GROWTH_TICKS()) {
      const [x, y] = at(t, GROWTH_BOTTOM);
      out.lines?.push({ pts: [[x, y], [x, y - GROWTH_TICK_LEN]], tone: "muted", weight: THIN, through: true });
      out.texts?.push({ s: plainTo(t, 0), x, y: y - GROWTH_TICK_LEN - GROWTH_GAP - num / 2, tone: "muted", align: "center", role: "number" });
    }
    for (const power of POWERS) {
      const [x, y] = at(0, power);
      out.lines?.push({ pts: [[x, y], [x - GROWTH_TICK_LEN, y]], tone: "muted", weight: THIN, through: true });
      out.texts?.push({ s: powerOf(power), x: x - 1.6, y, tone: "muted", align: "right", role: "number" });
    }
    return out;
  },
  { t: 0, heat: STRONG, term: 0 },
);

// --- the space of states: a picture in three dimensions under the canvas, driven by the held values of this item ---

const SPACE_PROPS = ["x0", "y0", "x1", "y1", "tau", "tau2", "from", "a1", "a2", "h1", "h2", "heat", "gap", "older", "trail", "keep", "axes"] as const;
export type SpaceProp = (typeof SPACE_PROPS)[number];

/** nothing is drawn on the canvas; the box it takes is what the checks see */
export const spaceItem: LayerItem<SpaceProp> = {
  kind: "layer",
  props: SPACE_PROPS,
  defaults: { tau: 0, tau2: 0, from: 0, a1: 0, a2: 0, h1: 0, h2: 0, heat: STRONG, gap: 1, older: 1, trail: 0, keep: 0, axes: 1 },
  marks: (_ctx: Ctx, p) => [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }],
};
