import { sRing, sLine, withAlpha } from "@/scenes/kit";
import { drawArrow } from "@/scenes/stage/arrow";
import { grabRadius } from "@/scenes/stage/drag";
import { frameBox, graphEdge, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { numberOf } from "@/scenes/stage/items";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { mapIn } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { plainTo } from "@/scenes/stage/plain";
import { planeEdge } from "@/scenes/stage/planeAxes";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { abs, degrees, holdIn, squares, turns } from "@/systems/complex";
import type { C } from "@/systems/complex";

/**
 * the parts of the page on iteration on the plane that the shared builder does not know and that more than one chapter of the fractals topic names: chapters 7 to 10 take
 * the plane with the axes "right" and "up", a point with the segment of its distance and the arc of its angle, the orbit of a point as dots joined by arrows with numbers,
 * the unit circle and the disc inside it, a point that is dragged and held where the step says, a hop along a line of numbers, and a formula whose numbers follow the picture.
 * every text on these parts is a word id of the page or a number, so the file holds no sentence. every part is built by the wide and by the narrow sheet in the same order;
 * what follows a dragged point is set by links, which read the drawn picture, so it can never disagree with it. the maths of a point is `src/systems/complex.ts`
 */

// the colours of the two outcomes, one for the whole topic: the start that stays and the start that runs away
export const STAY_TONE: Tone = "two";
export const ESCAPE_TONE: Tone = "one";

/** the number of degrees after a number, with no space, as the text of the page sets it: 90° */
export const degreesText = (value: number): string => `${Math.round(value)}°`;
/** a distance as a number of at most two digits after the decimal sign of the page */
export const distanceText = (value: number): string => plainTo(value, 2);

/** a part of a formula in the colour of a role: the colour is read when the formula is made */
export const inRole = (tone: Tone, tex: string): string => `\\textcolor{${ROLE_TONES[tone]()}}{${tex}}`;
/** a number in a formula with at most `digits` digits after the point, never a negative zero */
export const texNumber = (value: number, digits = 2): string => String(Number(value.toFixed(digits)));
/** the letter i of a complex number, upright as in the text of the page */
export const TEX_I = "\\mathrm{i}";
/** the degree sign after a number in a formula, the same sign as in the text of the page */
export const texDegrees = (value: number): string => `${Math.round(value)}\\text{°}`;

// --- numbers carried by one value ---

/**
 * several numbers in one value: a formula of the stage follows one value, and a record that holds the sum of two points follows six numbers. each number is held to a
 * `step` between `-span` and `span`, so what a formula writes is what was packed, and a value that is set directly (a link gives it as it is) is never in between
 */
export function packer(count: number, step: number, span: number): { pack: (values: number[]) => number; unpack: (value: number) => number[] } {
  const levels = Math.round((2 * span) / step) + 1;
  return {
    pack: (values) => values.reduce((all, v, i) => all + Math.max(0, Math.min(levels - 1, Math.round((v + span) / step))) * levels ** i, 0),
    unpack: (value) => Array.from({ length: count }, (_, i) => Number((Math.floor(value / levels ** i) % levels * step - span).toFixed(6))),
  };
}

// --- items ---

const WEIGHT = 2;

const sample = (from: number, to: number, count: number, at: (t: number) => Point): Point[] => Array.from({ length: count + 1 }, (_, i) => at(from + ((to - from) * i) / count));

type RingProps = "x" | "y";
// the ring is drawn at this radius in pixels: it marks the point as one to take, and its marks are exactly the circle, so a number or a label keeps clear of it; the reach of
// the point is the larger `GRAB_PX`, which the page takes through `dragOf`
const RING_PX = 11;
/** the faint ring round a dragged point that says it can be taken */
export const RING: CustomItem<RingProps> = {
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<RingProps, number>) => sRing(pen, st, p.x, p.y, RING_PX / st.unit, ROLE_TONES.muted(), 1),
  // the ring is a circle, which is drawn as the box round it, so that is what it declares
  marks: ({ st }: Ctx, p: Record<RingProps, number>): Mark[] => [{ box: { x0: p.x - RING_PX / st.unit, y0: p.y - RING_PX / st.unit, x1: p.x + RING_PX / st.unit, y1: p.y + RING_PX / st.unit } }],
};

export type ArcProps = "cx" | "cy" | "r" | "a0" | "a1";
const ARC_PIECES = 24;
const arcPoints = (p: Record<ArcProps, number>): Point[] => (p.r > 0 && p.a1 !== p.a0 ? sample(p.a0, p.a1, ARC_PIECES, (a) => [p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a)]) : []);

