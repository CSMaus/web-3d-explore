import {
  ANGLE,
  SWING_PLANE,
  captionIn,
  dotOnPlane,
  frameOf,
  hang,
  middleOf,
  pairIn,
  path,
  planeBox,
  planeNames,
  planeTitle,
  rowIn,
  stateAt,
  swingBox,
  squareOf,
  swingIn,
  timeOf,
} from "@/scenes/chaos/phaseKit";
import { frameBox, titleSpots } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import type { Items, Read } from "@/scenes/stage/types";
import { PUSH, PUSHED } from "@/systems/phasepath";
import type { Point as State } from "@/systems/phasepath";

/**
 * steps 1 to 5 of the page on the phase plane (two, rule, graphs, point, loop): the state of a swing as two numbers, the rule that ties them, the two graphs
 * against time, the one point on the plane they fold into, and the closed loop of the swing without friction
 */

// one turn of the swing without friction is this many seconds of the clock; the time of the model goes round in the same turn
const TURN = 2 * Math.PI;
const TURN_SECONDS = 6;
// the state the swing stands at on the step rule: the position one and the speed one
const RULE_STATE: State = [1, 1];
// the size of each of the two formulas of the rule: its width in glyphs and its rows of text (a fraction takes two)
const RULE_ROWS = 2;
const RULE_CHARS = 6;
// the rows of the words under the formulas
const NOTE_ROWS = 2;

// the graphs against time: the time they show, the largest value, and the two moments the text names
const GRAPH_SPAN = TURN;
const GRAPH_TOP = PUSH * 1.15;
export const FAR_AT = (3 * TURN) / 4;
export const BOTTOM_AT = TURN / 2;
const graphOf = (): AxesSpec => ({ xMax: GRAPH_SPAN, yMin: -GRAPH_TOP, yMax: GRAPH_TOP, xTicks: [], yTicks: [], xNumbers: false });
const POS = graphOf();
const SPD = graphOf();
const POS_POINT = graphOf();
const SPD_POINT = graphOf();
const posOf = (t: number): number => stateAt("swing", PUSHED, 0, t)[0];
const spdOf = (t: number): number => stateAt("swing", PUSHED, 0, t)[1];
// the gap between two graphs, in percent of the field
const GRAPH_GAP = 4;
const DOT_SIZE = 5;

/** a dot that goes along a curve of a graph with the clock, read from the drawn axes of the graph so it never disagrees with it */
function movingOn(s: Sheet, spec: AxesSpec, axes: string, fn: (t: number) => number, tone: "one" | "two", at: Point): string {
  const dot = s.dot(at[0], at[1], { tone, size: DOT_SIZE, solo: true, trail: 0 });
  const place = (read: Read<Items>): Point => {
    const t = timeOf(read, TURN_SECONDS, GRAPH_SPAN);
    return mapIn(frameOf(read, axes), spec, t, fn(t));
  };
  s.link(dot, "x", (read) => place(read)[0]);
  s.link(dot, "y", (read) => place(read)[1]);
  return dot;
}

/** the state of the swing without friction at the time the clock gives */
const swungAt = (read: Read<Items>): State => stateAt("swing", PUSHED, 0, timeOf(read, TURN_SECONDS, TURN));

// --- step 1, two ---

// the places of the two swings across the box, as shares of its width
const AT = { rest: 0.27, flying: 0.73 };

function two(s: Sheet): string[] {
  const n = s.narrow;
  const box = frameBox(n, n ? [4, 96, 6, 62] : [3, 97, 6, 94]);
  const a = hang(s, swingIn(box, AT.rest), [0, 0]);
  const b = hang(s, swingIn(box, AT.flying), [0, PUSH]);
  return [a.body, b.body, b.arrow];
}

// --- step 2, rule ---

// where the two formulas and the note stand in the panel, as heights from the bottom of the panel in stage units on each stage: the formulas are one over the other and the note is under them
const RULE_AT = { wide: { first: 30, second: 21, note: 9 }, narrow: { first: 48.5, second: 27, note: 8.5 } };

