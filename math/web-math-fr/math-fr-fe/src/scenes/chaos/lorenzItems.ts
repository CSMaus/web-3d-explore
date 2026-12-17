import { FAINT, INK, MUTED, ONE, SKY, TWO, blend } from "@/lib/draw";
import { L } from "@/lib/lang";
import { lerp, sBox, sFrame, sLine, sRing, sText, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import { drawArrow } from "@/scenes/stage/arrow";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { GAP, PAPER_FROM, PAPER_SPAN, SAMPLE, WEATHER_TOP, STRONG, gapWritten, heatNear, lossTimes, partedAt, sharedAt, splitShared, startDigits, tenfoldTurns, turnsOf, weatherOf, weatherPartedAt, wingsOf, xAt } from "@/systems/lorenzStory";

/**
 * the drawings of the Lorenz page's own items. each stands in a box of four values, x0, y0, x1 and y1, and draws only
 * inside it, so the same item serves the wide stage and the narrow one, and its box is what it declares
 */
type Corner = "x0" | "y0" | "x1" | "y1";
type Corners = Record<Corner, number>;

const SIZE = 2.2;
const THIN = 1;
const CURVE = 2;
const HEAVY = 3;
const EDGE = 0.8;

// the numbers the page asks the reader to compare are set larger: this size on the stage, never under this many pixels
const BIG = 4.4;
const BIG_PX = 18;

const boxOf = (p: Corners): Box => ({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 });
const boxMarks = (_ctx: Ctx, p: Corners): Mark[] => [{ box: boxOf(p) }];
/** the height of a line of text on this stage */
const rowOf = (pen: Ctx["pen"], st: Stage) => roomOf(pen, st, "", SIZE).h;
/** the size of the larger numbers on this stage */
const bigOf = (st: Stage) => Math.max(BIG, BIG_PX / st.unit);

/** the width and height of a text on the stage, measured in the font `sText` draws with, without drawing anything */
function roomOf(pen: Ctx["pen"], st: Stage, s: string, size: number) {
  const px = Math.max(st.least, Math.round(size * st.unit));
  pen.ctx.font = `${px}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  return { w: pen.ctx.measureText(s).width / st.unit, h: px / st.unit };
}

/** text that never leaves its box sideways: moved in by what would stick out */
function put(pen: Ctx["pen"], st: Stage, box: Box, s: string, x: number, y: number, colour: string, align: CanvasTextAlign, size = SIZE) {
  const { w } = roomOf(pen, st, s, size);
  const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
  const shift = Math.max(box.x0 - left, 0) - Math.max(left + w - box.x1, 0);
  sText(pen, st, s, x + shift, y, colour, align, size);
}

/** the box a text takes when drawn at a point with an alignment */
function textBox(pen: Ctx["pen"], st: Stage, s: string, x: number, y: number, align: CanvasTextAlign): Box {
  const { w, h } = roomOf(pen, st, s, SIZE);
  const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
  return { x0: left, y0: y - h / 2, x1: left + w, y1: y + h / 2 };
}

/**
 * a name that stands at a point: text in a colour read when it is drawn, which declares the box it takes. it is an
 * item, not a label, so it fades with the step but the checks of labels never meet it on its way
 */
export const noteOf = (text: () => string, colour: () => string, align: CanvasTextAlign): CustomItem<"x" | "y"> => ({
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<"x" | "y", number>) => sText(pen, st, text(), p.x, p.y, colour(), align, SIZE),
  marks: ({ pen, st }: Ctx, p: Record<"x" | "y", number>): Mark[] => [{ box: textBox(pen, st, text(), p.x, p.y, align) }],
});

/** the turns the roll has made, written at a point, as the number `value` */
export const counterItem: CustomItem<"x" | "y" | "value"> = {
  kind: "custom",
  props: ["x", "y", "value"],
  draw: ({ pen, st }: Ctx, p: Record<"x" | "y" | "value", number>) => sText(pen, st, L("Turns of the roll: {{n}}", { n: Math.round(p.value) }), p.x, p.y, INK, "left", SIZE),
  marks: ({ pen, st }: Ctx, p: Record<"x" | "y" | "value", number>): Mark[] => [{ box: textBox(pen, st, L("Turns of the roll: {{n}}", { n: Math.round(p.value) }), p.x, p.y, "left") }],
};

// the time the tapes and the scale of the page show
export const TIME_SPAN = 32;

// the person and the machine
const PERSON_SHARE = 0.2;
const PERSON_WIDTH = 0.3;
const HEAD = 0.2;
const MACHINE_TOP = 0.8;
const SLOT_HEIGHT = 0.37;
const REEL = 0.16;

/** a person at a machine, drawn plainly: a head, a body, arms and legs, and a box with two reels and a slot the paper comes out of */
export const deskItem: CustomItem<Corner> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Corners) => {
    const w = p.x1 - p.x0;
    const h = p.y1 - p.y0;
    const pw = Math.min(w * PERSON_SHARE, h * PERSON_WIDTH);
    const cx = p.x0 + pw / 2;
    const head = pw * HEAD;
    const neck = p.y0 + h * MACHINE_TOP - head;
    const hip = p.y0 + h * SLOT_HEIGHT;
    sRing(pen, st, cx, neck + head, head, INK, CURVE);
    sLine(pen, st, [[cx, neck], [cx, hip]], INK, CURVE);
    sLine(pen, st, [[p.x0, hip + (neck - hip) / 2], [cx, neck - head], [p.x0 + pw, hip + (neck - hip) / 2]], INK, CURVE);
    sLine(pen, st, [[p.x0, p.y0], [cx, hip], [p.x0 + pw, p.y0]], INK, CURVE);
    const m0 = p.x0 + pw * 1.4;
    sFrame(pen, st, m0, p.y0, p.x1, p.y0 + h * MACHINE_TOP, INK, CURVE);
    const reel = Math.min((p.x1 - m0) * REEL, h * REEL);
    sRing(pen, st, m0 + (p.x1 - m0) * 0.3, p.y0 + h * 0.62, reel, MUTED, THIN);
    sRing(pen, st, m0 + (p.x1 - m0) * 0.7, p.y0 + h * 0.62, reel, MUTED, THIN);
    sLine(pen, st, [[m0, hip], [p.x1, hip]], TWO, HEAVY);
  },
  marks: boxMarks,
};

// the paper strip: the weather as a line, and where it sits in its box
const PAPER_PAD = 0.8;
const PAPER_MARGIN = 1.4;
const WEATHER_LINE = 1.6;

const weatherPoint = (p: Corners, series: Float64Array, i: number): Point => {
  const w = p.x1 - p.x0 - 2 * PAPER_PAD;
  const amp = (p.y1 - p.y0) / 2 - PAPER_MARGIN;
  return [p.x0 + PAPER_PAD + ((i * SAMPLE) / PAPER_SPAN) * w, (p.y0 + p.y1) / 2 + (series[i] / WEATHER_TOP) * amp];
};

/** the column of the strip where the two weathers part */
export const splitAt = (p: Corners): Point => [p.x0 + PAPER_PAD + (weatherPartedAt() / PAPER_SPAN) * (p.x1 - p.x0 - 2 * PAPER_PAD), p.y1];

/** where a row of the weather is drawn up to, in units of time: a line of the first run, a line of the run typed in from the middle, and the column where they part */
export const paperItem: CustomItem<Corner | "a" | "b" | "mark"> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "a", "b", "mark"],
  draw: ({ pen, st }: Ctx, p: Record<Corner | "a" | "b" | "mark", number>) => {
    const { first, second } = weatherOf();
    sFrame(pen, st, p.x0, p.y0, p.x1, p.y1, MUTED, THIN);
    sLine(pen, st, [[p.x0, (p.y0 + p.y1) / 2], [p.x1, (p.y0 + p.y1) / 2]], FAINT, THIN);
    const upTo = (t: number) => Math.min(first.length - 1, Math.floor(t / SAMPLE));
    const run = (series: Float64Array, from: number, to: number) => {
      const pts: Point[] = [];
      for (let i = Math.floor(from / SAMPLE); i <= upTo(to); i += 1) pts.push(weatherPoint(p, series, i));
      return pts;
    };
    const one = run(first, 0, p.a);
    if (one.length > 1) sLine(pen, st, one, ONE, WEATHER_LINE);
    const two = run(second, PAPER_FROM, p.b);
    if (two.length > 1) sLine(pen, st, two, TWO, WEATHER_LINE);
    if (p.mark > 0 && p.b >= weatherPartedAt()) {
      const [x] = splitAt(p);
      sLine(pen, st, [[x, p.y0], [x, p.y1]], INK, CURVE);
    }
  },
  marks: boxMarks,
};

// the two numbers of the rounding: what the machine kept, what it printed
const KEPT = "0.506127";
const PRINTED = "0.506";
const CUT = 5;

type RoundedProps = Corner | "tx" | "ty";
// the room kept between the rows of the rounding, and how far over the strip the arrow's last drop is
const ROUND_GAP = 0.6;
const ROUND_SPACE = 1.5;
const DROP = 4;

/**
 * where the rows of the rounding stand. in a box wide enough each name stands beside its number; in a narrow box the
 * name stands over its number and the numbers are set against the right edge. the foot is under the digits cut off, and the
 * arrow leaves it downwards, past the right of every text, then turns toward the point it ends at
 */
function roundedRows(pen: Ctx["pen"], st: Stage, p: Record<RoundedProps, number>) {
  const row = rowOf(pen, st);
  const size = bigOf(st);
  const tall = roomOf(pen, st, "0", size).h;
  const labelW = Math.max(...[L("In the machine"), L("Printed, typed in")].map((n) => roomOf(pen, st, n, SIZE).w));
  const headW = roomOf(pen, st, KEPT.slice(0, CUT), size).w;
  const tailW = roomOf(pen, st, KEPT.slice(CUT), size).w;
  const beside = p.x1 - p.x0 >= labelW + row + headW + tailW;
  const numX = beside ? p.x0 + labelW + row : p.x1 - headW - tailW;
  const keptY = beside ? p.y1 - tall / 2 : p.y1 - row - ROUND_GAP - tall / 2;
  const keptLabel = beside ? keptY : p.y1 - row / 2;
  const printedLabel = beside ? keptY - tall * 1.6 : keptY - tall / 2 - ROUND_SPACE - row / 2;
  const printedY = beside ? printedLabel : printedLabel - row / 2 - ROUND_GAP - tall / 2;
  const foot: Point = [numX + headW + tailW / 2, keptY - tall / 2 - EDGE];
  const turn = p.ty + Math.min(DROP, (foot[1] - p.ty) / 2);
  return { size, numX, keptY, keptLabel, printedLabel, printedY, headW, foot, way: [foot, [foot[0], turn], [p.tx, turn]] as Point[] };
}

/** the number the machine kept over the one it printed, the digits cut off in the second colour, and an arrow from them to a point */
export const roundedItem: CustomItem<RoundedProps> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "tx", "ty"],
  draw: ({ pen, st }: Ctx, p: Record<RoundedProps, number>) => {
    const r = roundedRows(pen, st, p);
    const box = boxOf(p);
    put(pen, st, box, L("In the machine"), p.x0, r.keptLabel, MUTED, "left");
    put(pen, st, box, L("Printed, typed in"), p.x0, r.printedLabel, MUTED, "left");
    put(pen, st, box, KEPT.slice(0, CUT), r.numX, r.keptY, INK, "left", r.size);
    put(pen, st, box, KEPT.slice(CUT), r.numX + r.headW, r.keptY, TWO, "left", r.size);
    put(pen, st, box, PRINTED, r.numX, r.printedY, INK, "left", r.size);
    sLine(pen, st, r.way, TWO, CURVE);
    drawArrow(pen, st, r.way[r.way.length - 1], [p.tx, p.ty], TWO, CURVE);
  },
  marks: ({ pen, st }: Ctx, p: Record<RoundedProps, number>): Mark[] => [{ box: boxOf(p) }, { pts: [...roundedRows(pen, st, p).way, [p.tx, p.ty]], r: half(st, CURVE) * 2 }],
};

// the pot: water, a flame under it, heat on its way up, the water as particles going round
const FLAME_SHARE = 0.22;
const FLAMES = 5;
const FLAME_REACH = 0.9;
const ARROWS = 4;
const PARTICLES = 12;
const RING_SHARE = 0.36;
const RING_WIDTH = 0.3;
const PARTICLE = 3;
const QUIET_SPIN = 0.3;
const POT_TOP = 0.08;
const TITLE_ROWS = 1.5;
const STOVE = 0.4;
const SWATCH = 1.6;
const SWATCH_SHARE = 0.7;

type PotProps = Corner | "fire" | "rise" | "swirl" | "say" | "turns" | "spin" | "heat";
export const POT_PROPS: readonly PotProps[] = ["x0", "y0", "x1", "y1", "fire", "rise", "swirl", "say", "turns", "spin", "heat"];

/**
 * a pot of water in section: the stove under it, the flame, the heat going up through it, the water going round as
 * particles warm at the bottom and cool at the top. the title of the roll stands over the lid, never on the water
 */
export const potItem: CustomItem<PotProps> = {
  kind: "custom",
  props: POT_PROPS,
  draw: ({ pen, st }: Ctx, p: Record<PotProps, number>) => {
    const w = p.x1 - p.x0;
    const h = p.y1 - p.y0;
    const row = rowOf(pen, st);
    const base = p.y0 + h * FLAME_SHARE;
    const lid = p.y1 - Math.max(h * POT_TOP, row * TITLE_ROWS);
    sLine(pen, st, [[p.x0, p.y0 + STOVE], [p.x1, p.y0 + STOVE]], MUTED, CURVE);
    sLine(pen, st, [[p.x0, lid], [p.x0, base], [p.x1, base], [p.x1, lid]], MUTED, CURVE);
    sLine(pen, st, [[p.x0, base], [p.x1, base]], TWO, HEAVY);
    sLine(pen, st, [[p.x0, lid], [p.x1, lid]], SKY, CURVE);
    const tongue = (w / FLAMES) * FLAME_REACH;
    if (p.fire > 0.01) {
      for (let k = 0; k < FLAMES; k += 1) {
        const left = p.x0 + (w * (k + 0.5)) / FLAMES - tongue / 2;
        const tall = (base - p.y0 - 1.5) * p.fire * (k % 2 === 0 ? 1 : 0.7);
        sLine(pen, st, [[left, base - 0.6], [left + tongue / 2, base - 0.6 - tall], [left + tongue, base - 0.6]], TWO, CURVE);
      }
    }
    withAlpha(pen, p.rise, () => {
      for (let k = 0; k < ARROWS; k += 1) {
        const x = p.x0 + (w * (k + 0.5)) / ARROWS;
        drawArrow(pen, st, [x, base + 1], [x, base + (lid - base) * 0.35], TWO, THIN);
      }
    });
    withAlpha(pen, p.swirl, () => {
      const cx = (p.x0 + p.x1) / 2;
      const cy = (base + lid) / 2;
      const r = Math.min(w * RING_WIDTH, (lid - base) * RING_SHARE);
      sRing(pen, st, cx, cy, r, FAINT, THIN);
      for (let k = 0; k < PARTICLES; k += 1) {
        const a = 2 * Math.PI * (k / PARTICLES + p.turns);
        const warm = (1 - Math.sin(a)) / 2;
        const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        const [px, py] = st.at(x, y);
        pen.dot(px, py, PARTICLE, blend(SKY, TWO, warm));
      }
    });
    if (p.say > 0.5 && Math.abs(p.spin) > QUIET_SPIN) put(pen, st, boxOf(p), p.spin > 0 ? L("Rolls anticlockwise") : L("Rolls clockwise"), (p.x0 + p.x1) / 2, (lid + p.y1) / 2, INK, "center");
  },
  marks: boxMarks,
};

/** what the two colours of the water mean, one under the other in a box too narrow for them side by side, else in one row */
export const legendItem: CustomItem<Corner> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Corners) => {
    const row = rowOf(pen, st);
    const names: [string, string][] = [[L("Warm water"), TWO], [L("Cooled water"), SKY]];
    const side = Math.max(SWATCH, row * SWATCH_SHARE);
    const entry = Math.max(...names.map(([n]) => roomOf(pen, st, n, SIZE).w)) + side * 2;
    const inline = p.x1 - p.x0 >= entry * 2 + row;
    const mid = (p.y0 + p.y1) / 2;
    names.forEach(([name, colour], k) => {
      const x = inline ? p.x0 + k * (entry + row) : p.x0;
      const y = inline ? mid : mid + (k === 0 ? 1 : -1) * row * 0.9;
      sBox(pen, st, x, y - side / 2, x + side, y + side / 2, colour);
      put(pen, st, boxOf(p), name, x + side * 2, y, MUTED, "left");
    });
  },
  marks: boxMarks,
};

/** the difference between the two starts, written out, in the middle of its box: it loses a zero each time it grows tenfold */
export const gapItem: CustomItem<Corner | "t" | "heat"> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "t", "heat"],
  draw: ({ pen, st }: Ctx, p: Record<Corner | "t" | "heat", number>) => {
    const text = L("Difference: {{n}}", { n: gapWritten(heatNear(p.heat), p.t) });
    put(pen, st, boxOf(p), text, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, TWO, "center");
  },
  marks: boxMarks,
};

// the two starts as numbers: four rows of text and one of the digits shared
const NUMBER_ROWS = 5;

/** the first number of each start; the digits the two still share are in the page's ink, the rest in the second start's colour */
export const digitsItem: CustomItem<Corner | "t" | "heat"> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "t", "heat"],
  draw: ({ pen, st }: Ctx, p: Record<Corner | "t" | "heat", number>) => {
    const rho = heatNear(p.heat);
    const shared = sharedAt(rho, p.t);
    const row = rowOf(pen, st);
    const step = Math.min(row * 1.3, (p.y1 - p.y0) / NUMBER_ROWS);
    const at = (k: number) => p.y1 - step * (k + 0.5);
    const box = boxOf(p);
    const show = (name: string, k: number, gap: number, own: string) => {
      put(pen, st, box, name, p.x0, at(k), own, "left");
      const [head, tail] = splitShared(xAt(rho, gap, p.t), shared);
      put(pen, st, box, head, p.x0, at(k + 1), INK, "left");
      const headW = roomOf(pen, st, head, SIZE).w;
      put(pen, st, box, tail, p.x0 + headW, at(k + 1), own, "left");
    };
    show(L("First start"), 0, 0, ONE);
    show(L("Second start"), 2, GAP, TWO);
    put(pen, st, box, L("Digits shared: {{n}}", { n: shared }), p.x0, at(NUMBER_ROWS - 1), MUTED, "left");
  },
  marks: boxMarks,
};

// the tapes: two rows of bands, each band the wing a start is on, the names of the rows, and the legend
const BAND = 2.6;
const SWATCH_SIZE = 1.8;
const SWATCH_GAP = 1.2;
const LEGEND_STEP = 0.5;
const WINGS_COLOURS = { right: ONE, left: SKY };

/** a row of bands, one for each wing the path is on, up to a time, in a strip of the box */
function band(pen: Ctx["pen"], st: Stage, p: Corners, y: number, wings: Int8Array, upTo: number) {
  const end = Math.min(wings.length - 1, Math.floor(upTo / SAMPLE));
  const at = (t: number) => p.x0 + (t / TIME_SPAN) * (p.x1 - p.x0);
  let from = 0;
  for (let i = 1; i <= end + 1; i += 1) {
    if (i > end || wings[i] !== wings[from]) {
      const colour = wings[from] > 0 ? WINGS_COLOURS.right : WINGS_COLOURS.left;
      sBox(pen, st, at(from * SAMPLE), y - BAND / 2, at(Math.min(i * SAMPLE, upTo)), y + BAND / 2, colour);
      from = i;
    }
  }
}

type TapeProps = Corner | "t1" | "t2" | "other" | "rows" | "names" | "heat";
const TAPE_PROPS: readonly TapeProps[] = ["x0", "y0", "x1", "y1", "t1", "t2", "other", "rows", "names", "heat"];

/**
 * one or two rows of bands against time, up to the times t1 and t2. with `other` at 0 both rows are the first start;
 * with it at 1 the second row is the second start, and the place where the two part for good is marked on both.
 * `names` 1 writes first run and second run over the rows, 2 first start and second start
 */
export const tapeItem: CustomItem<TapeProps> = {
  kind: "custom",
  props: TAPE_PROPS,
  draw: ({ pen, st }: Ctx, p: Record<TapeProps, number>) => {
    const rho = heatNear(p.heat || STRONG);
    const row = rowOf(pen, st);
    const box = boxOf(p);
    const second = p.other > 0.5 ? GAP : 0;
    const two = p.rows > 1;
    const named = p.names > 0;
    const block = (named ? row + BAND / 2 : 0) + BAND / 2 + SWATCH_GAP;
    const firstY = p.y1 - SWATCH_GAP - (named ? row + BAND / 2 : BAND / 2);
    const secondY = firstY - block - BAND / 2 + (named ? 0 : BAND / 2);
    const names = p.names > 1 ? [L("First start"), L("Second start")] : [L("First run"), L("Second run")];
    if (named) put(pen, st, box, names[0], p.x0, firstY + BAND / 2 + row / 2, MUTED, "left");
    band(pen, st, p, firstY, wingsOf(rho, 0), p.t1);
    let lowest = firstY - BAND / 2;
    if (two) {
      if (named) put(pen, st, box, names[1], p.x0, secondY + BAND / 2 + row / 2, MUTED, "left");
      band(pen, st, p, secondY, wingsOf(rho, second), p.t2);
      lowest = secondY - BAND / 2;
      const parted = partedAt(rho);
      if (second > 0 && Math.min(p.t1, p.t2) >= parted) {
        const x = p.x0 + (parted / TIME_SPAN) * (p.x1 - p.x0);
        sLine(pen, st, [[x, secondY - BAND / 2], [x, firstY + BAND / 2]], INK, CURVE);
        put(pen, st, box, L("Parted"), x, lowest - row / 2 - SWATCH_GAP, INK, "center");
        lowest -= row + SWATCH_GAP;
      }
    }
    const legendY = Math.max(p.y0 + row / 2, lowest - row / 2 - SWATCH_GAP);
    [[WINGS_COLOURS.right, L("Anticlockwise")], [WINGS_COLOURS.left, L("Clockwise")]].forEach(([colour, name], i) => {
      const x = p.x0 + i * LEGEND_STEP * (p.x1 - p.x0);
      sBox(pen, st, x, legendY - SWATCH_SIZE / 2, x + SWATCH_SIZE, legendY + SWATCH_SIZE / 2, colour);
      put(pen, st, box, name, x + SWATCH_SIZE + SWATCH_GAP, legendY, MUTED, "left");
    });
  },
  marks: boxMarks,
};

// the tape of the digits lost: a line against time, a tick where each digit is lost, and the digits left written over it
const LOST_TICK = 1.4;
const LOST_LEVELS = 2;
const LOST_PITCH = 1.3;
const LOST_MARGIN = 0.3;

/** the line of time up to t, with a tick and the digits still shared at each moment a digit was lost */
export const lostItem: CustomItem<Corner | "t" | "heat"> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "t", "heat"],
  draw: ({ pen, st }: Ctx, p: Record<Corner | "t" | "heat", number>) => {
    const rho = heatNear(p.heat);
    const row = rowOf(pen, st);
    const box = boxOf(p);
    const y = p.y0 + LOST_TICK + EDGE;
    const at = (t: number) => p.x0 + EDGE + (t / TIME_SPAN) * (p.x1 - p.x0 - 2 * EDGE);
    sLine(pen, st, [[at(0), y], [at(TIME_SPAN), y]], MUTED, THIN);
    sLine(pen, st, [[at(0), y], [at(Math.min(p.t, TIME_SPAN)), y]], INK, CURVE);
    const times = lossTimes(rho);
    // each mark is a tick on the line with its number over it. two numbers whose ticks stand closer than a number is wide
    // part to either side of their ticks; failing that a number goes up a level, where no tick of another passes through it
    const spots: LostSpot[] = [];
    times.forEach((time, i) => {
      if (time > p.t) return;
      const name = String(startDigits() - 1 - i);
      const base: LostSpot = { name, x: at(time), half: roomOf(pen, st, name, SIZE).w / 2, level: 0, side: "center" };
      let chosen = base;
      if (!lostFits(base, spots)) {
        const last = spots[spots.length - 1];
        const apart: LostSpot = { ...base, side: "left" };
        const before: LostSpot | null = last && last.level === 0 ? { ...last, side: "right" } : null;
        if (before && lostFits(before, spots.slice(0, -1)) && lostFits(apart, [...spots.slice(0, -1), before])) {
          spots[spots.length - 1] = before;
          chosen = apart;
        } else {
          chosen = [1, 2].map((level): LostSpot => ({ ...base, level })).find((s) => lostFits(s, spots)) ?? { ...base, level: LOST_LEVELS - 1 };
        }
      }
      spots.push(chosen);
    });
    for (const s of spots) {
      const lift = s.level * row * LOST_PITCH;
      sLine(pen, st, [[s.x, y - LOST_TICK], [s.x, y + LOST_TICK + lift]], TWO, CURVE);
      put(pen, st, box, s.name, s.x + lostShift(s), y + LOST_TICK + row / 2 + EDGE + lift, TWO, s.side);
    }
  },
  marks: boxMarks,
};

type LostSpot = { name: string; x: number; half: number; level: number; side: "left" | "center" | "right" };
// a number that stands to one side of its tick keeps this far from it, so two numbers of ticks close together are not read as one
const LOST_PAD = 1.2;
/** how far a number is moved from its tick: away from it on the side it stands on */
const lostShift = (s: LostSpot) => (s.side === "left" ? LOST_PAD : s.side === "right" ? -LOST_PAD : 0);
/** the stretch a number covers along the line: centred on its tick, or running from it to one side */
const lostReach = (s: LostSpot): [number, number] => {
  const from = s.x + lostShift(s);
  return s.side === "left" ? [from, from + s.half * 2] : s.side === "right" ? [from - s.half * 2, from] : [from - s.half, from + s.half];
};
/** whether a number at its spot stands clear of the others: of the numbers of its own level, and of the ticks that pass through its level or that its own tick passes through */
const lostFits = (s: LostSpot, others: LostSpot[]) =>
  others.every((o) => {
    const [a0, a1] = lostReach(s);
    const [b0, b1] = lostReach(o);
    if (o.level === s.level) return a1 + LOST_MARGIN <= b0 || b1 + LOST_MARGIN <= a0;
    if (o.level > s.level) return o.x < a0 - LOST_MARGIN || o.x > a1 + LOST_MARGIN;
    return s.x < b0 - LOST_MARGIN || s.x > b1 + LOST_MARGIN;
  });

// the scale of the thermometer: the digits measured against the turns the two pots stay together. it runs from half a
// step before the first mark to half a step after the last, so the marks stand evenly over the whole width
const SCALE_MARKS = 3;
const SCALE_PAD = 0.5;
const scaleFrom = () => turnsOf(startDigits()) - (turnsOf(startDigits() + 1) - turnsOf(startDigits())) * SCALE_PAD;
const scaleTo = () => turnsOf(startDigits() + SCALE_MARKS) + (turnsOf(startDigits() + 1) - turnsOf(startDigits())) * SCALE_PAD;
const MARK_R = 2;
const MARK_SHARE = 0.2;
const SCALE_ROWS = 6;
const CELL_GAP = 0.6;

/** where the scale puts a number of turns along a box */
const turnX = (p: Corners, turns: number) => lerp(p.x0 + EDGE, p.x1 - EDGE, (turns - scaleFrom()) / (scaleTo() - scaleFrom()));

/**
 * a line of turns the pots stay together, with a mark for each digit measured up to `sel` and its digits under it;
 * between two marks stand the tenfold step under the line and the turns it buys over it, and over all the turns bought
 */
export const scaleItem: CustomItem<Corner | "sel" | "first" | "term"> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "sel", "first", "term"],
  draw: ({ pen, st }: Ctx, p: Record<Corner | "sel" | "first" | "term", number>) => {
    const row = rowOf(pen, st);
    const size = bigOf(st);
    const box = boxOf(p);
    // seven rows spread over the whole box: the title of the turns, their sums, the steps over the line, the line,
    // the tenfold factors, the digits, the title of the digits
    const space = (p.y1 - p.y0 - row) / SCALE_ROWS;
    const mid = (p.y0 + p.y1) / 2;
    const [overSteps, overSums, underFactors, underDigits] = [mid + space, mid + space * 2, mid - space, mid - space * 2];
    const radius = Math.min(space * MARK_SHARE, MARK_R);
    sLine(pen, st, [[turnX(p, scaleFrom()), mid], [turnX(p, scaleTo()), mid]], MUTED, CURVE);
    put(pen, st, box, L("Turns together"), p.x0, p.y1 - row / 2, MUTED, "left");
    put(pen, st, box, L("Digits measured"), p.x0, p.y0 + row / 2, MUTED, "left");
    const shown = Math.round(p.sel) - p.first;
    for (let k = 0; k <= shown; k += 1) {
      const digits = p.first + k;
      const x = turnX(p, turnsOf(digits));
      sRing(pen, st, x, mid, radius, INK, CURVE);
      sLine(pen, st, [[x, mid - radius], [x, underDigits + roomOf(pen, st, "0", size).h / 2 + EDGE]], MUTED, THIN);
      put(pen, st, box, String(digits), x, underDigits, INK, "center", size);
      if (k > 0) {
        const before = turnX(p, turnsOf(digits - 1));
        sLine(pen, st, [[before + radius, mid], [x - radius, mid]], TWO, HEAVY);
        put(pen, st, box, `+${tenfoldTurns()}`, (before + x) / 2, overSteps, TWO, "center");
        put(pen, st, box, "×10", (before + x) / 2, underFactors, TWO, "center");
      }
    }
    if (shown > 0) {
      const [from, to] = [turnX(p, turnsOf(p.first)), turnX(p, turnsOf(p.first + shown))];
      put(pen, st, box, `+${Math.round(turnsOf(p.first + shown) - turnsOf(p.first))}`, (from + to) / 2, overSums, TWO, "center");
    }
    if (p.term > 0.5) put(pen, st, box, L("Chaos"), p.x1, underFactors, INK, "right");
  },
  marks: boxMarks,
};

/** the digits the two starts share lost one by one: a row of cells, each one tenfold step of the difference, filled as they are made */
export const stepsItem: CustomItem<Corner | "value"> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "value"],
  draw: ({ pen, st }: Ctx, p: Record<Corner | "value", number>) => {
    const cells = startDigits();
    const wide = (p.x1 - p.x0) / cells;
    for (let k = 0; k < cells; k += 1) {
      const left = p.x0 + wide * k + CELL_GAP / 2;
      sBox(pen, st, left, p.y0, left + wide - CELL_GAP, p.y1, k < Math.round(p.value) ? TWO : FAINT);
      sFrame(pen, st, left, p.y0, left + wide - CELL_GAP, p.y1, MUTED, THIN);
    }
  },
  marks: boxMarks,
};