/** an arc round (`cx`, `cy`) of radius `r` from the angle `a0` to `a1` (radians, turning counterclockwise); with `head` the end carries an arrowhead, as a turn does */
export const arcOf = (colour: () => string, weight: number, head: boolean): CustomItem<ArcProps> => ({
  kind: "custom",
  props: ["cx", "cy", "r", "a0", "a1"],
  draw: ({ pen, st }: Ctx, p: Record<ArcProps, number>) => {
    const pts = arcPoints(p);
    if (pts.length < 2) return;
    sLine(pen, st, pts, colour(), weight);
    if (head) drawArrow(pen, st, pts[pts.length - 2], pts[pts.length - 1], colour(), weight);
  },
  marks: ({ st }: Ctx, p: Record<ArcProps, number>): Mark[] => {
    const pts = arcPoints(p);
    return pts.length > 1 ? [{ pts, r: half(st, weight) }] : [];
  },
});

export type CircleProps = "cx" | "cy" | "r";
const CIRCLE_PIECES = 72;
const circlePoints = (p: Record<CircleProps, number>): Point[] => sample(0, 2 * Math.PI, CIRCLE_PIECES, (a) => [p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a)]);

/** a circle round (`cx`, `cy`) of radius `r`, drawn as a line; with `dashed` as dashes */
export const circleOf = (colour: () => string, weight: number): CustomItem<CircleProps> => ({
  kind: "custom",
  props: ["cx", "cy", "r"],
  draw: ({ pen, st }: Ctx, p: Record<CircleProps, number>) => sLine(pen, st, circlePoints(p), colour(), weight),
  marks: ({ st }: Ctx, p: Record<CircleProps, number>): Mark[] => [{ pts: circlePoints(p), r: half(st, weight) }],
});

// the opacity of a filled region: the figure and the labels over it stay clear
const FILL_ALPHA = 0.2;
/** a disc round (`cx`, `cy`) of radius `r`, filled faintly; it declares no mark, so labels stand over it */
export const discOf = (colour: () => string): CustomItem<CircleProps> => ({
  kind: "custom",
  props: ["cx", "cy", "r"],
  draw: ({ pen, st }: Ctx, p: Record<CircleProps, number>) => {
    withAlpha(pen, FILL_ALPHA, () => {
      pen.ctx.fillStyle = colour();
      pen.ctx.beginPath();
      pen.ctx.arc(st.px(p.cx), st.py(p.cy), p.r * st.unit, 0, 2 * Math.PI);
      pen.ctx.fill();
    });
  },
  // the fill declares its outline only, so a label stands over it while the circle that bounds it is kept clear
  marks: ({ st }: Ctx, p: Record<CircleProps, number>): Mark[] => [{ pts: circlePoints(p), r: half(st, 1) }],
});

type EndProps = "x0" | "y0" | "x1" | "y1";
const DASH = 1.6;
const DASH_GAP = 1.2;
const dashesOf = (p: Record<EndProps, number>): Point[][] => {
  const length = Math.hypot(p.x1 - p.x0, p.y1 - p.y0);
  if (length < 1e-6) return [];
  const [ux, uy] = [(p.x1 - p.x0) / length, (p.y1 - p.y0) / length];
  const out: Point[][] = [];
  for (let at = 0; at < length; at += DASH + DASH_GAP) out.push([[p.x0 + ux * at, p.y0 + uy * at], [p.x0 + ux * Math.min(length, at + DASH), p.y0 + uy * Math.min(length, at + DASH)]]);
  return out;
};

/** a dashed line from (`x0`, `y0`) to (`x1`, `y1`): the line that is not a figure, told from a solid one without colour */
export const dashedOf = (colour: () => string, weight: number): CustomItem<EndProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<EndProps, number>) => {
    for (const dash of dashesOf(p)) sLine(pen, st, dash, colour(), weight);
  },
  marks: ({ st }: Ctx, p: Record<EndProps, number>): Mark[] => (Math.hypot(p.x1 - p.x0, p.y1 - p.y0) > 1e-6 ? [{ pts: [[p.x0, p.y0], [p.x1, p.y1]], r: half(st, weight) }] : []),
});

type HopProps = EndProps | "rise";
const HOP_PIECES = 16;
const hopPoints = (p: Record<HopProps, number>): Point[] =>
  Math.hypot(p.x1 - p.x0, p.y1 - p.y0) < 1e-6
    ? []
    : sample(0, 1, HOP_PIECES, (t): Point => [(1 - t) ** 2 * p.x0 + 2 * t * (1 - t) * ((p.x0 + p.x1) / 2) + t ** 2 * p.x1, (1 - t) ** 2 * p.y0 + 2 * t * (1 - t) * ((p.y0 + p.y1) / 2 + p.rise) + t ** 2 * p.y1]);

