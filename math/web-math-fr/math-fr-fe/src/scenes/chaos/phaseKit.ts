import { sLine } from "@/scenes/kit";
import { arrowOf } from "@/scenes/stage/arrow";
import { TEXT_SIZES, fieldOf as fieldSizeOf, frameBox, graphEdge, unitPx, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { LINE_STEP, half, segmentBoxes } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { FRICTION, SPAN, dampedAt, drivenAt, dampedField, drivenField, huntAt, huntField, huntPeriod } from "@/systems/phasepath";
import type { Point as State } from "@/systems/phasepath";

/**
 * the small parts the steps of the page on the phase plane share and the shared builder does not know: the swing and its arrow of speed, the path of a
 * state over a plane, the places of the names of a plane, and a few helpers for the sizes of text
 */

// --- the planes and the graphs of the chapter ---

// the state shown at the edge of the plane of each rule, and the range of the plane of the hares and the lynxes
export const EXT_SWING = 2.3;
export const EXT_DRIVEN = 3.4;
export const HUNT_BOX = { x0: -0.5, x1: 8, y0: -0.5, y1: 5 };
export const HUNT_START: State = [5, 1];

const planeOf = (x0: number, x1: number, y0: number, y1: number): AxesSpec => ({ xMin: x0, xMax: x1, yMin: y0, yMax: y1, xTicks: [], yTicks: [], xNumbers: false });
export const SWING_PLANE = planeOf(-EXT_SWING, EXT_SWING, -EXT_SWING, EXT_SWING);
export const DRIVEN_PLANE = planeOf(-EXT_DRIVEN, EXT_DRIVEN, -EXT_DRIVEN, EXT_DRIVEN);
export const HUNT_PLANE = planeOf(HUNT_BOX.x0, HUNT_BOX.x1, HUNT_BOX.y0, HUNT_BOX.y1);

// --- the sizes of text on a stage ---

/** about how wide, in stage units on this sheet's stage, a text of this kind is: the width of a glyph is a share of the height of the text */
export const GLYPH = 0.6;
export const widthOf = (s: Sheet, text: string, kind: keyof typeof TEXT_SIZES): number => (text.length * GLYPH * TEXT_SIZES[kind]) / unitPx(s.narrow);
/** the height in stage units of a text of this kind on this sheet's stage */
export const heightOf = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);
// the gap between a thing and the text that names it, in pixels
const NAME_GAP_PX = 10;
export const nameGap = (s: Sheet): number => unitsOf(s.narrow, NAME_GAP_PX);

/** the middle of a box */
export const middleOf = (box: Box): Point => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];

/** a box split in two: the top part is this tall, and the rest is under it */
export const splitDown = (box: Box, top: number): [Box, Box] => [{ ...box, y0: box.y1 - top }, { ...box, y1: box.y1 - top }];

/** the point a given distance from a point towards another */
export function towards(from: Point, to: Point, distance: number): Point {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  return [from[0] + (dx / length) * distance, from[1] + (dy / length) * distance];
}

/** the box a frame of a plane leaves for its square: the square stands at the left of the box, as high as the box allows, and as wide as the box less the room for the names at its right */
export function squareIn(box: Box, right: number): Box {
  const side = Math.max(1, Math.min(box.y1 - box.y0, box.x1 - box.x0 - right));
  const y = (box.y0 + box.y1) / 2;
  return { x0: box.x0, y0: y - side / 2, x1: box.x0 + side, y1: y + side / 2 };
}

// --- the swing ---

// the angle a state of position one turns the rope by, and how long the arrow of speed is for a speed of one, as a share of the rope
export const ANGLE = 0.45;
const ARROW_SHARE = 0.3;
const ROPE_SHARE = 0.85;
const BEAM_SHARE = 0.3;
const SEAT_SHARE = 0.12;
const SPREAD_SHARE = 2.4;
// the longest the arrow of speed is, as a share of the rope, so it stays over the swing's own width
const ARROW_MOST = 0.4;
const SWING_WEIGHT = { beam: 2, rope: 1, seat: 4, arrow: 2 };
const LEAST = 0.01;

type SwingProps = "x" | "y" | "len" | "ang";
export type SwingGeo = { x: number; y: number; len: number };

/** where a swing hangs in a box: the middle of its top edge, with a rope as long as the box and its width allow */
export function swingIn(box: Box, at = 0.5): SwingGeo {
  const [w, h] = [box.x1 - box.x0, box.y1 - box.y0];
  return { x: box.x0 + at * w, y: box.y1, len: Math.min(h * ROPE_SHARE, (w * Math.min(at, 1 - at) * 2) / SPREAD_SHARE) };
}

