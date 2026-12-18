import { MARK_SLOTS } from "@/scenes/fractals/juliaBActs";
import { LAYER_INSET, planeEdge } from "@/scenes/fractals/juliaKit";
import type { Kit } from "@/scenes/fractals/orbitKit";
import { sDot, sLine, sRing } from "@/scenes/kit";
import { frameBox, unitPx } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { heightOf, widthOf } from "@/scenes/stage/measure";
import { mapIn } from "@/scenes/stage/parts";
import { half, spaceAt } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import type { C } from "@/systems/escape";
import { isWhole, testedValue } from "@/systems/juliaSets";
import { dustIntervals } from "@/systems/similar";

/**
 * the parts of the second half of the page on Julia sets that the shared builder does not know: the frames of its pictures on the wide and the narrow stage, the marks that
 * the values of c are tested with (a solid mark where the figure is whole, an empty one where it is dust), the rows of the Cantor dust, and the way a plane of the chapter
 * is put in a frame. every text on these parts is a word id of the page or a number, so the file holds no sentence
 */

/** the frames of a picture, in percent of the field, for each stage */
export type Where = { wide: Frame; narrow: Frame };

const frameFor = (s: Sheet, where: Where): Frame => (s.narrow ? where.narrow : where.wide);
/** the box of a frame on the stage of this sheet */
export const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, frameFor(s, where));
/** the box of a plane in a frame: the frame less the room over it for the name of the vertical axis */
export const planeBoxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, frameFor(s, where), planeEdge(s.narrow));

// --- the marks of the plane of values ---

const MARK_DOT_PX = 3.5;
const MARK_RING_PX = 3.5;
const MARK_RING_WEIGHT = 1.5;

type FrameProps = "x0" | "y0" | "x1" | "y1";

/** the line round the figures of a plane that stand a little in from its edge, as the layer under it does: what the marks of a plane declare besides the marks themselves */
function innerFrame(p: Record<FrameProps, number>, r: number): Mark {
  const d = (p.x1 - p.x0) * LAYER_INSET;
  const [x0, y0, x1, y1] = [p.x0 + d, p.y0 + d, p.x1 - d, p.y1 - d];
  return { pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], r, through: true };
}

type ZoneProps = "zx0" | "zy0" | "zx1" | "zy1";
const ZONE_DEFAULTS = { zx0: 0, zy0: 0, zx1: 0, zy1: 0 };

/**
 * the room the name of the horizontal axis takes at the right end of a plane, with a margin: a mark of the plane is left out where it would stand under that name, as the
 * plate of the name would hide it, and the item then draws nothing the name has to be kept off
 */
export function nameZone(s: Sheet, kit: Kit): Box {
  const { gap, pad } = spaceAt(unitPx(s.narrow));
  const [b, zero] = [kit.plane.box, kit.at(null, [0, 0])[1]];
  const width = widthOf(s, s.book.word("axis.right"), "label") * ZONE_WIDTH;
  return { x0: b.x1 - width - 2 * (gap + pad), y0: zero, x1: b.x1, y1: zero + heightOf(s, "label") + 2 * (gap + pad) + gap };
}
// the name is measured a little wider than the table of widths of a glyph says
const ZONE_WIDTH = 1.2;

/** a mark at a value of c: a dot where the figure for it is whole, a ring where it is dust; none under the name of the axis. it says whether it was drawn */
function markAt(ctx: Ctx, p: Record<FrameProps | ZoneProps, number>, spec: PlaneSpec, c: C, whole: boolean): Point | null {
  const [x, y] = mapIn(markBox(p), spec, c[0], c[1]);
  if (x >= p.zx0 && x <= p.zx1 && y >= p.zy0 && y <= p.zy1) return null;
  if (whole) sDot(ctx.pen, ctx.st, x, y, MARK_DOT_PX, ROLE_TONES.two());
  else sRing(ctx.pen, ctx.st, x, y, MARK_RING_PX / ctx.st.unit, ROLE_TONES.one(), MARK_RING_WEIGHT);
  return [x, y];
}

/** the marks that are drawn, as the marks the item declares: each a point the size of its sign */
function declared(p: Record<FrameProps | ZoneProps, number>, spec: PlaneSpec, cs: C[], st: { unit: number }): Mark[] {
  return cs.flatMap((c): Mark[] => {
    const [x, y] = mapIn(markBox(p), spec, c[0], c[1]);
    return x >= p.zx0 && x <= p.zx1 && y >= p.zy0 && y <= p.zy1 ? [] : [{ pts: [[x, y]], r: MARK_RING_PX / st.unit + MARK_RING_WEIGHT / st.unit }];
  });
}

const markBox = (p: Record<FrameProps, number>): Box => ({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 });