/** a hop from one point to another: a curve rising `rise` over the middle with an arrowhead at its end, the step of an orbit along a line of numbers */
export const hopOf = (colour: () => string, weight: number): CustomItem<HopProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "rise"],
  draw: ({ pen, st }: Ctx, p: Record<HopProps, number>) => {
    const pts = hopPoints(p);
    if (pts.length < 2) return;
    sLine(pen, st, pts.slice(0, -2), colour(), weight);
    drawArrow(pen, st, pts[pts.length - 3], pts[pts.length - 1], colour(), weight);
  },
  marks: ({ st }: Ctx, p: Record<HopProps, number>): Mark[] => {
    const pts = hopPoints(p);
    return pts.length > 1 ? [{ pts, r: half(st, weight) }] : [];
  },
});

type LoopProps = "x" | "y" | "r";
const LOOP_FROM = -Math.PI / 2 + 0.5;
const LOOP_TO = (3 * Math.PI) / 2 - 0.5;
const loopPoints = (p: Record<LoopProps, number>): Point[] => sample(LOOP_FROM, LOOP_TO, HOP_PIECES * 2, (a) => [p.x + p.r * Math.cos(a), p.y + p.r + p.r * Math.sin(a)]);

/** a loop that starts and ends at (`x`, `y`) and stands above it, of radius `r`, with an arrowhead at its end: a step of an orbit that stays where it is */
export const loopOf = (colour: () => string, weight: number): CustomItem<LoopProps> => ({
  kind: "custom",
  props: ["x", "y", "r"],
  draw: ({ pen, st }: Ctx, p: Record<LoopProps, number>) => {
    const pts = loopPoints(p);
    sLine(pen, st, pts.slice(0, -2), colour(), weight);
    drawArrow(pen, st, pts[pts.length - 3], pts[pts.length - 1], colour(), weight);
  },
  marks: ({ st }: Ctx, p: Record<LoopProps, number>): Mark[] => [{ pts: loopPoints(p), r: half(st, weight) }],
});

/** a hop or a loop with this weight and the colour of a role, an item of this step; `solo` keeps it for the links of the step */
export function hop(s: Sheet, from: Point, to: Point, rise: number, o: Base = {}): string {
  const tone = o.tone ?? "one";
  return s.own(`hop_${tone}`, hopOf(ROLE_TONES[tone], WEIGHT), { x0: from[0], y0: from[1], x1: to[0], y1: to[1], rise }, o);
}
export function loop(s: Sheet, at: Point, radius: number, o: Base = {}): string {
  const tone = o.tone ?? "one";
  return s.own(`loop_${tone}`, loopOf(ROLE_TONES[tone], WEIGHT), { x: at[0], y: at[1], r: radius }, o);
}
/** a dashed line of this role, from one stage point to another */
export function dashed(s: Sheet, from: Point, to: Point, o: Base = {}): string {
  const tone = o.tone ?? "ink";
  return s.own(`dashed_${tone}`, dashedOf(ROLE_TONES[tone], 1.5), { x0: from[0], y0: from[1], x1: to[0], y1: to[1] }, o);
}

// --- the plane and what is read from it ---

export type Follow = (read: Read<Items>) => C;
type Num = (read: Read<Items>) => number;

/** the plane of a step with the way between numbers and stage points that reads the drawn axes, so one link serves both stages */
export type Kit = {
  plane: Plane;
  spec: PlaneSpec;
  /** the drawn box of the axes: each stage reads its own */
  box: (read: Read<Items>) => Box;
  /** the stage length of the unit, as drawn */
  unit: (read: Read<Items>) => number;
  /** the stage point of a pair of numbers, drawn in along its ray where it would leave the plane; with no `read` the point as this stage sets it */
  at: (read: Read<Items> | null, z: C) => Point;
  /** the pair of numbers a dot stands at, from the drawn picture */
  numbersOf: (read: Read<Items>, dot: string) => C;
};

/** the plane of a step in a box, with the axes "right" and "up" named by the words of the page and the unit mark on each */
export function kitOn(s: Sheet, box: Box, spec: PlaneSpec, o: Base & { names?: boolean } = {}): Kit {
  // with `names: false` the plane has no names of its axes, as a small plane in a row of them has none
  const { names, ...base } = o;
  const plane = s.plane(box, spec, names === false ? base : { right: "axis.right", up: "axis.up", ...base });
  const drawn = (read: Read<Items>): Box => ({ x0: read.value(plane.axes, "x0"), y0: read.value(plane.axes, "y0"), x1: read.value(plane.axes, "x1"), y1: read.value(plane.axes, "y1") });
  return {
    plane,
    spec,
    box: drawn,
    unit: (read) => {
      const b = drawn(read);
      return (b.x1 - b.x0) / (spec.xMax - spec.xMin);
    },
    at: (read, z) => {
      const held = holdIn(z, spec);
      return mapIn(read ? drawn(read) : plane.box, spec, held[0], held[1]);
    },
    numbersOf: (read, dot) => {
      const b = drawn(read);
      return [spec.xMin + ((read.value(dot, "x") - b.x0) / (b.x1 - b.x0)) * (spec.xMax - spec.xMin), spec.yMin + ((read.value(dot, "y") - b.y0) / (b.y1 - b.y0)) * (spec.yMax - spec.yMin)];
    },
  };
}