/** the seat of a swing at an angle, and the two ends of the seat */
function seatOf(g: SwingGeo, ang: number): { seat: Point; ends: Point[]; way: Point } {
  const seat: Point = [g.x + Math.sin(ang) * g.len, g.y - Math.cos(ang) * g.len];
  const along: Point = [Math.cos(ang), Math.sin(ang)];
  const w = g.len * SEAT_SHARE;
  return { seat, ends: [[seat[0] - along[0] * w, seat[1] - along[1] * w], [seat[0] + along[0] * w, seat[1] + along[1] * w]], way: along };
}

/** the arrow of the speed of a swing: from the edge of its seat to its tip, along the way the seat moves */
export function arrowOfSwing(g: SwingGeo, state: State): { x0: number; y0: number; x1: number; y1: number } {
  const ang = ANGLE * state[0];
  const { seat, way } = seatOf(g, ang);
  const sign = state[1] < 0 ? -1 : 1;
  const w = g.len * SEAT_SHARE;
  const from: Point = [seat[0] + sign * way[0] * w, seat[1] + sign * way[1] * w];
  const len = Math.min(Math.abs(state[1]) * ARROW_SHARE, ARROW_MOST) * g.len;
  return { x0: from[0], y0: from[1], x1: from[0] + sign * way[0] * len, y1: from[1] + sign * way[1] * len };
}

/** a swing seen from the side: its beam, its rope and its seat at an angle */
export const swingBody: CustomItem<SwingProps> = {
  kind: "custom",
  props: ["x", "y", "len", "ang"],
  draw: ({ pen, st }: Ctx, p: Record<SwingProps, number>) => {
    if (p.len < LEAST) return;
    const g: SwingGeo = { x: p.x, y: p.y, len: p.len };
    const { seat, ends } = seatOf(g, p.ang);
    sLine(pen, st, [[p.x - BEAM_SHARE * p.len, p.y], [p.x + BEAM_SHARE * p.len, p.y]], ROLE_TONES.muted(), SWING_WEIGHT.beam);
    sLine(pen, st, [[p.x, p.y], seat], ROLE_TONES.ink(), SWING_WEIGHT.rope);
    sLine(pen, st, ends as [number, number][], ROLE_TONES.ink(), SWING_WEIGHT.seat);
  },
  marks: ({ st }: Ctx, p: Record<SwingProps, number>) => {
    if (p.len < LEAST) return [];
    const { seat, ends } = seatOf({ x: p.x, y: p.y, len: p.len }, p.ang);
    return [
      { pts: [[p.x - BEAM_SHARE * p.len, p.y], [p.x + BEAM_SHARE * p.len, p.y]], r: half(st, SWING_WEIGHT.beam) },
      { pts: [[p.x, p.y], seat], r: half(st, SWING_WEIGHT.rope) },
      { pts: ends, r: half(st, SWING_WEIGHT.seat) },
    ];
  },
};

const SPEED_ARROW = arrowOf(ROLE_TONES.two, SWING_WEIGHT.arrow);

/**
 * a swing hung in a geometry with the arrow of its speed: at a state that stands (a point) or at the state a function of the drawn picture gives
 * (the swing then moves, and its body and arrow are read from the picture each frame). gives back the names of the body and of the arrow
 */
export function hang(s: Sheet, g: SwingGeo, state: State | ((read: Read<Items>) => State), o: Base = {}): { body: string; arrow: string } {
  const live = typeof state === "function";
  const start: State = live ? [0, 0] : state;
  const body = s.own("swing_body", swingBody, { x: g.x, y: g.y, len: g.len, ang: ANGLE * start[0] }, { ...o, solo: live || o.solo });
  const arrow = s.own("swing_arrow", SPEED_ARROW, arrowOfSwing(g, start), { ...o, solo: live || o.solo });
  if (live) {
    s.link(body, "ang", (read) => ANGLE * state(read)[0]);
    for (const [prop, k] of [["x0", "x0"], ["y0", "y0"], ["x1", "x1"], ["y1", "y1"]] as const) s.link(arrow, prop, (read) => arrowOfSwing(g, state(read))[k]);
  }
  return { body, arrow };
}

// --- the path of a state over a plane ---

type PathProps = "x0" | "y0" | "x1" | "y1" | "sx" | "sy" | "damp" | "from" | "up";
export type Model = "swing" | "driven" | "hunt";
// the points of a path: a point every this much of the time of the model
const TRACE_STEP = 0.08;
// the runs of segments of a path that one declared box covers
const RUN = 2;
const PATH_WEIGHT = 2;

