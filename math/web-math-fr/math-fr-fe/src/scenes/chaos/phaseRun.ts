import {
  DRIVEN_PLANE,
  EXT_SWING,
  SWING_PLANE,
  dotOnPlane,
  fieldOf,
  hang,
  heightOf,
  middleOf,
  nameGap,
  path,
  planeBox,
  planeBoxOn,
  planeNames,
  planeTitle,
  squareOf,
  stateAt,
  strokesOn,
  swingBox,
  swingIn,
  timeOf,
} from "@/scenes/chaos/phaseKit";
import { frameBox, unitsOf, TEXT_SIZES } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import type { Items, Read } from "@/scenes/stage/types";
import { plainTo } from "@/scenes/stage/plain";
import { FRICTION, LOOP_FROM, PUSHED, drivenAt, drivenPeriod } from "@/systems/phasepath";
import type { Point as State } from "@/systems/phasepath";

/**
 * steps 6 to 9 of the page on the phase plane (friction, pieces, click, pumped): the swing with friction as a spiral and as a term of the rule, the short
 * pieces of the rule over the plane, the starts the reader places, and the swing that is pumped, whose paths come to one loop
 */

// the friction slider runs between these, and the starts of the reader are kept on a grid of this step; the plane holds states up to its edge, and a start is kept inside this share of it
export const FRICTION_RANGE = { min: 0, max: 1, step: 0.05 };
export const KEEP = 4;
export const PLACES: State[] = [[-1.4, -1.5], [1.2, 1.7], [2, 0.4], [-2, -0.3], [0.5, -2], [-0.6, 1.9]];
const REACH = 0.95;
const GRID_STEP = 0.1;
const GRID_COUNT = Math.round((2 * EXT_SWING) / GRID_STEP) + 1;

// the runs that go with the clock: the time of the model each reaches, and the seconds of the clock it takes
const FRICTION_END = 24;
const FRICTION_SECONDS = 12;
const CLICK_END = 24;
const CLICK_SECONDS = 12;
const PUMP_END = 24;
const PUMP_SECONDS = 10;

// the starts of the pumped swing: inside its loop and outside it
const INSIDE: State = [1, 0];
const OUTSIDE: State = [3, -2.5];

const DOT_SIZE = 5;
const REST_SIZE = 6;
const START_SIZE = 3;
// how far under the first name of a plane, in heights of a label, the name of the attractor stands beside the plane
const NAME_DROP = 3.4;
// the sampling step of the time on the loop of the pumped swing, when its point of 45 degrees is looked for
const LOOP_STEP = 0.05;

/** the start of a placed state kept on a grid: 0 for none, else a whole number that names its cell */
export const slotOf = (p: State): number => {
  const cell = (v: number) => Math.round((v + EXT_SWING) / GRID_STEP);
  return 1 + cell(p[0]) + cell(p[1]) * GRID_COUNT;
};
/** the state a slot names */
export const startOf = (slot: number): State => [((slot - 1) % GRID_COUNT) * GRID_STEP - EXT_SWING, Math.floor((slot - 1) / GRID_COUNT) * GRID_STEP - EXT_SWING];
/** a pointer on the stage as the slot of a state of the plane of the step click, held inside it, or null off the plane; `narrow` says which stage the pointer is on */
export function slotAt(sx: number, sy: number, narrow: boolean): number | null {
  const box = planeBoxOn(narrow);
  const hf = (box.x1 - box.x0) / 2;
  const [u, w] = [(sx - (box.x0 + box.x1) / 2) / hf, (sy - (box.y0 + box.y1) / 2) / hf];
  if (Math.abs(u) > 1 || Math.abs(w) > 1) return null;
  const r = Math.hypot(u, w);
  const k = r > REACH ? REACH / r : 1;
  return slotOf([u * k * EXT_SWING, w * k * EXT_SWING]);
}

/** the point of the loop of the pumped swing that stands nearest to the line at 45 degrees up and right, where its leader to the name of the attractor starts */
function loopPoint(): State {
  const period = drivenPeriod();
  let best: State = PUSHED;
  let off = Infinity;
  for (let u = LOOP_FROM; u < LOOP_FROM + period; u += LOOP_STEP) {
    const p = drivenAt(PUSHED, u);
    const gap = p[0] > 0 && p[1] > 0 ? Math.abs(Math.atan2(p[1], p[0]) - Math.PI / 4) : Infinity;
    if (gap < off) [best, off] = [p, gap];
  }
  return best;
}
export const LOOP_AT = loopPoint();

