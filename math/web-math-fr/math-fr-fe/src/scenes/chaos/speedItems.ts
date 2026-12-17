import { INK, MUTED, SKY } from "@/lib/draw";
import { plain } from "@/scenes/chaos/speedNumber";
import { lerp, sLine, sText } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { fit, half, plateBox } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Lazy } from "@/scenes/stage/prepare";
import { sizeOf } from "@/scenes/stage/type";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/** custom items of the page: axes with numbers, curves, the speedometer, tables and stairs; every text they draw has a declared box */

export { plain };

// the weight of the lines of axes and ticks, the length of a tick, the gaps of the numbers from the axes
const AXIS_W = 1;
const TICK = 0.9;
const NUM_GAP = 1.6;
// two numbers of an axis may stand this near a line of text, in stage units, before the lower one is left out
const NUMBER_SLACK = 0.2;
const CURVE_SAMPLES = 40;
const LEAST_BELOW = 3;
const BELOW_PX = 15;

/** a graph: what its box stands for */
export type Range = { xMax: number; yMin: number; yMax: number };
export type AxesSpec = Range & { xTicks: number[]; yTicks: number[]; xNumbers?: boolean };
type BoxProps = "x0" | "y0" | "x1" | "y1";
type Frame = Record<BoxProps, number>;

/** where the value v at the moment t stands in a graph box */
export const mapIn = (b: Frame, r: Range, t: number, v: number): Point => [b.x0 + (t / r.xMax) * (b.x1 - b.x0), b.y0 + ((v - r.yMin) / (r.yMax - r.yMin)) * (b.y1 - b.y0)];

const textMark = (ctx: Ctx, s: string, x: number, y: number, align: CanvasTextAlign): Mark => ({ box: plateBox(ctx.pen, ctx.st, s, { x, y, align }, sizeOf(ctx.st, "number")) });

type Text = { s: string; x: number; y: number; align: CanvasTextAlign };

function axesParts(ctx: Ctx, p: Frame, spec: AxesSpec): { lines: Point[][]; texts: Text[] } {
  const zero = mapIn(p, spec, 0, 0)[1];
  const below = fit(ctx.st, LEAST_BELOW, BELOW_PX);
  const lines: Point[][] = [[[p.x0, zero], [p.x1, zero]], [[p.x0, p.y0], [p.x0, p.y1]]];
  const texts: Text[] = [];
  for (const t of spec.xTicks) {
    const x = mapIn(p, spec, t, 0)[0];
    lines.push([[x, zero], [x, zero - TICK]]);
    if (spec.xNumbers !== false) texts.push({ s: plain(t), x, y: zero - below, align: "center" });
  }
  // the numbers of a short graph stand no nearer than a line of text: from the top down, one that would touch the one above it is left out
  const pitch = Math.max(ctx.st.least, Math.round(sizeOf(ctx.st, "number") * ctx.st.unit)) / ctx.st.unit - NUMBER_SLACK;
  let above = Infinity;
  for (const v of [...spec.yTicks].reverse()) {
    const y = mapIn(p, spec, 0, v)[1];
    lines.push([[p.x0, y], [p.x0 - TICK, y]]);
    if (above - y < pitch) continue;
    texts.push({ s: plain(v), x: p.x0 - NUM_GAP, y, align: "right" });
    above = y;
  }
  return { lines, texts };
}

/** the two axes of a graph with a tick and a number at each marked value */
export const axesOf = (spec: AxesSpec): CustomItem<BoxProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: (ctx: Ctx, p: Record<BoxProps, number>) => {
    const { lines, texts } = axesParts(ctx, p, spec);
    for (const pts of lines) sLine(ctx.pen, ctx.st, pts, MUTED, AXIS_W);
    for (const t of texts) sText(ctx.pen, ctx.st, t.s, t.x, t.y, MUTED, t.align, sizeOf(ctx.st, "number"));
  },
  marks: (ctx: Ctx, p: Record<BoxProps, number>) => {
    const { lines, texts } = axesParts(ctx, p, spec);
    return [...lines.map((pts): Mark => ({ pts, r: half(ctx.st, AXIS_W) })), ...texts.map((t) => textMark(ctx, t.s, t.x, t.y, t.align))];
  },
});

/** the share of a morph that a value of `mix` reaches: the prop runs from 0 to this, so it takes a second */
export const MORPH = 60;

type CurveProps = BoxProps | "upTo" | "mix";

/** a curve of one function, or of two that the prop `mix` turns from the first into the second, drawn up to the moment `upTo` */
export const curveOf = (spec: Range, fns: ((t: number) => number)[], colour: () => string, weight: number): CustomItem<CurveProps> => {
  const points = (p: Record<CurveProps, number>): Point[] => {
    const k = Math.max(1, Math.ceil((CURVE_SAMPLES * p.upTo) / spec.xMax));
    const m = Math.max(0, Math.min(1, p.mix / MORPH));
    return Array.from({ length: k + 1 }, (_, i): Point => {
      const t = (p.upTo * i) / k;
      return mapIn(p, spec, t, fns.length > 1 ? lerp(fns[0](t), fns[1](t), m) : fns[0](t));
    });
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "upTo", "mix"],
    draw: ({ pen, st }: Ctx, p: Record<CurveProps, number>) => {
      if (p.upTo > 0) sLine(pen, st, points(p), colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<CurveProps, number>) => (p.upTo > 0 ? [{ pts: points(p), r: half(st, weight) }] : []),
  };
};