type TriedProps = FrameProps | ZoneProps | "n" | `re${number}` | `im${number}`;

/**
 * the marks the point c has left on the plane of the values: `n` marks have been laid, the last `MARK_SLOTS` of them kept in the places `re0`, `im0`, `re1`, ... which the acts
 * of the step set. each is a solid mark where the figure for it is whole and an empty one where it has fallen to dust, so the trail itself says what was found
 */
export function triedItem(spec: PlaneSpec): CustomItem<TriedProps> {
  const slots = Array.from({ length: MARK_SLOTS }, (_, k) => k);
  const props: TriedProps[] = ["x0", "y0", "x1", "y1", "zx0", "zy0", "zx1", "zy1", "n", ...slots.map((k): TriedProps => `re${k}`), ...slots.map((k): TriedProps => `im${k}`)];
  const cs = (p: Record<TriedProps, number>): C[] => slots.slice(0, Math.min(MARK_SLOTS, Math.round(p.n))).map((k): C => [p[`re${k}`], p[`im${k}`]]);
  return {
    kind: "custom",
    props,
    defaults: Object.fromEntries(props.filter((name) => !["x0", "y0", "x1", "y1"].includes(name)).map((name) => [name, 0])),
    draw: (ctx: Ctx, p: Record<TriedProps, number>) => {
      for (const c of cs(p)) markAt(ctx, p, spec, c, isWhole(c));
    },
    marks: ({ st }: Ctx, p: Record<TriedProps, number>): Mark[] => [innerFrame(p, half(st, 1)), ...declared(p, spec, cs(p), st)],
  };
}

type TestedProps = FrameProps | ZoneProps | "count";

/** the values of the sequence of tested values for a window, each with whether the figure for it is whole, worked out once as far as they are asked for: the sequence is the same at every opening of the page */
const SEQUENCE = new Map<PlaneSpec, { c: C; whole: boolean }[]>();

/** the first `count` values of the sequence of tested values for a window, each with whether the figure for it is whole */
export function testedOf(spec: PlaneSpec, count: number): { c: C; whole: boolean }[] {
  const known = SEQUENCE.get(spec) ?? [];
  for (let k = known.length; k < count; k += 1) {
    const c = testedValue(k, spec);
    known.push({ c, whole: isWhole(c) });
  }
  SEQUENCE.set(spec, known);
  return known.slice(0, count);
}

/** the values of c tested so far: the first `count` of the sequence, each a solid mark where the figure is whole and an empty one where it is dust */
export function testedItem(spec: PlaneSpec): CustomItem<TestedProps> {
  const shown = (p: Record<TestedProps, number>) => testedOf(spec, Math.max(0, Math.round(p.count)));
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "zx0", "zy0", "zx1", "zy1", "count"],
    defaults: { ...ZONE_DEFAULTS, count: 0 },
    draw: (ctx: Ctx, p: Record<TestedProps, number>) => {
      for (const { c, whole } of shown(p)) markAt(ctx, p, spec, c, whole);
    },
    marks: ({ st }: Ctx, p: Record<TestedProps, number>): Mark[] => [innerFrame(p, half(st, 1)), ...declared(p, spec, shown(p).map(({ c }) => c), st)],
  };
}

/** the props of the room under the name of the axis, for a pose */
export const zoneProps = (zone: Box): Record<ZoneProps, number> => ({ zx0: zone.x0, zy0: zone.y0, zx1: zone.x1, zy1: zone.y1 });

// --- the Cantor dust ---

type DustProps = "x0" | "y0" | "x1" | "gap";
/** the rows of the Cantor dust the picture shows: the whole segment and the four steps of throwing out the middle thirds */
export const DUST_ROWS = 5;
const DUST_WEIGHT = 2;

const dustLines = (p: Record<DustProps, number>): C[][] =>
  Array.from({ length: DUST_ROWS }, (_, k) => dustIntervals(k).map(([a, b]): C[] => [[p.x0 + a * (p.x1 - p.x0), p.y0 - k * p.gap], [p.x0 + b * (p.x1 - p.x0), p.y0 - k * p.gap]])).flat();

/** the rows of the Cantor dust of the chapter on similarity (`dustIntervals`), a segment at the top and under it a row for each step: from (`x0`, `y0`) to (`x1`, `y0`), `gap` apart */
export const dustRows = (colour: () => string): CustomItem<DustProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "gap"],
  draw: ({ pen, st }: Ctx, p: Record<DustProps, number>) => {
    for (const line of dustLines(p)) sLine(pen, st, line, colour(), DUST_WEIGHT);
  },
  marks: ({ st }: Ctx, p: Record<DustProps, number>): Mark[] => dustLines(p).map((pts): Mark => ({ pts, r: half(st, DUST_WEIGHT) })),
});