const SPEC_OF: Record<Model, AxesSpec> = { swing: SWING_PLANE, driven: DRIVEN_PLANE, hunt: HUNT_PLANE };

/** the state of a model at a time, from a start */
export function stateAt(model: Model, start: State, damp: number, u: number): State {
  return model === "swing" ? dampedAt(damp, start, u) : model === "driven" ? drivenAt(start, u) : huntAt(start, u);
}

/** the field of a model, for the strokes of its plane */
export function fieldOf(model: Model, damp = FRICTION): (x: State) => State {
  const f = model === "swing" ? dampedField(damp) : model === "driven" ? drivenField : huntField;
  return (x) => f(x, 0) as State;
}

// a tolerance for the index of a point of a track, and the most tracks kept: a path is worked out once for a start and a friction, and a frame only reads from it
const EPS = 1e-9;
const MOST_TRACKS = 200;
// the most sets of points a path item keeps
const MOST_KEPT = 24;
const TRACKS = new Map<string, State[]>();

/** the states of a model from a start every step of the trace, from the time 0 to the end of the longest run */
function trackOf(model: Model, start: State, damp: number): State[] {
  const key = `${model}|${start[0].toFixed(4)}|${start[1].toFixed(4)}|${damp.toFixed(4)}`;
  const known = TRACKS.get(key);
  if (known) return known;
  if (TRACKS.size >= MOST_TRACKS) TRACKS.clear();
  const made = Array.from({ length: Math.ceil(SPAN / TRACE_STEP) + 1 }, (_, k) => stateAt(model, start, damp, k * TRACE_STEP));
  TRACKS.set(key, made);
  return made;
}

const KEPT = new Map<string, CustomItem<PathProps>>();

/** a path of a model drawn over a plane in a box, from the time `from` to the time `up`; the start and the friction are values of the item, so a reader's act can set them */
export function pathItem(model: Model, tone: Tone, weight = PATH_WEIGHT): CustomItem<PathProps> {
  const key = `${model}${tone}${weight}`;
  const known = KEPT.get(key);
  if (known) return known;
  const spec = SPEC_OF[model];
  // the points of the values asked for are kept, a few at a time: a frame where nothing of a path changed draws and measures it from the same points, and works nothing out
  const kept = new Map<string, Point[]>();
  const points = (p: Record<PathProps, number>): Point[] => {
    const key = `${p.x0}|${p.y0}|${p.x1}|${p.y1}|${p.sx}|${p.sy}|${p.damp}|${p.from}|${p.up}`;
    const known = kept.get(key);
    if (known) return known;
    if (kept.size >= MOST_KEPT) kept.clear();
    const made = pointsOf(p);
    kept.set(key, made);
    return made;
  };
  const pointsOf = (p: Record<PathProps, number>): Point[] => {
    if (p.up <= p.from) return [];
    const start: State = [p.sx, p.sy];
    const track = trackOf(model, start, p.damp);
    const [first, last] = [Math.floor(p.from / TRACE_STEP + EPS) + 1, Math.ceil(p.up / TRACE_STEP - EPS) - 1];
    const inside = track.slice(first, last + 1).map((state): Point => mapIn(p, spec, state[0], state[1]));
    return [mapIn(p, spec, ...stateAt(model, start, p.damp, p.from)), ...inside, mapIn(p, spec, ...stateAt(model, start, p.damp, p.up))];
  };
  const item: CustomItem<PathProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "sx", "sy", "damp", "from", "up"],
    defaults: { damp: FRICTION, from: 0, up: 0 },
    draw: ({ pen, st }: Ctx, p: Record<PathProps, number>) => {
      const pts = points(p);
      if (pts.length > 1) sLine(pen, st, pts, ROLE_TONES[tone](), weight);
    },
    marks: ({ st }: Ctx, p: Record<PathProps, number>) => segmentBoxes(points(p), half(st, weight), RUN),
  };
  KEPT.set(key, item);
  return item;
}

/** the time one round of a model takes on its plane, for the paths that go once round */
export const roundOf = (model: Model, start: State): number => (model === "hunt" ? huntPeriod(start) : 2 * Math.PI);

export type PathOpts = Base & { weight?: number; damp?: number; from?: number; up?: number };