// the speedometer: a half circle from 0 to this speed, a mark every few metres a second, the speeds that carry numbers
export const DIAL_MAX = 25;
const DIAL_STEP = 5;
const DIAL_TICK = 1.2;
const DIAL_ARC = 24;
const NEEDLE = 0.82;
const KMH = 3.6;
const RING_PX = 17;
const RING_LEAST = 3.4;
const NUMBER_AT = [0, 10, 20];
const KMH_AT = [10, 20];
const NEEDLE_W = 2;

type DialProps = "x" | "y" | "r" | "v" | "kmh";

const onDial = (p: Record<DialProps, number>, radius: number, v: number): Point => {
  const angle = Math.PI * (1 - v / DIAL_MAX);
  return [p.x + radius * Math.cos(angle), p.y + radius * Math.sin(angle)];
};

function dialParts(ctx: Ctx, p: Record<DialProps, number>) {
  const ring = fit(ctx.st, RING_LEAST, RING_PX);
  const arc = Array.from({ length: DIAL_ARC + 1 }, (_, i): Point => onDial(p, p.r, (DIAL_MAX * i) / DIAL_ARC));
  const ticks = Array.from({ length: DIAL_MAX / DIAL_STEP + 1 }, (_, i): Point[] => [onDial(p, p.r, i * DIAL_STEP), onDial(p, p.r + DIAL_TICK, i * DIAL_STEP)]);
  const needle: Point[] = [[p.x, p.y], onDial(p, p.r * NEEDLE, p.v)];
  const texts: (Text & { tone: string })[] = [
    ...NUMBER_AT.map((v) => ({ s: plain(v), x: onDial(p, p.r + ring, v)[0], y: onDial(p, p.r + ring, v)[1], align: "center" as CanvasTextAlign, tone: "muted" })),
    ...(p.kmh > 0.5 ? KMH_AT.map((v) => ({ s: plain(Math.round(v * KMH)), x: onDial(p, p.r + 2 * ring, v)[0], y: onDial(p, p.r + 2 * ring, v)[1], align: "center" as CanvasTextAlign, tone: "sky" })) : []),
  ];
  return { lines: [arc, ...ticks], needle, texts };
}

/** the speedometer: the arc, its marks, the numbers of the scales and the needle at the speed v; the second ring of numbers, in kilometres an hour, shows while `kmh` is 1 */
export const dialItem: CustomItem<DialProps> = {
  kind: "custom",
  props: ["x", "y", "r", "v", "kmh"],
  draw: (ctx: Ctx, p: Record<DialProps, number>) => {
    const { lines, needle, texts } = dialParts(ctx, p);
    for (const pts of lines) sLine(ctx.pen, ctx.st, pts, MUTED, 1);
    sLine(ctx.pen, ctx.st, needle, INK, NEEDLE_W);
    for (const t of texts) sText(ctx.pen, ctx.st, t.s, t.x, t.y, t.tone === "sky" ? SKY : MUTED, t.align, sizeOf(ctx.st, "number"));
  },
  marks: (ctx: Ctx, p: Record<DialProps, number>) => {
    const { lines, needle, texts } = dialParts(ctx, p);
    return [...lines.map((pts): Mark => ({ pts, r: half(ctx.st, 1) })), { pts: needle, r: half(ctx.st, NEEDLE_W) }, ...texts.map((t) => textMark(ctx, t.s, t.x, t.y, t.align))];
  },
};

type TableProps = "x0" | "y0" | "dx" | "dy" | "show" | "data";

/** the cells of every table of the page, worked out when first asked for; the pose of a table names its cells by their place in this list */
export const TABLES: Lazy<string[][]>[] = [];

/** a table of cells that the pose spaces; the cells of the first `show` columns are drawn, and `data` says which cells they are */
export const tableOf = (colour: () => string): CustomItem<TableProps> => {
  const shown = (p: Record<TableProps, number>) =>
    TABLES[Math.round(p.data)]().flatMap((row, r) => row.flatMap((s, c) => (c < p.show && s !== "" ? [{ s, x: p.x0 + c * p.dx, y: p.y0 - r * p.dy }] : [])));
  return {
    kind: "custom",
    props: ["x0", "y0", "dx", "dy", "show", "data"],
    draw: ({ pen, st }: Ctx, p: Record<TableProps, number>) => shown(p).forEach((t) => sText(pen, st, t.s, t.x, t.y, colour(), "center", sizeOf(st, "number"))),
    marks: (ctx: Ctx, p: Record<TableProps, number>) => shown(p).map((t) => textMark(ctx, t.s, t.x, t.y, "center")),
  };
};

/** the outline of the sums of a speed graph: the speed taken at the start of each piece, or at its end */
export const stairsOf = (spec: Range, speed: (t: number) => number, piece: number, end: boolean, colour: () => string): CustomItem<BoxProps> => {
  const outline = (p: Frame): Point[] => {
    const n = Math.round(spec.xMax / piece);
    const stairs = Array.from({ length: n }, (_, k): Point[] => {
      const v = speed(end ? (k + 1) * piece : k * piece);
      return [mapIn(p, spec, k * piece, v), mapIn(p, spec, (k + 1) * piece, v)];
    }).flat();
    return [mapIn(p, spec, 0, 0), ...stairs, mapIn(p, spec, spec.xMax, 0)];
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<BoxProps, number>) => sLine(pen, st, outline(p), colour(), 1),
    marks: ({ st }: Ctx, p: Record<BoxProps, number>) => [{ pts: outline(p), r: half(st, 1) }],
  };
};