// the frames of a plane with a readout under it on a phone, in percent of the field: the plane is lower than the usual chart so the rows of the readout fit under it
const PHONE_PLANE: Frame = [4, 96, 1.5, 70];
const PHONE_READOUT: Frame = [4, 96, 72, 99.5];
// the same for a step with three rows under the plane
const PHONE_PLANE_THREE: Frame = [4, 96, 1.5, 60];
const PHONE_READOUT_THREE: Frame = [4, 96, 62, 99.5];

/**
 * the boxes of a step that holds a plane and a readout: beside each other on a wide stage, one under the other on a phone, where the plane takes the whole width and as
 * much height as the rows under it leave; `three` is for a readout of three rows
 */
export function areasOf(s: Sheet, three = false): { chart: Box; side: Box } {
  if (!s.narrow) return { chart: s.lay.chart, side: s.lay.side };
  return three ? { chart: frameBox(true, PHONE_PLANE_THREE, graphEdge(true)), side: frameBox(true, PHONE_READOUT_THREE) } : { chart: frameBox(true, PHONE_PLANE, graphEdge(true)), side: frameBox(true, PHONE_READOUT) };
}

/** the box of a plane in a frame of the field: the frame less the room the names of its axes take, so the plane is as large as the frame lets it be */
export const planeBox = (s: Sheet, frame: Frame): Box => frameBox(s.narrow, frame, planeEdge(s.narrow));

// the frames of a plane with a record beside it (under it on a phone, where the plane takes the whole width and the record the height the rows under it need: two rows of a head
// over a formula, or three)
const PAIR_WIDE: Frame = [4, 67, 4, 96];
const PAIR_PHONE: Record<2 | 3, { chart: Frame; side: Frame }> = {
  2: { chart: [4, 96, 1.5, 64], side: [4, 96, 65.5, 99.5] },
  3: { chart: [4, 96, 1.5, 52], side: [4, 96, 53.5, 99.5] },
};

/** the boxes of a step that holds a plane and a record: the plane as large as its frame lets it be, the record beside it (under it on a phone, `rows` high) */
export function pairAreas(s: Sheet, rows: 2 | 3 = 2): { chart: Box; side: Box } {
  if (!s.narrow) return { chart: planeBox(s, PAIR_WIDE), side: s.lay.side };
  return { chart: planeBox(s, PAIR_PHONE[rows].chart), side: frameBox(true, PAIR_PHONE[rows].side) };
}

/** the box of a plane that stands alone in the field: all the width and height the field has */
export const wholeBox = (s: Sheet): Box => planeBox(s, s.narrow ? [4, 96, 1.5, 98] : [4, 96, 4, 96]);

/** the stage length of the unit on the stage this sheet builds */
export const unitOn = (kit: Kit): number => (kit.plane.box.x1 - kit.plane.box.x0) / (kit.spec.xMax - kit.spec.xMin);

/** the links of an item: each property follows a number read from the drawn picture */
function follows(s: Sheet, name: string, of: Record<string, Num>): void {
  for (const [prop, number] of Object.entries(of)) s.link(name, prop, number);
}

// --- a point, an arm to it ---

/** a dot at a pair of numbers; with `follow` it stands where the picture says */
export function pointOn(s: Sheet, kit: Kit, z: C, follow?: Follow, o: Base & { size?: number } = {}): string {
  const [x, y] = kit.at(null, z);
  const dot = s.dot(x, y, { size: 5, ...o, trail: 0, solo: follow !== undefined || o.solo });
  if (follow) follows(s, dot, { x: (read) => kit.at(read, follow(read))[0], y: (read) => kit.at(read, follow(read))[1] });
  return dot;
}

/** an arrow from the origin to a pair of numbers */
export function armTo(s: Sheet, kit: Kit, z: C, follow?: Follow, o: Base = {}): string {
  const [from, to] = [kit.at(null, [0, 0]), kit.at(null, z)];
  const arrow = s.arrow(from[0], from[1], to[0], to[1], { ...o, solo: follow !== undefined || o.solo });
  if (follow) follows(s, arrow, { x1: (read) => kit.at(read, follow(read))[0], y1: (read) => kit.at(read, follow(read))[1] });
  return arrow;
}