/** a path of a model from a start over the plane in a box */
export function path(s: Sheet, model: Model, box: Box, start: State, o: PathOpts = {}): string {
  const [tone, weight] = [o.tone ?? "one", o.weight ?? PATH_WEIGHT];
  return s.own(`path_${model}_${tone}${weight}`, pathItem(model, tone, weight),{ x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, sx: start[0], sy: start[1], damp: o.damp ?? FRICTION, from: o.from ?? 0, up: o.up ?? 0 }, o);
}

type WaveProps = "x0" | "y0" | "x1" | "y1" | "up";
// a wave is drawn through a point every quarter of a unit of its time axis
const WAVE_STEP = 0.25;
const WAVE_WEIGHT = 2;
const WAVES = new Map<string, CustomItem<WaveProps>>();
const NAMED = new Map<object, number>();
const idOf = (thing: object): number => {
  const known = NAMED.get(thing);
  if (known !== undefined) return known;
  NAMED.set(thing, NAMED.size + 1);
  return NAMED.size;
};

/** the curve of a function over a graph, drawn through many points, for a function that has many waves over the range of its axis */
export function waveOn(s: Sheet, box: Box, spec: AxesSpec, fn: (t: number) => number, tone: Tone, o: Base = {}): string {
  const look = `wave_${idOf(spec)}_${idOf(fn)}_${tone}`;
  let item = WAVES.get(look);
  if (!item) {
    const points = (p: Record<WaveProps, number>): Point[] => {
      const out: Point[] = [];
      for (let t = 0; t < p.up; t += WAVE_STEP) out.push(mapIn(p, spec, t, fn(t)));
      out.push(mapIn(p, spec, p.up, fn(p.up)));
      return out;
    };
    item = {
      kind: "custom",
      props: ["x0", "y0", "x1", "y1", "up"],
      draw: ({ pen, st }: Ctx, p: Record<WaveProps, number>) => {
        if (p.up > 0) sLine(pen, st, points(p), ROLE_TONES[tone](), WAVE_WEIGHT);
      },
      marks: ({ st }: Ctx, p: Record<WaveProps, number>) => (p.up > 0 ? segmentBoxes(points(p), half(st, WAVE_WEIGHT), RUN) : []),
    };
    WAVES.set(look, item);
  }
  return s.own(look, item, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, up: spec.xMax }, o);
}

/** the box a graph item holds in the picture */
export const frameOf = (read: Read<Items>, axes: string): Box => ({ x0: read.value(axes, "x0"), y0: read.value(axes, "y0"), x1: read.value(axes, "x1"), y1: read.value(axes, "y1") });

/** where a state stands on a plane whose axes the picture holds */
export const onPlane = (read: Read<Items>, axes: string, spec: AxesSpec, state: State): Point => mapIn(frameOf(read, axes), spec, state[0], state[1]);

/** a dot that stands at a state of a plane, read from the picture each frame so it never disagrees with the plane */
export function dotOnPlane(s: Sheet, axes: string, spec: AxesSpec, box: Box, state: (read: Read<Items>) => State, start: State, o: Base & { size?: number } = {}): string {
  const at = mapIn(box, spec, start[0], start[1]);
  const dot = s.dot(at[0], at[1], { ...o, solo: true, trail: 0 });
  s.link(dot, "x", (read) => onPlane(read, axes, spec, state(read))[0]);
  s.link(dot, "y", (read) => onPlane(read, axes, spec, state(read))[1]);
  return dot;
}

// where in its round a picture stands when the clock is at zero, as a share of the round: a path is then partly drawn on the settled picture of a step
const ROUND_AT_ZERO = 0.4;

/** the time of a picture that goes round on the clock: `seconds` of the clock are `end` of time of the model */
export const timeOf = (read: Read<Items>, seconds: number, end: number): number => ((read.loop(seconds) + ROUND_AT_ZERO) % 1) * end;

// --- the names of a plane ---

/**
 * the names of the two axes of a plane that crosses them at its middle: the name of the horizontal axis right of its end, the name of the vertical axis over the
 * top of its end, to the right of the axis. the room for them is the plane's margin: `squareIn` keeps it
 */
export function planeNames(s: Sheet, plane: Box, ids: { across: string; up: string }, o: Base = {}): string[] {
  const [mx, my] = middleOf(plane);
  const gap = nameGap(s);
  return [s.label(ids.across, plane.x1 + gap, my, { ...o, align: "left" }), s.label(ids.up, mx + gap, plane.y1 + heightOf(s, "label"), { ...o, align: "left" })];
}

