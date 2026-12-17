import { sBox, sLine, sText, withAlpha } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half, plateBox } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import { sizeOf } from "@/scenes/stage/type";
import type { Role } from "@/scenes/stage/type";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/**
 * the drawing of the custom items of the page on the stage: an item says what it holds (lines, filled boxes, dots and texts) and the same list is
 * drawn and declared, so what is drawn is always what the layout checks see. a text is set in a kind of the shared sizes of text, never in a size of its own
 */
type Look = { tone?: Tone; colour?: string; alpha?: number };
export type Ink = {
  lines?: (Look & { pts: Point[]; weight: number; through?: boolean })[];
  boxes?: (Look & { box: Box })[];
  dots?: (Look & { at: Point; px: number })[];
  texts?: (Look & { s: string; x: number; y: number; align?: CanvasTextAlign; role?: Role })[];
};

// a part drawn at less than this opacity is not declared
const SEEN = 0.05;
const RING_POINTS = 24;

const colourOf = (look: Look): string => look.colour ?? ROLE_TONES[look.tone ?? "ink"]();

/** the points of a circle */
export const circle = (cx: number, cy: number, r: number, n = RING_POINTS): Point[] =>
  Array.from({ length: n + 1 }, (_, i): Point => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)]);

/** the outline of a box as a line */
export const outline = (b: Box): Point[] => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0]];

/** an arrow head of this size at the end of a line from `from` to `to`, as two short lines */
export function head(from: Point, to: Point, size: number): Point[][] {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  return [-1, 1].map((side): Point[] => [to, [to[0] + Math.cos(angle + Math.PI + side * 0.5) * size, to[1] + Math.sin(angle + Math.PI + side * 0.5) * size]]);
}

function paint(ctx: Ctx, ink: Ink): void {
  const { pen, st } = ctx;
  for (const b of ink.boxes ?? []) withAlpha(pen, b.alpha ?? 1, () => sBox(pen, st, b.box.x0, b.box.y0, b.box.x1, b.box.y1, colourOf(b)));
  for (const l of ink.lines ?? []) withAlpha(pen, l.alpha ?? 1, () => sLine(pen, st, l.pts, colourOf(l), l.weight));
  for (const d of ink.dots ?? []) {
    withAlpha(pen, d.alpha ?? 1, () => {
      const [px, py] = st.at(d.at[0], d.at[1]);
      pen.dot(px, py, d.px, colourOf(d));
    });
  }
  for (const t of ink.texts ?? []) withAlpha(pen, t.alpha ?? 1, () => sText(pen, st, t.s, t.x, t.y, colourOf(t), t.align ?? "center", sizeOf(st, t.role ?? "label")));
}

function marksOf(ctx: Ctx, ink: Ink): Mark[] {
  const { pen, st } = ctx;
  return [
    ...(ink.boxes ?? []).filter((b) => (b.alpha ?? 1) > SEEN).map((b): Mark => ({ box: b.box })),
    ...(ink.lines ?? []).filter((l) => (l.alpha ?? 1) > SEEN).map((l): Mark => ({ pts: l.pts, r: half(st, l.weight), ...(l.through ? { through: true } : {}) })),
    ...(ink.dots ?? []).filter((d) => (d.alpha ?? 1) > SEEN).map((d): Mark => ({ pts: [d.at], r: d.px / st.unit })),
    ...(ink.texts ?? []).filter((t) => (t.alpha ?? 1) > SEEN && t.s.trim()).map((t): Mark => ({ box: plateBox(pen, st, t.s, { x: t.x, y: t.y, align: t.align ?? "center" }, sizeOf(st, t.role ?? "label")) })),
  ];
}

/** a custom item that draws a list of parts worked out from its values; `defaults` are the values a property has where nothing gives it one */
export function inkItem<P extends string>(props: readonly P[], parts: (ctx: Ctx, p: Record<P, number>) => Ink, defaults?: { [K in P]?: number }): CustomItem<P> {
  return {
    kind: "custom",
    props,
    ...(defaults ? { defaults } : {}),
    draw: (ctx, p) => paint(ctx, parts(ctx, p)),
    marks: (ctx, p) => marksOf(ctx, parts(ctx, p)),
  };
}

/** a name or a number set at a point as an item of the scene (not a label, so it may stand in a picture in space); its text is read when it is drawn */
export function noteItem(text: () => string, tone: Tone, align: CanvasTextAlign, role: Role = "label"): CustomItem<"x" | "y"> {
  return inkItem(["x", "y"] as const, (_ctx, p) => ({ texts: [{ s: text(), x: p.x, y: p.y, tone, align, role }] }));
}