/** an arrow from a point to a point, both read from the picture */
export function arrowBetween(s: Sheet, kit: Kit, from: C, to: C, followFrom?: Follow, followTo?: Follow, o: Base = {}): string {
  const [a, b] = [kit.at(null, from), kit.at(null, to)];
  const linked = followFrom !== undefined || followTo !== undefined;
  const arrow = s.arrow(a[0], a[1], b[0], b[1], { ...o, solo: linked || o.solo });
  if (followFrom) follows(s, arrow, { x0: (read) => kit.at(read, followFrom(read))[0], y0: (read) => kit.at(read, followFrom(read))[1] });
  if (followTo) follows(s, arrow, { x1: (read) => kit.at(read, followTo(read))[0], y1: (read) => kit.at(read, followTo(read))[1] });
  return arrow;
}

/** a dashed line between two points of the plane, either read from the picture */
export function dashedBetween(s: Sheet, kit: Kit, from: C, to: C, followFrom?: Follow, followTo?: Follow, o: Base = {}): string {
  const [a, b] = [kit.at(null, from), kit.at(null, to)];
  const linked = followFrom !== undefined || followTo !== undefined;
  const line = dashed(s, a, b, { ...o, solo: linked || o.solo });
  if (followFrom) follows(s, line, { x0: (read) => kit.at(read, followFrom(read))[0], y0: (read) => kit.at(read, followFrom(read))[1] });
  if (followTo) follows(s, line, { x1: (read) => kit.at(read, followTo(read))[0], y1: (read) => kit.at(read, followTo(read))[1] });
  return line;
}

/** a number that stands at a place read from the picture and shows a value read from it, in a format of its own */
export function readNumber(s: Sheet, look: string, format: (value: number) => string, at: Point, value: number, tone: Tone, place?: { x: Num; y: Num; value: Num }, o: Base & { align?: CanvasTextAlign } = {}): string {
  const align = o.align ?? "center";
  const name = s.own(`${look}_${align}`, numberOf(ROLE_TONES[tone], align, format), { x: at[0], y: at[1], value }, { ...o, solo: place !== undefined || o.solo });
  if (place) follows(s, name, { x: place.x, y: place.y, value: place.value });
  return name;
}

/** a text of a word id that stands at a place read from the picture */
export function readLabel(s: Sheet, id: string, at: Point, place?: { x: Num; y: Num }, o: Base = {}): string {
  const name = s.label(id, at[0], at[1], { align: "center", ...o, solo: place !== undefined || o.solo });
  if (place) follows(s, name, place);
  return name;
}

// --- a point with the segment of its distance and the arc of its angle ---

const ARC_UNITS = 0.5;
// the room a number beyond a point keeps for the dot and its ring, in stage units
const DOT_CLEAR_PX = 16;

export type PolarOptions = { tone?: Tone; arcTone?: Tone; names?: boolean; numbers?: boolean };

/**
 * the distance and the angle of a point: the segment from the origin to it with the number of its length beside it, and the arc from the axis "right" to it with the
 * number of its angle (degrees); with `names` the words "distance" and "angle" stand by the numbers. all of it follows `follow` through links, and with none it stands still
 */
