import { PLATE } from "@/scenes/chaos/speedColours";
import type { Tone } from "@/scenes/chaos/speedColours";
import { MUTED } from "@/lib/draw";
import { canvasFont, clamp01, lerp, sBox, sDot, sLine, sRing, sText, withAlpha } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half, plateBox, spaceOf } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { pixelsOf, sizeOf } from "@/scenes/stage/type";
import type { Role } from "@/scenes/stage/type";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/**
 * the way every shared item of the page is made: a list of shapes worked out from the values of the pose, drawn as
 * they stand and declared as what a label and the checks of layout keep clear of. a shape with `a` below the
 * least opacity is neither drawn nor declared
 */
export type Values = Record<string, number>;

/** where an item stands: the centre of its box on the stage and its scale; its own units are those of scale 1 */
export type Place = { x: number; y: number; k: number };

// the centre of the wide stage (100 by 57, the field itself), where an item stands that no pose places
const CENTRE_X = 50;
const CENTRE_Y = 28.5;

/** the stage point of a place in an item's own units, measured from the centre of its box, up and to the right; a place that leaves `x`, `y` or `k` out stands at the declared default */
export const spot = (p: Partial<Values>, lx: number, ly: number): Point => {
  const k = p.k ?? 1;
  return [(p.x ?? CENTRE_X) + k * lx, (p.y ?? CENTRE_Y) + k * ly];
};

/**
 * the size of an item's box at scale 1, as a part of a layout takes it. an item whose text stands outside its box by a number of pixels, which
 * do not grow with the scale, gives `room`: that room in pixels, left, right, top, bottom, for the sizes of text of a stage in pixels; `placeIn`
 * keeps it clear, so the item fills its frame with its text
 */
export type Size = { w: number; h: number; room?: (text: { main: number; number: number; label: number }) => { l: number; r: number; t: number; b: number } };

/** how far along a count has come for the one at this place in a row: 0 before it, 1 once it is past */
export const arrived = (count: number, index: number): number => clamp01(count - index);

// the opacity below which a shape is left out, the pieces of a dashed line, the width of the line of a shape
const SEEN = 0.01;
const DASHES = 24;
const WEIGHT = 1;
const DOT_PX = 3;

type Base = { a?: number };
export type Shape = Base &
  (
    | { kind: "line"; pts: Point[]; tone: Tone; weight?: number; dash?: boolean }
    | { kind: "dot"; at: Point; r?: number; tone: Tone }
    | { kind: "ring"; at: Point; r: number; tone: Tone; weight?: number }
    | { kind: "fill"; from: Point; to: Point; tone: Tone }
    | { kind: "text"; s: string; at: Point; align?: CanvasTextAlign; tone: Tone; role?: Role }
  );

const pieces = (pts: Point[]): Point[][] =>
  pts.slice(1).flatMap((to, i) => {
    const from = pts[i];
    return Array.from({ length: DASHES }, (_, n): Point[] => [[lerp(from[0], to[0], n / DASHES), lerp(from[1], to[1], n / DASHES)], [lerp(from[0], to[0], (n + 1) / DASHES), lerp(from[1], to[1], (n + 1) / DASHES)]]).filter((_, n) => n % 2 === 0);
  });

function paint({ pen, st }: Ctx, s: Shape): void {
  if (s.kind === "line") {
    if (s.pts.length < 2) return;
    if (s.dash) pieces(s.pts).forEach((seg) => sLine(pen, st, seg, s.tone(), s.weight ?? WEIGHT));
    else sLine(pen, st, s.pts, s.tone(), s.weight ?? WEIGHT);
  } else if (s.kind === "dot") sDot(pen, st, s.at[0], s.at[1], s.r ?? DOT_PX, s.tone());
  else if (s.kind === "ring") sRing(pen, st, s.at[0], s.at[1], s.r, s.tone(), s.weight ?? WEIGHT);
  else if (s.kind === "fill") sBox(pen, st, s.from[0], s.from[1], s.to[0], s.to[1], s.tone());
  else sText(pen, st, s.s, s.at[0], s.at[1], s.role === "label" ? MUTED : s.tone(), s.align ?? "center", sizeOf(st, s.role ?? "number"));
}

