import { INK, MUTED, SKY } from "@/lib/draw";
import { sLine, sText } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { fit, half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { textMark } from "@/scenes/stage/parts";
import { plain } from "@/scenes/stage/plain";
import { sizeOf } from "@/scenes/stage/type";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/** custom items of this page: the speedometer; the axes, curves, tables and stairs every chapter uses are the stage's (`src/scenes/stage/parts.ts`) */

export { plain };
export { MORPH, TABLES, axesOf, curveOf, mapIn, stairsOf, tableOf } from "@/scenes/stage/parts";
export type { AxesSpec, Range } from "@/scenes/stage/parts";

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
type Text = { s: string; x: number; y: number; align: CanvasTextAlign };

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