export function polarOn(s: Sheet, kit: Kit, z: C, follow?: Follow, o: PolarOptions & Base = {}): { segment: string; arc: string; distance: string; angle: string; names: string[] } {
  const [tone, arcTone, names, numbers] = [o.tone ?? "one", o.arcTone ?? "sky", o.names ?? true, o.numbers ?? true];
  const at = (read: Read<Items> | null, v: C) => kit.at(read, v);
  const [num, lab, gap] = [heightOf(s, "number"), heightOf(s, "label"), nameGap(s)];
  const [wideNumber, wideAngle] = [widthOf(s, "0,00", "number"), widthOf(s, "360°", "number")];
  const solo = follow !== undefined;
  const origin = at(null, [0, 0]);
  const geo = (read: Read<Items> | null, v: C) => {
    const [p, o0] = [at(read, v), read ? at(read, [0, 0]) : origin];
    const [dx, dy] = [p[0] - o0[0], p[1] - o0[1]];
    const length = Math.hypot(dx, dy);
    const angle = turns(v) * 2 * Math.PI;
    const unit = read ? kit.unit(read) : unitOn(kit);
    const radius = Math.min(ARC_UNITS * unit, 0.5 * length);
    // the number of the length stands beyond the point on the ray of the segment, where nothing else is; the number of the angle outside the arc, on its bisector
    const [nx, ny] = length > 1e-9 ? [dx / length, dy / length] : [0, 1];
    const off = unitsOf(s.narrow, DOT_CLEAR_PX) + gap + (wideNumber / 2) * Math.abs(nx) + (num / 2) * Math.abs(ny);
    const mid: Point = [p[0] + nx * off, p[1] + ny * off];
    const [cx, cy] = [Math.cos(angle / 2), Math.sin(angle / 2)];
    const reach = radius + gap + num / 2 + (wideAngle / 2) * Math.abs(cx);
    const corner: Point = [o0[0] + cx * reach, o0[1] + cy * reach];
    return { p, radius, angle, mid, corner, normal: [nx, ny] as Point, cosine: cx, sine: cy, length: abs(v) };
  };
  const start = geo(null, z);
  const segment = s.seg(origin[0], origin[1], start.p[0], start.p[1], { tone, weight: 2, solo, ...(o.side === undefined ? {} : { side: o.side }) });
  const arc = s.own(`arc_${arcTone}`, arcOf(ROLE_TONES[arcTone], WEIGHT, false), { cx: origin[0], cy: origin[1], r: start.radius, a0: 0, a1: start.angle }, { solo });
  if (follow) {
    follows(s, segment, { x1: (r) => geo(r, follow(r)).p[0], y1: (r) => geo(r, follow(r)).p[1] });
    follows(s, arc, { r: (r) => geo(r, follow(r)).radius, a1: (r) => geo(r, follow(r)).angle });
  }
  // a step that shows the two numbers elsewhere (a readout beside the plane) leaves them off the picture
  if (!numbers) return { segment, arc, distance: "", angle: "", names: [] };
  const distance = readNumber(s, "dist", distanceText, start.mid, start.length, tone, solo ? { x: (r) => geo(r, follow(r)).mid[0], y: (r) => geo(r, follow(r)).mid[1], value: (r) => abs(follow(r)) } : undefined);
  const angle = readNumber(s, "deg", degreesText, start.corner, (start.angle * 180) / Math.PI, arcTone, solo ? { x: (r) => geo(r, follow(r)).corner[0], y: (r) => geo(r, follow(r)).corner[1], value: (r) => degrees(follow(r)) } : undefined);
  const tags: string[] = [];
  if (names) {
    // each name stands one line of text further out than its number, on the same ray, so it never lies on the segment or the arc
    const farther = (g: ReturnType<typeof geo>, id: "distance" | "angle"): Point =>
      id === "distance" ? [g.mid[0] + g.normal[0] * (num / 2 + gap + lab / 2), g.mid[1] + g.normal[1] * (num / 2 + gap + lab / 2)] : [g.corner[0] + g.cosine * (num / 2 + gap + lab / 2), g.corner[1] + g.sine * (num / 2 + gap + lab / 2)];
    tags.push(
      readLabel(s, "distance.name", farther(start, "distance"), solo ? { x: (r) => farther(geo(r, follow(r)), "distance")[0], y: (r) => farther(geo(r, follow(r)), "distance")[1] } : undefined),
      readLabel(s, "angle.name", farther(start, "angle"), solo ? { x: (r) => farther(geo(r, follow(r)), "angle")[0], y: (r) => farther(geo(r, follow(r)), "angle")[1] } : undefined),
    );
  }
  return { segment, arc, distance, angle, names: tags };
}

/** the arc of the angle of a point, from the axis "right" to it, at `radius` units from the origin (the radius never passes the point); it follows `follow` through links */
export function angleArc(s: Sheet, kit: Kit, z: C, follow: Follow | undefined, o: Base & { radius: number }): string {
  const tone = o.tone ?? "sky";
  const origin = kit.at(null, [0, 0]);
  const geo = (read: Read<Items> | null, v: C): { r: number; a: number } => {
    const [p, c] = [kit.at(read, v), read ? kit.at(read, [0, 0]) : origin];
    const unit = read ? kit.unit(read) : unitOn(kit);
    return { r: Math.min(o.radius * unit, 0.8 * Math.hypot(p[0] - c[0], p[1] - c[1])), a: turns(v) * 2 * Math.PI };
  };
  const start = geo(null, z);
  const arc = s.own(`arc_${tone}`, arcOf(ROLE_TONES[tone], WEIGHT, false), { cx: origin[0], cy: origin[1], r: start.r, a0: 0, a1: start.a }, { ...o, solo: follow !== undefined || o.solo });
  if (follow) follows(s, arc, { r: (read) => geo(read, follow(read)).r, a1: (read) => geo(read, follow(read)).a });
  return arc;
}

// --- the unit circle and the disc ---

/** the unit circle: the circle of radius 1 round the origin; `side` sets it back as a leftover of another step */
export function unitCircle(s: Sheet, kit: Kit, o: Base & { weight?: number } = {}): string {
  const tone = o.tone ?? "ink";
  const [c, u] = [kit.at(null, [0, 0]), unitOn(kit)];
  return s.own(`circle_${tone}`, circleOf(ROLE_TONES[tone], o.weight ?? 1.5), { cx: c[0], cy: c[1], r: u }, o);
}