/** a field of short strokes over a plane: the slope of each is the slope of the rule at its place */
export function strokesOn(s: Sheet, plane: Box, spec: AxesSpec, rule: (x: State) => State, o: Base & { grid?: number; side?: number } = {}): string[] {
  const grid = o.grid ?? 9;
  const slope = (t: number, v: number): number => {
    const [a, b] = rule([t, v]);
    return Math.abs(a) < LEAST * LEAST ? (b >= 0 ? BIG : -BIG) : b / a;
  };
  const cell = Math.min(plane.x1 - plane.x0, plane.y1 - plane.y0) / grid;
  return s.strokes(plane, spec, slope, { cols: grid, rows: grid }, { ...o, half: Math.min(STROKE_HALF, cell * STROKE_SHARE) });
}
const BIG = 1e6;
const STROKE_HALF = 2.2;
const STROKE_SHARE = 0.42;

// --- the frames of the chapter ---

// the frames, in percent of the field, of the swing and of the plane on the steps that have both, on each stage; the plane keeps room at its right for the names of its axes
const SWING_FRAME: Record<"wide" | "narrow", Frame> = { wide: [3, 40, 6, 94], narrow: [4, 96, 1.5, 30] };
const PLANE_FRAME: Record<"wide" | "narrow", Frame> = { wide: [44, 98, 4, 96], narrow: [4, 96, 31, 99] };
const NAMES_ROOM = { wide: 14, narrow: 36 };
// the room, in pixels, a plane keeps over its top for the name of its vertical axis and under its bottom for its own name
const PLANE_EDGE = { l: 0, r: 0, t: 30, b: 30 };

/** the box the swing of a step with a plane stands in */
export const swingBox = (s: Sheet): Box => frameBox(s.narrow, SWING_FRAME[s.narrow ? "narrow" : "wide"]);

/** the square of a plane that stands in a frame of the field, with room over it and under it for its names and at its right for the names of its axes */
export const squareOf = (narrow: boolean, frame: Frame): Box => squareIn(frameBox(narrow, frame, PLANE_EDGE), NAMES_ROOM[narrow ? "narrow" : "wide"]);

/** the square of the plane of a step with a swing, on a stage */
export const planeBoxOn = (narrow: boolean): Box => squareOf(narrow, PLANE_FRAME[narrow ? "narrow" : "wide"]);

/** the square of the plane of a step with a swing */
export const planeBox = (s: Sheet): Box => planeBoxOn(s.narrow);

/** the approved text of a label set in rows, as one block centred in a box: the shared caption takes the place of the first line, so it is put half the block over the middle */
export function captionIn(s: Sheet, id: string, box: Box, rows: number, o: Base = {}): string {
  const [x, y] = middleOf(box);
  return s.caption(id, x, y + ((rows - 1) / 2) * unitsOf(s.narrow, TEXT_SIZES.label) * LINE_STEP, rows, o);
}

/** the name of a plane under it, in the middle of its width */
export function planeTitle(s: Sheet, plane: Box, id: string, o: Base = {}): string {
  // it is centred on both stages, at the middle of the room it takes: from the left end of the plane on a phone, up to the right end of the plane on a wide stage
  const room = widthOf(s, s.book.word(id), "label");
  return s.label(id, s.narrow ? plane.x0 + room / 2 : plane.x1 - room / 2, plane.y0 - heightOf(s, "label") * 1.2, { ...o, align: "center" });
}

/** the plots of two graphs side by side, each in its own frame, with the room of the names of their axes and none for numbers of a time axis or its title: a phone has no height for graphs one over another */
export function rowIn(narrow: boolean, left: Frame, right: Frame): [Box, Box] {
  const edge = graphEdge(narrow, undefined, { times: false, timeTitle: false });
  return [frameBox(narrow, left, edge), frameBox(narrow, right, edge)];
}

/** the plots of two graphs one under another in a frame, as tall as each other, that share their time axis: only the lower keeps room for its numbers and title */
export function pairIn(narrow: boolean, frame: Frame, gap: number): [Box, Box] {
  const [x0, x1, top, bottom] = frame;
  const field = fieldSizeOf(narrow);
  const share = (px: number) => (px / (field.unit * field.h)) * 100;
  const needs = [{ times: false, timeTitle: false }, {}];
  const rooms = needs.map((need) => {
    const edge = graphEdge(narrow, undefined, need);
    return share(edge.t + edge.b);
  });
  const plot = (bottom - top - gap - rooms[0] - rooms[1]) / 2;
  let at = top;
  const boxes = rooms.map((room, i): Box => {
    const framed: Frame = [x0, x1, at, at + room + plot];
    at += room + plot + gap;
    return frameBox(narrow, framed, graphEdge(narrow, undefined, needs[i]));
  });
  return [boxes[0], boxes[1]];
}