function rule(s: Sheet): string[] {
  const n = s.narrow;
  const picture = frameBox(n, n ? [4, 96, 1.5, 38] : [3, 46, 6, 94]);
  const g = swingIn(picture);
  const { body } = hang(s, g, RULE_STATE);
  // the mark of the position: the way the seat has gone from the lowest place, along the level of the seat; it is in the colour of x, as the arrow of the speed is in the colour of v
  const seat: Point = [g.x + Math.sin(ANGLE * RULE_STATE[0]) * g.len, g.y - Math.cos(ANGLE * RULE_STATE[0]) * g.len];
  s.seg(g.x, seat[1], seat[0], seat[1], { tone: "one", weight: 2 });
  const panel = frameBox(n, n ? [4, 96, 40, 99] : [50, 98, 8, 92]);
  const [cx] = middleOf(panel);
  const at = RULE_AT[n ? "narrow" : "wide"];
  const one = (tex: string) => inColour(ROLE_TONES.one, tex);
  const two = (tex: string) => inColour(ROLE_TONES.two, tex);
  // two formulas of one width, so their equals signs stand one under the other; each letter is in the colour of the thing of the picture it stands for
  const first = s.formula(() => `\\frac{${one("dx")}}{dt}=\\phantom{-}${two("v")}`, cx, panel.y0 + at.first, { chars: RULE_CHARS, rows: RULE_ROWS });
  s.formula(() => `\\frac{${two("dv")}}{dt}=-${one("x")}`, cx, panel.y0 + at.second, { chars: RULE_CHARS, rows: RULE_ROWS });
  captionIn(s, "units.note", { ...panel, y0: panel.y0 + at.note, y1: panel.y0 + at.note }, NOTE_ROWS);
  return [first, body];
}

// --- step 3, graphs ---

function graphs(s: Sheet): string[] {
  const [top, bottom] = s.lay.stack(2, { equal: true, full: !s.narrow });
  const axesP = s.graph(top, POS, { vertical: "axis.place" });
  const axesS = s.graph(bottom, SPD, { vertical: "axis.speed", time: "axis.time", wrapTitle: true });
  const posCurve = s.curve(top, POS, posOf, { tone: "one" });
  const spdCurve = s.curve(bottom, SPD, spdOf, { tone: "two" });
  // the two moments the text names stand on both graphs on one vertical, with a dot on each curve
  for (const t of [FAR_AT, BOTTOM_AT]) {
    const x = mapIn(top, POS, t, 0)[0];
    s.seg(x, bottom.y0, x, top.y1, { tone: "muted" });
    const [p, v] = [mapIn(top, POS, t, posOf(t)), mapIn(bottom, SPD, t, spdOf(t))];
    s.dot(p[0], p[1], { tone: "one", size: DOT_SIZE });
    s.dot(v[0], v[1], { tone: "two", size: DOT_SIZE });
  }
  const start = [mapIn(top, POS, 0, posOf(0)), mapIn(bottom, SPD, 0, spdOf(0))];
  movingOn(s, POS, axesP, posOf, "one", start[0]);
  movingOn(s, SPD, axesS, spdOf, "two", start[1]);
  return [posCurve, spdCurve];
}

// --- step 4, point ---

// the frames of the step point, in percent of the field: the swing, the two graphs and the plane on a wide stage; the graphs over the plane on a phone
const POINT_FRAMES: Record<"wide" | "narrow", { swing: Frame; graphs: Frame; plane: Frame }> = {
  wide: { swing: [2, 21, 6, 94], graphs: [23, 56, 4, 96], plane: [58, 98, 4, 96] },
  narrow: { swing: [4, 96, 1.5, 30], graphs: [4, 96, 1.5, 35], plane: [4, 96, 37, 99] },
};
// on a phone the two graphs stand side by side over the plane, each a third of the height of the picture or more with the plane under them as large as the width allows
const NARROW_GRAPHS: [Frame, Frame] = [[4, 49, 1.5, 35], [51, 96, 1.5, 35]];