/** the disc inside the unit circle, filled with a role: the starts that stay */
export function unitDisc(s: Sheet, kit: Kit, o: Base = {}): string {
  const tone = o.tone ?? STAY_TONE;
  const [c, u] = [kit.at(null, [0, 0]), unitOn(kit)];
  return s.own(`disc_${tone}`, discOf(ROLE_TONES[tone]), { cx: c[0], cy: c[1], r: u }, o);
}

// --- the orbit ---

export type OrbitOptions = { count: number; numbers?: number; tone?: Tone; arrowTone?: Tone; side?: number };

/** the points of the orbit of z -> z^2 after the start: `count` of them */
export const squareOrbit = (start: C, count: number): C[] => squares(start, count + 1).slice(1);

/**
 * the orbit of a start under z -> z^2: `count` dots after the start joined by arrows from the start through each one, the first `numbers` of them numbered 1, 2, 3 as the
 * steps were made. with `follow` the start is read from the picture and the whole chain follows it; a point that would leave the plane is drawn in along its ray
 */
export function orbitOn(s: Sheet, kit: Kit, start: C, follow: Follow | undefined, o: OrbitOptions & Base): { dots: string[]; arrows: string[]; numbers: string[] } {
  const [tone, arrowTone] = [o.tone ?? "two", o.arrowTone ?? o.tone ?? "two"];
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const solo = follow !== undefined;
  const chain = (from: C): C[] => squares(from, o.count + 1);
  const first = chain(start);
  const dots: string[] = [];
  const arrows: string[] = [];
  const numbers: string[] = [];
  const base: Base = o.side === undefined ? {} : { side: o.side };
  for (let k = 1; k <= o.count; k += 1) {
    const [a, b] = [kit.at(null, first[k - 1]), kit.at(null, first[k])];
    const stand = (read: Read<Items>): C => chain(follow ? follow(read) : start)[k];
    const before = (read: Read<Items>): C => chain(follow ? follow(read) : start)[k - 1];
    const arrow = s.arrow(a[0], a[1], b[0], b[1], { ...base, tone: arrowTone, solo });
    if (solo) follows(s, arrow, { x0: (r) => kit.at(r, before(r))[0], y0: (r) => kit.at(r, before(r))[1], x1: (r) => kit.at(r, stand(r))[0], y1: (r) => kit.at(r, stand(r))[1] });
    arrows.push(arrow);
    const dot = s.dot(b[0], b[1], { ...base, tone, size: 4, trail: 0, solo });
    if (solo) follows(s, dot, { x: (r) => kit.at(r, stand(r))[0], y: (r) => kit.at(r, stand(r))[1] });
    dots.push(dot);
    if (k <= (o.numbers ?? 0)) {
      // a number stands off its dot on the side away from the axes of its quadrant, so it lies on neither axis
      const shift = (p: Point, z: C): Point => [p[0] + (z[0] < 0 ? -1 : 1) * (gap + num * 0.9), p[1] + (z[1] < 0 ? -1 : 1) * (gap + num * 0.7)];
      const at = shift(b, first[k]);
      numbers.push(s.own("step", numberOf(ROLE_TONES.ink, "center", (v) => String(Math.round(v))), { x: at[0], y: at[1], value: k }, { ...base, solo }));
      if (solo) follows(s, numbers[numbers.length - 1], { x: (r) => shift(kit.at(r, stand(r)), stand(r))[0], y: (r) => shift(kit.at(r, stand(r)), stand(r))[1] });
    }
  }
  return { dots, arrows, numbers };
}

// --- a dragged point, held where the step says ---

export type HeldMover = {
  /** the dot the reader sees */
  dot: string;
  ring: string;
  /** the reach in stage units */
  radius: number;
  /** the place of the dot on this stage for a pair of numbers (held) */
  at: (numbers: C) => Point;
  /** the pair of numbers the dot stands at, as the picture draws it: held */
  numbers: Follow;
};

/**
 * a point on the plane that the reader drags with a mouse or a finger without landing on it, held by `hold` (a start that stays inside the circle, or on it). the acts
 * `acts.x` and `acts.y` hold the numbers of the pointer as the plane holds them; the dot and its ring are read from them and drawn at the held point, so the point never leaves
 * what the step allows. with no `hold` it is the mover of the stage. the page presses near the drawn dot (`radius` of reach) and sets the acts
 */