// --- step 6, friction ---

// the frames of the step friction: on a wide stage the swing over the rule, left of the plane; on a phone the rule over the plane (the swing is left out)
const FRICTION_FRAMES: Record<"wide" | "narrow", { swing: Frame; rule: Frame; plane: Frame }> = {
  wide: { swing: [3, 40, 6, 60], rule: [3, 40, 62, 94], plane: [44, 98, 4, 96] },
  narrow: { swing: [4, 96, 1.5, 22], rule: [4, 96, 1.5, 24], plane: [4, 96, 26, 99] },
};
// the width in glyphs of the rule and of the number of the friction beside it
const RULE_CHARS = 9;
const K_CHARS = 5;

function friction(s: Sheet): string[] {
  const n = s.narrow;
  const frames = FRICTION_FRAMES[n ? "narrow" : "wide"];
  const plane = squareOf(n, frames.plane);
  const clock = (read: Read<Items>): number => timeOf(read, FRICTION_SECONDS, FRICTION_END);
  const axes = s.graph(plane, SWING_PLANE, {});
  planeNames(s, plane, { across: "axis.place", up: "axis.speed" });
  const spiral = path(s, "swing", plane, PUSHED, { tone: "one", damp: FRICTION, solo: true });
  s.link(spiral, "up", clock);
  // the friction is set by the slider: the path, the swing and the point are all worked out from it
  s.act("friction", (value) => ({ [spiral]: { damp: value } }));
  const state = (read: Read<Items>): State => stateAt("swing", PUSHED, read.value(spiral, "damp"), clock(read));
  const pt = dotOnPlane(s, axes, SWING_PLANE, plane, state, PUSHED, { tone: "ink", size: DOT_SIZE });
  hang(s, swingIn(frameBox(n, frames.swing)), state, { hide: n });
  // the rule with the term of the friction, and the number of the friction beside it in the colour of the term
  const [rx, ry] = middleOf(frameBox(n, frames.rule));
  const room = frameBox(n, frames.rule);
  const em = unitsOf(n, TEXT_SIZES.main);
  const [formulaAt, numberAt]: Point[] = n
    ? [[room.x0 + (room.x1 - room.x0) * 0.32, ry], [room.x0 + (room.x1 - room.x0) * 0.78, ry]]
    : [[rx - (K_CHARS * 0.5 * em) / 2 - em, ry], [rx + (RULE_CHARS * 0.5 * em) / 2 + em, ry]];
  const one = (tex: string) => inColour(ROLE_TONES.one, tex);
  const two = (tex: string) => inColour(ROLE_TONES.two, tex);
  const sky = (tex: string) => inColour(ROLE_TONES.sky, tex);
  s.formula(() => `\\frac{${two("dv")}}{dt}=-${one("x")}-${sky("k")}${two("v")}`, formulaAt[0], formulaAt[1], { chars: RULE_CHARS, rows: 2 });
  s.record((value) => `k=${sky(plainTo(value, 2))}`, FRICTION, (read) => read.value(spiral, "damp"), numberAt[0], numberAt[1], { chars: K_CHARS, rows: 1 });
  return [spiral, pt, axes];
}

// --- step 7, pieces ---

function pieces(s: Sheet): string[] {
  const [swing, plane] = [swingBox(s), planeBox(s)];
  const clock = (read: Read<Items>): number => timeOf(read, FRICTION_SECONDS, FRICTION_END);
  const axes = s.graph(plane, SWING_PLANE, {});
  planeNames(s, plane, { across: "axis.place", up: "axis.speed" });
  planeTitle(s, plane, "plane.name");
  // the pieces are drawn first, so the path of the point runs over them
  const field = strokesOn(s, plane, SWING_PLANE, fieldOf("swing"));
  const spiral = path(s, "swing", plane, PUSHED, { tone: "one", damp: FRICTION, solo: true });
  s.link(spiral, "up", clock);
  const state = (read: Read<Items>): State => stateAt("swing", PUSHED, FRICTION, clock(read));
  const pt = dotOnPlane(s, axes, SWING_PLANE, plane, state, PUSHED, { tone: "ink", size: DOT_SIZE });
  hang(s, swingIn(swing), state);
  return [spiral, pt, ...field];
}

// --- step 8, click ---

/** the name of the attractor beside a plane, with a leader from the place it names: the leader runs to the left of the name */
function attractorName(s: Sheet, plane: { x1: number }, from: Point, level: number): string[] {
  const gap = nameGap(s);
  const name = s.label("attractor.name", plane.x1 + gap, level, { align: "left", tone: "ink" });
  const leader = s.seg(from[0], from[1], plane.x1, level, { tone: "muted" });
  return [name, leader];
}