function markOf({ pen, st }: Ctx, s: Shape): Mark | null {
  if (s.kind === "line") return s.pts.length < 2 ? null : { pts: s.pts, r: half(st, s.weight ?? WEIGHT) };
  if (s.kind === "dot") return { pts: [s.at], r: (s.r ?? DOT_PX) / st.unit };
  if (s.kind === "ring") return { pts: [s.at], r: s.r + half(st, s.weight ?? WEIGHT) };
  if (s.kind === "fill") return { box: { x0: Math.min(s.from[0], s.to[0]), y0: Math.min(s.from[1], s.to[1]), x1: Math.max(s.from[0], s.to[0]), y1: Math.max(s.from[1], s.to[1]) } };
  if (!s.s.trim()) return null;
  return { box: plateBox(pen, st, s.s, { x: s.at[0], y: s.at[1], align: s.align ?? "center" }, sizeOf(st, s.role ?? "number")) };
}

const shown = (shapes: Shape[]): Shape[] => shapes.filter((s) => (s.a ?? 1) >= SEEN);

/**
 * the width of a text on the stage, in stage units, measured without drawing anything: only the font of the pen is set. (`roomOf` of the engine
 * draws an empty text at the corner of the stage to set the font, which the checks of layout would take for a text of the item at that corner)
 */
export function widthOf({ pen, st }: Ctx, s: string, role: Role): number {
  const font = canvasFont(Math.max(st.least, Math.round(sizeOf(st, role) * st.unit)));
  // the width of a text in a font does not change, so it is measured once: the items measure the same texts again in every frame
  const key = `${font}|${s}`;
  let px = MEASURED.get(key);
  if (px === undefined) {
    pen.ctx.font = font;
    px = pen.ctx.measureText(s).width;
    if (MEASURED.size >= MEASURED_MOST) MEASURED.clear();
    MEASURED.set(key, px);
  }
  return px / st.unit;
}
const MEASURED = new Map<string, number>();
const MEASURED_MOST = 4000;

/** the lines a text breaks into at its spaces, so that none is wider than `width` stage units unless a single word is */
export function wrapText(ctx: Ctx, s: string, role: Role, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of s.split(" ").filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && widthOf(ctx, next, role) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** a text on a plate of the page's ground, so a line of the same item that passes under it does not cross it: the plate, then the text */
export function plated(ctx: Ctx, shapes: Shape[], s: string, at: Point, tone: Tone, a: number, align: CanvasTextAlign = "center", role: Role = "number"): void {
  const { st } = ctx;
  const [w, h, pad] = [widthOf(ctx, s, role), pixelsOf(st, role) / st.unit, spaceOf(st).pad];
  const left = align === "right" ? at[0] - w : align === "center" ? at[0] - w / 2 : at[0];
  shapes.push({ kind: "fill", from: [left - pad, at[1] - h / 2 - pad], to: [left + w + pad, at[1] + h / 2 + pad], tone: PLATE, a });
  shapes.push({ kind: "text", s, at, align, tone, role, a });
}

/** the declared defaults of an item with these properties: 0 for each, `x` and `y` the centre of the wide stage, `k` 1, then `extra` */
export const defaultsOf = (props: readonly string[], extra: Values = {}): Values => ({ ...Object.fromEntries(props.map((name) => [name, 0])), x: CENTRE_X, y: CENTRE_Y, k: 1, ...extra });

/** the values of a pose with the declared defaults under them, so a pose that leaves a property out reads its default and never NaN */
export const given = (defaults: Values, pose: Partial<Values>): Values => {
  const out: Values = { ...defaults };
  for (const [name, value] of Object.entries(pose)) if (value !== undefined) out[name] = value;
  return out;
};

/**
 * an item of the engine's `custom` kind whose look is the shapes `build` gives for the values of the pose. `defaults` gives the
 * properties whose value is not 0 where no pose gives it; `x`, `y` and `k` are always declared: the centre of the wide stage, scale 1
 */
export function itemOf(props: readonly string[], build: (ctx: Ctx, p: Values) => Shape[], defaults: Values = {}): CustomItem {
  return {
    kind: "custom",
    props,
    defaults: defaultsOf(props, defaults),
    draw: (ctx: Ctx, p: Values) => {
      for (const s of shown(build(ctx, p))) withAlpha(ctx.pen, s.a ?? 1, () => paint(ctx, s));
    },
    marks: (ctx: Ctx, p: Values) => shown(build(ctx, p)).flatMap((s) => markOf(ctx, s) ?? []),
  };
}