export function moverOn(s: Sheet, kit: Kit, from: C, acts: { x: string; y: string }, hold?: (z: C) => C, o: Base = {}): HeldMover {
  if (!hold) {
    // the stage's own mover rings its point with the whole reach, which the check of declared lines holds to the marks of the ring, so the ring of this page is smaller than the reach
    const [x, y] = kit.at(null, from);
    const ring = s.own("grab", RING, { x, y }, { ...o, solo: true });
    const dot = s.dot(x, y, { ...o, tone: o.tone ?? "one", solo: true, trail: 0, size: 5 });
    const held = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
    s.act(acts.x, (v) => {
      const at = mapIn(kit.plane.box, kit.spec, held(v, kit.spec.xMin, kit.spec.xMax), 0)[0];
      return { [dot]: { x: at }, [ring]: { x: at } };
    });
    s.act(acts.y, (v) => {
      const at = mapIn(kit.plane.box, kit.spec, 0, held(v, kit.spec.yMin, kit.spec.yMax))[1];
      return { [dot]: { y: at }, [ring]: { y: at } };
    });
    return { dot, ring, radius: grabRadius(s.narrow), at: kit.plane.toStage, numbers: (read) => kit.numbersOf(read, dot) };
  }
  // the acts set a point that stands at no opacity; the point the reader sees is its held place, read from the picture
  const raw = s.mover(kit.plane, kit.spec, from, acts, { off: true });
  const held = (read: Read<Items>): C => hold(kit.numbersOf(read, raw.dot));
  const [x, y] = kit.at(null, hold(from));
  const ring = s.own("grab", RING, { x, y }, { ...o, solo: true });
  const dot = s.dot(x, y, { ...o, tone: o.tone ?? "one", solo: true, trail: 0, size: 5 });
  follows(s, ring, { x: (r) => kit.at(r, held(r))[0], y: (r) => kit.at(r, held(r))[1] });
  follows(s, dot, { x: (r) => kit.at(r, held(r))[0], y: (r) => kit.at(r, held(r))[1] });
  return { dot, ring, radius: grabRadius(s.narrow), at: (numbers) => kit.at(null, hold(numbers)), numbers: held };
}

// --- a formula that follows the picture ---

/** a row of a readout: the formula from numbers, the numbers it starts with, and where the picture gives them (a row with none stands still) */
export type Row = { head?: string; tex: (values: number[]) => string; start: number[]; follow?: (read: Read<Items>) => number[]; chars: number; rows?: number };

const ROW_GAP = 0.6;
const NARROW_ROW_GAP = 0.25;
// the rows of a readout whose heads stand over their formulas on a phone too: the formula of a row is as wide as its characters ask, so a row never lies on the head of the next
const OVER_ROW_GAP = 0.1;
const PACK_STEP = 0.01;
const PACK_SPAN = 400;

/**
 * records one under another in a box, left-aligned from its top: each an optional head (a word id of the page) over a formula made from numbers that follow the drawn
 * picture. the numbers are carried to the formula in one value and given back, so the formula can never write what the picture does not show
 */
export function readouts(s: Sheet, box: Box, rows: Row[], o: Base & { stacked?: boolean } = {}): string[] {
  const [lab, main, gap] = [heightOf(s, "label"), heightOf(s, "main"), nameGap(s)];
  // with `stacked` the head of a row stands over its formula on a phone too, as it does on a wide stage
  const { stacked, ...base } = o;
  const [beside, rowGap] = [s.narrow && !stacked, stacked ? OVER_ROW_GAP : NARROW_ROW_GAP];
  // the rows start at the top of the box; on a phone, where the box is just high enough, with no gap above the first
  let y = box.y1 - (s.narrow ? 0 : gap);
  const names: string[] = [];
  for (const row of rows) {
    const code = packer(row.start.length, PACK_STEP, PACK_SPAN);
    const high = (row.rows ?? 1) * main * 1.2;
    const width = row.chars * 0.5 * main;
    // a head stands over its formula on a wide stage, and on a phone on the same line to its left, which keeps a column of rows low
    let left = box.x0;
    if (row.head && beside) {
      s.label(row.head, box.x0, y - high / 2, { ...base, align: "left" });
      left = box.x0 + widthOf(s, s.book.word(row.head), "label") + gap;
    } else if (row.head) {
      s.label(row.head, box.x0, y - lab / 2, { ...base, align: "left" });
      y -= lab + gap;
    }
    const { follow } = row;
    const [x, at] = [left + width / 2, y - high / 2];
    const size = { chars: row.chars, rows: row.rows ?? 1 };
    names.push(follow ? s.record((v) => row.tex(code.unpack(v)), code.pack(row.start), (read) => code.pack(follow(read)), x, at, size, base) : s.formula(() => row.tex(row.start), x, at, size, base));
    y -= high + (s.narrow ? rowGap : ROW_GAP) * main;
  }
  return names;
}