function click(s: Sheet): string[] {
  const [swing, plane] = [swingBox(s), planeBox(s)];
  const clock = (read: Read<Items>): number => timeOf(read, CLICK_SECONDS, CLICK_END);
  const axes = s.graph(plane, SWING_PLANE, {});
  planeNames(s, plane, { across: "axis.place", up: "axis.speed" });
  planeTitle(s, plane, "plane.name");
  const field = strokesOn(s, plane, SWING_PLANE, fieldOf("swing"));
  // the path that is there before the first press, and the starts the reader places: each is a path and a ring at its start, kept in four places that the oldest is given up from
  const main = path(s, "swing", plane, PUSHED, { tone: "one", damp: FRICTION, up: CLICK_END, solo: true });
  const slots = [0, 1, 2, 3].map(() => ({
    trail: path(s, "swing", plane, PUSHED, { tone: "sky", damp: FRICTION, up: CLICK_END, off: true }),
    ring: s.dot(plane.x0, plane.y0, { tone: "sky", size: START_SIZE, off: true, trail: 0 }),
  }));
  s.act("click", () => ({}));
  s.act("latest", (slot) => (slot > 0 ? { [main]: { sx: startOf(slot)[0], sy: startOf(slot)[1] } } : {}));
  slots.forEach((one, j) =>
    s.act(`s${j}`, (slot) => {
      if (slot <= 0) return {};
      const [x, y] = startOf(slot);
      const at = mapIn(plane, SWING_PLANE, x, y);
      return { [one.trail]: { sx: x, sy: y, alpha: 1 }, [one.ring]: { x: at[0], y: at[1], alpha: 1 } };
    }),
  );
  const state = (read: Read<Items>): State => stateAt("swing", [read.value(main, "sx"), read.value(main, "sy")], FRICTION, clock(read));
  const pt = dotOnPlane(s, axes, SWING_PLANE, plane, state, PUSHED, { tone: "ink", size: DOT_SIZE });
  hang(s, swingIn(swing), state);
  // the centre is the place the paths come to: a mark on it, the name beside the plane below the name of the horizontal axis, and a line from the mark to the name
  const [cx, cy] = middleOf(plane);
  const rest = s.dot(cx, cy, { tone: "ink", size: REST_SIZE });
  const [name] = attractorName(s, plane, [cx, cy], cy - NAME_DROP * heightOf(s, "label"));
  return [main, pt, rest, name, ...field];
}

// --- step 9, pumped ---

function pumped(s: Sheet): string[] {
  const [swing, plane] = [swingBox(s), planeBox(s)];
  const clock = (read: Read<Items>): number => timeOf(read, PUMP_SECONDS, PUMP_END);
  const axes = s.graph(plane, DRIVEN_PLANE, {});
  planeNames(s, plane, { across: "axis.place", up: "axis.speed" });
  const field = strokesOn(s, plane, DRIVEN_PLANE, fieldOf("driven"));
  // the two paths: from inside the loop, and from outside it; each starts at a small ring and each has its own dot
  const paths = [
    { start: INSIDE, tone: "two" as const },
    { start: OUTSIDE, tone: "sky" as const },
  ].map(({ start, tone }) => {
    const line = path(s, "driven", plane, start, { tone, solo: true });
    s.link(line, "up", clock);
    const at = mapIn(plane, DRIVEN_PLANE, start[0], start[1]);
    s.dot(at[0], at[1], { tone, size: START_SIZE });
    const dot = dotOnPlane(s, axes, DRIVEN_PLANE, plane, (read) => drivenAt(start, clock(read)), start, { tone, size: DOT_SIZE });
    return { line, dot };
  });
  hang(s, swingIn(swing), (read) => drivenAt(INSIDE, clock(read)));
  const loop = mapIn(plane, DRIVEN_PLANE, LOOP_AT[0], LOOP_AT[1]);
  const [name] = attractorName(s, plane, loop, loop[1]);
  return [...paths.flatMap((p) => [p.line, p.dot]), name, ...field];
}

export const RUN: Plan[] = [
  { id: "friction", layout: "pair", acts: ["friction"], build: friction },
  { id: "pieces", layout: "pair", build: pieces },
  { id: "click", layout: "pair", acts: ["click", "latest", "s0", "s1", "s2", "s3"], build: click },
  { id: "pumped", layout: "pair", build: pumped },
];