function point(s: Sheet): string[] {
  const n = s.narrow;
  const frames = POINT_FRAMES[n ? "narrow" : "wide"];
  const [top, bottom] = n ? rowIn(n, ...NARROW_GRAPHS) : pairIn(n, frames.graphs, GRAPH_GAP);
  const plane = squareOf(n, frames.plane);
  const axesP = s.graph(top, POS_POINT, { vertical: "axis.place" });
  const axesS = s.graph(bottom, SPD_POINT, { vertical: "axis.speed", wrapTitle: !n });
  // the title of the time axis is left out on a phone, where the graphs keep no room for it
  s.label("axis.time", bottom.x1, bottom.y0 - titleSpots(n).down, { align: "right", hide: n });
  s.curve(top, POS_POINT, posOf, { tone: "one" });
  s.curve(bottom, SPD_POINT, spdOf, { tone: "two" });
  // the swing stays beside the graphs on a wide stage; a phone has no room for it
  hang(s, swingIn(frameBox(n, frames.swing)), swungAt, { hide: n });
  const axes = s.graph(plane, SWING_PLANE, {});
  planeNames(s, plane, { across: "axis.place", up: "axis.speed" });
  planeTitle(s, plane, "plane.name");
  // the dots on the two graphs and the point on the plane move with the swing; the lines from the dots to the axes show where each coordinate of the point comes from
  const [dP, dS] = [movingOn(s, POS_POINT, axesP, posOf, "one", [top.x0, top.y0]), movingOn(s, SPD_POINT, axesS, spdOf, "two", [bottom.x0, bottom.y0])];
  const pt = dotOnPlane(s, axes, SWING_PLANE, plane, swungAt, PUSHED, { tone: "ink", size: DOT_SIZE });
  // a phone keeps only the last leg of each line, from the axis to the point, in the colour of its graph: a long line from a graph across the plane would cover the names of the plane
  const guide = (tone: "one" | "two", hide: boolean): string => s.seg(0, 0, 1, 1, { tone, solo: true, hide });
  const [gP1, gP2, gS1, gS2] = [guide("one", n), guide("one", false), guide("two", n), guide("two", false)];
  const lines: [string, (read: Read<Items>) => [Point, Point]][] = [
    [gP1, (read) => [[read.value(dP, "x"), read.value(dP, "y")], [read.value(pt, "x"), read.value(axes, "y0") + (read.value(axes, "y1") - read.value(axes, "y0")) / 2]]],
    [gP2, (read) => [[read.value(pt, "x"), read.value(axes, "y0") + (read.value(axes, "y1") - read.value(axes, "y0")) / 2], [read.value(pt, "x"), read.value(pt, "y")]]],
    [gS1, (read) => [[read.value(dS, "x"), read.value(dS, "y")], [read.value(axes, "x0") + (read.value(axes, "x1") - read.value(axes, "x0")) / 2, read.value(pt, "y")]]],
    [gS2, (read) => [[read.value(axes, "x0") + (read.value(axes, "x1") - read.value(axes, "x0")) / 2, read.value(pt, "y")], [read.value(pt, "x"), read.value(pt, "y")]]],
  ];
  for (const [seg, ends] of lines) {
    s.link(seg, "x0", (read) => ends(read)[0][0]);
    s.link(seg, "y0", (read) => ends(read)[0][1]);
    s.link(seg, "x1", (read) => ends(read)[1][0]);
    s.link(seg, "y1", (read) => ends(read)[1][1]);
  }
  return [pt, axes];
}

// --- step 5, loop ---

function loop(s: Sheet): string[] {
  const [swing, plane] = [swingBox(s), planeBox(s)];
  hang(s, swingIn(swing), swungAt);
  const axes = s.graph(plane, SWING_PLANE, {});
  planeNames(s, plane, { across: "axis.place", up: "axis.speed" });
  planeTitle(s, plane, "plane.name");
  const ring = path(s, "swing", plane, PUSHED, { tone: "one", damp: 0, up: TURN });
  const pt = dotOnPlane(s, axes, SWING_PLANE, plane, swungAt, PUSHED, { tone: "ink", size: DOT_SIZE });
  return [ring, pt, axes];
}

export const OPEN: Plan[] = [
  { id: "two", layout: "solo", build: two },
  { id: "rule", layout: "pair", build: rule },
  { id: "graphs", layout: "stack", build: graphs },
  { id: "point", layout: "pair", build: point },
  { id: "loop", layout: "pair", build: loop },
];
