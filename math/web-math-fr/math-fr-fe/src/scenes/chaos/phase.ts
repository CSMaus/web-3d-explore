import type { Pen } from "@/components/Plot";
import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { approach, num } from "@/lib/storyline";
import { clearance, fit, half, over, placeOf, plateBox, roomOf, spaceOf, spotsAround, under } from "@/scenes/chaos/field";
import type { Box, Mark, Spot } from "@/scenes/chaos/field";
import { clamp01, lerp, ramp, sDot, sLine, sRing, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/chaos/phase";
import { integrate, oscillator, vanDerPol } from "@/systems/flow";
import type { Field } from "@/systems/flow";

type Point = [number, number];
/** a plane of states on the stage: its centre, half its side, the state shown at its edge, and how far it is tilted back */
type Plane = { cx: number; cy: number; half: number; ext: number; tilt: number };
/** where everything stands: the two swings, the main plane, the plane split off it, and the third axis */
type Lay = { ax: number; bx: number; main: Plane; left: Plane; la: number; third: number };
type Glide = { from: number; to: number; s: number };
/** a label of the frame, the share it is planned to show at, and the marks it keeps clear of with their own shares */
export type Label ={ s: string; spot: Spot; alpha: number; colour: string; marks: { m: Mark; a: number }[]; first?: boolean };

export type Values = { friction: number; starts: Point[]; count: number };
export const FRICTION = 0.3;
export const DEFAULTS: Values = { friction: FRICTION, starts: [], count: 0 };
export type Data = { values: Values };

// the swing is pushed once at its lowest place with this speed; the self-driven swing has the page's mu
const PUSH = 1.6;
const S0: Point = [0, PUSH];
const MU = 1;
const INSIDE: Point = [0.2, 0];
const OUTSIDE: Point = [3, -2.5];
// two more starts of the click step, and the starts of the plane of the point attractor
const PRESETS: Point[] = [[-1.8, 1.1], [1.5, -1.4]];
const FATES: Point[] = [[-1.8, 1.1], [1.6, -1.3], [1.3, 1.5]];
/** the places the button puts a start at, in turn */
export const PLACES: Point[] = [[-1.4, -1.5], [1.2, 1.7], [2, 0.4], [-2, -0.3], [0.5, -2], [-0.6, 1.9]];
/** the most starts placed by the reader kept on the plane; a newer one takes the place of the oldest */
export const KEEP = 6;

// the state shown at the edge of the plane: for the swing with friction and for the self-driven swing
const EXT_OSC = 2.3;
const EXT_VDP = 3.4;
// a start is held inside this share of the edge, so its path, which never grows, stays on the plane
const REACH = 0.95;
// the swing's own time that passes in one second of the story
const RATE = 2.1;
const DT = 0.02;
const SPAN = 60;
const TURN = 2 * Math.PI;
// the self-driven paths are on their loop from this time on
const LOOP_FROM = 30;
const DRAW_DU = 0.08;

const SIDE_X = 17;
const TWO_AX = 28;
const TWO_BX = 66;
const PIVOT_Y = 68;
const ROD = 24;
const BEAM = 6;
const SEAT_W = 6;
const SEAT_WEIGHT = 4;
const BEAM_WEIGHT = 2;
const ANGLE = 0.3;
const ARROW_K = 4;
const HEAD = 1.4;
const HEAD_ANGLE = 0.5;

const MAIN = { cx: 64, cy: 38, half: 29 };
const FATE_L = { cx: 26, cy: 38, half: 20 };
const FATE_R = { cx: 74, cy: 38, half: 20 };
const TICK = 1.2;
const TICK_PX = 4;
const FOLDED = { cx: 60, cy: 28, half: 22 };
const TILT = 1;
const SHEAR = 0.5;
// the height of the third axis, in halves of the plane's side
const THIRD = 1.6;

const SIZE = 2.2;
const THIN = 1;
const PATH_WEIGHT = 2;
const LOOP_WEIGHT = 3.5;
const DOT = 3;
const POINT = 5;
const RING = 1.6;
// a ring stays wider than the point of the state, which may stand on it
const RING_PX = 8;
const DASH = [5, 4];
const GRID = 12;
const STROKE_SHARE = 0.6;
const FIELD_ALPHA = 0.7;

// the clock of each step's order, in seconds from its entry
const GROW: [number, number] = [0, 0.5];
const ARROW_IN: [number, number] = [0.3, 0.8];
const FLY = 1.2;
const LABELS_IN: [number, number] = [0.4, 0.8];
const GLIDE = 0.6;
const JOIN: [number, number] = [0.3, 0.7];
const AXES_IN: [number, number] = [0.4, 1.0];
const GUIDES_IN: [number, number] = [0.9, 1.4];
const GUIDES_BACK: [number, number] = [0.2, 0.6];
const POP: [number, number] = [1.3, 1.5];
const POP_LEAST = 0.2;
const OUT = 0.4;
const MORPH = 1.2;
const UNMORPH = 0.6;
const APPEAR_FROM = 0.1;
const APPEAR_SPREAD = 1.4;
const STROKE_GROW = 0.3;
const RETRACT = 0.4;
const CANON_RING: [number, number] = [0.1, 0.3];
const PRESET_BORN = [0.3, 0.6];
const PRESET_BACK = 0.5;
const PRESET_LATE = 0.9;
const RING_OUT = 0.2;
const REST_IN: [number, number] = [1.2, 1.6];
const REWIND = 0.5;
const COLLAPSE = 0.6;
const TURN_FIELD: [number, number] = [0.2, 0.9];
const ZOOM_BACK = 0.6;
const RINGS_GONE: [number, number] = [0.45, 0.55];
const INSIDE_RING = 0.6;
const RING_POP = 0.1;
const OUTSIDE_RING = 0.8;
const PATHS_AT = 0.9;
const SPLIT_WAIT = 0.3;
const PLANE_OUT = 0.25;
const LEFT_TURN: [number, number] = [0.3, 0.9];
const LEFT_PATHS = 0.6;
const LEFT_APART = 0.2;
const LEFT_OUT = 0.3;
const LEFT_REST: [number, number] = [1.0, 1.4];
const LOOP_IN: [number, number] = [0.8, 1.3];
const FATE_LABELS: [number, number] = [1.0, 1.4];
const LABELS_OUT: [number, number] = [0, 0.3];
const NAMES_OUT: [number, number] = [0, 0.4];
const NAMES_IN: [number, number] = [0.2, 0.6];
const NAMES_LAG = 0.2;
const FOLD_MOVE = 0.5;
const FOLD_TILT = 0.6;
const FOLD_THIRD = 0.9;
const NAMES_BACK: [number, number] = [1.1, 1.4];
const THIRD_NAME: [number, number] = [0.9, 1];
const MARK_GONE = 0.4;
const WORDS_BACK: [number, number] = [0.3, 0.6];
// a share of the picture closes the gap from what was seen of it to its plan at no more than its whole range over this time
const SETTLE = 0.4;
// an age by which every order of a step has played, so a plan there is the value it settles at
const LATE = 1e4;
// the start or the length of a drawn path catches up with its plan at most this much of the swing's own time each second
const PATH_RATE = (2 * TURN) / MORPH;
// the name of the third axis fades in and out over no less than this time
const NAME_FADE = 0.3;
// a label fades out over this clear space before its plate would touch another label or mark, and counts as there from this share on
export const CLEAR = 3;
export const CLEAR_PX = 12;
const SEEN = 0.1;
// the dot on an axis comes in over this last length of the line that reaches it
const DOT_IN = 1.5;
const DAMP_GLIDE = 0.5;
const CAM_RATE = 6;
const MAX_DT = 0.1;
// a caught-up quantity follows its plan while the plan moves no faster than this many times its rate; a faster change is a jump of the plan, closed at the rate
const FOLLOW = 5;

const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const lerpPoint = (a: Point, b: Point, k: number): Point => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const unit = (p: Point): Point => {
  const r = Math.hypot(p[0], p[1]);
  return r > 0 ? [p[0] / r, p[1] / r] : [0, 0];
};
/** a start held inside the plane, so the path from it never leaves it */
const inside = (p: Point): Point => {
  const r = Math.hypot(p[0], p[1]);
  const most = EXT_OSC * REACH;
  return r > most ? [(p[0] * most) / r, (p[1] * most) / r] : p;
};

const paths = new Map<string, Float64Array>();
/** a path from a start, worked out once by the page's own integrator */
function pathOf(f: Field, key: string, start: Point): Float64Array {
  const known = paths.get(key);
  if (known) return known;
  const xs = integrate(f, [start[0], start[1]], DT, Math.round(SPAN / DT) + 1, "rk4").xs;
  paths.set(key, xs);
  return xs;
}

function onPath(xs: Float64Array, u: number): Point {
  const n = xs.length / 2 - 1;
  const k = Math.max(0, Math.min(n, u / DT));
  const i = Math.min(n - 1, Math.floor(k));
  const s = k - i;
  return [lerp(xs[i * 2], xs[i * 2 + 2], s), lerp(xs[i * 2 + 1], xs[i * 2 + 3], s)];
}

const damped = (d: number): Field => oscillator(d, 1);
const driven = vanDerPol(MU);
const circleAt = (u: number) => onPath(pathOf(damped(0), "circle", S0), ((u % TURN) + TURN) % TURN);
const spiralAt = (d: number, u: number) => onPath(pathOf(damped(d), `spiral ${d}`, S0), u);
const startPath = (d: number, p: Point) => pathOf(damped(d), `start ${d} ${p[0]} ${p[1]}`, p);

/** how long one turn of the self-driven loop takes, measured on the path from inside: the time between two crossings of the middle position to the right */
function periodOf(): number {
  const xs = pathOf(driven, "inside", INSIDE);
  const times: number[] = [];
  for (let i = Math.round(LOOP_FROM / DT); i * 2 + 2 < xs.length && times.length < 2; i += 1) {
    if (xs[i * 2] < 0 && xs[i * 2 + 2] >= 0) times.push((i + xs[i * 2] / (xs[i * 2] - xs[i * 2 + 2])) * DT);
  }
  return times.length === 2 ? times[1] - times[0] : TURN;
}
let period = 0;
/** a time on a self-driven path, folded back onto its loop once it runs past the path worked out */
function foldOf(u: number): number {
  if (!period) period = periodOf();
  return u <= SPAN ? u : LOOP_FROM + ((u - LOOP_FROM) % period);
}
const onDriven = (key: string, start: Point, u: number): Point => onPath(pathOf(driven, key, start), foldOf(u));
/** one turn of the loop every self-driven start winds onto */
function loopPoints(): Point[] {
  if (!period) period = periodOf();
  const pts: Point[] = [];
  for (let u = LOOP_FROM; u <= LOOP_FROM + period + DRAW_DU; u += DRAW_DU) pts.push(onDriven("inside", INSIDE, u));
  return pts;
}

/** a pointer on the stage as a state of the plane of the click step, or null off the plane */
export function stateOf(sx: number, sy: number): Point | null {
  const u = (sx - MAIN.cx) / MAIN.half;
  const w = (sy - MAIN.cy) / MAIN.half;
  if (Math.abs(u) > 1 || Math.abs(w) > 1) return null;
  return inside([Number((u * EXT_OSC).toFixed(2)), Number((w * EXT_OSC).toFixed(2))]);
}

export function build(values: Values): Data {
  return { values };
}

export function applyAct(set: Set, values: Values, act: Act | null): Set {
  if (act === "friction") return { ...set, friction: values.friction };
  if (act === "click") return { ...set, placed: values.count };
  return set;
}

export function onStep(): Values {
  return DEFAULTS;
}

/** the starts on the click step: the swing's own, the two placed with the step, and the reader's, as many as are kept */
const startsOn = (placed: number) => 1 + PRESETS.length + Math.min(placed, KEEP);

export function topLine(top: Top, _data: Data, set: Set): string {
  switch (top) {
    case "friction":
      return L("Friction: {{f}}", { f: set.friction.toFixed(2) });
    case "click":
      return L("Starts: {{n}}", { n: num(startsOn(set.placed)) });
  }
}

// the step on show at the last frame, the clock time it came on show, the step before it, and how long that one was on show
const entry = { step: -1, at: 0, from: -1, left: 0 };
// the clock time the push of the swing's own path starts, and of the two self-driven paths, and where those stood when left
const spin = { at: 0 };
// how much of the loop the loop step drew before friction came in
const loop = { drawn: TURN };
const drive = { at: 0, back: 0 };
// the gap the point closes after a change of step or of source, since when, and the source it shows
const glide = { off: [0, 0] as Point, at: -Infinity, key: "" };
let last: Point = S0;
// the starts placed by the reader: where, when they came, and when they were taken away
const marks = new Map<number, { p: Point; born: number; gone: number }>();
// the shares and lengths of the picture as last seen, and the same as the step before was left
export const frame = new Map<string, number>();
export const before = new Map<string, number>();
// each held quantity: where it stands, the clock time of that, and whether it has caught up with its plan on this step
const holds = new Map<string, { v: number; t: number; on: boolean }>();

const tauOf = (at: number, t: number) => Math.max(0, t - at) * RATE;

/** what was seen of a held quantity: a share drawn fainter, or not at all, is recorded as seen */
export const seen = (key: string, share: number) => frame.set(key, (frame.get(key) ?? 0) * share);

/** every held quantity forgotten, for a picture that starts again */
export function forget() {
  frame.clear();
  holds.clear();
}

/** a new step: what was seen is kept as the step before, and every held quantity starts from what was seen of it; one not seen takes its plan */
export function rebase(t: number) {
  before.clear();
  frame.forEach((v, key) => before.set(key, v));
  frame.clear();
  holds.forEach((h, key) => {
    const was = before.get(key);
    if (was === undefined) holds.delete(key);
    else Object.assign(h, { v: was, t, on: false });
  });
}

/**
 * a quantity of the picture, moved from what was last seen of it towards its plan at a bounded rate and only ever
 * towards the value its plan settles at, so nothing jumps, nothing hidden comes back, and nothing rises only to fall.
 * once caught up a share follows its plan as long as the plan moves smoothly; a jump of the plan within a step, from
 * an action, a slider or a stop, is closed again at the rate. a bounded quantity never moves faster than its rate
 */
export function heldOf(key: string, plan: number, settled: number, t: number, still: boolean, rate: number, bounded = false): number {
  const h = holds.get(key);
  if (still || !h) {
    holds.set(key, { v: plan, t, on: !bounded });
    frame.set(key, plan);
    return plan;
  }
  const most = rate * Math.min(MAX_DT, Math.max(0, t - h.t));
  h.t = t;
  const near = Math.abs(plan - h.v);
  if ((h.on && near <= most * FOLLOW) || near <= most) {
    h.v = plan;
    h.on = !bounded;
  } else {
    h.on = false;
    const next = h.v + Math.sign(plan - h.v) * most;
    h.v = Math.min(Math.max(next, Math.min(h.v, settled)), Math.max(h.v, settled));
  }
  frame.set(key, h.v);
  return h.v;
}

/** the seconds since the step came on show, so its order plays on every entry, Back included; a still picture shows it whole */
function ageOf(step: number, t: number, playing?: boolean): number {
  if (t < entry.at) {
    Object.assign(entry, { step: -1, at: t, from: -1, left: 0 });
    spin.at = t;
    drive.at = t;
    marks.clear();
    forget();
  }
  if (step !== entry.step) {
    entry.left = t - entry.at;
    entry.from = entry.step;
    entry.step = step;
    entry.at = t;
    rebase(t);
    if (step === 0) spin.at = t + FLY;
    // friction starts on the first turn of the push path, where the loop passes the same place, so the swing has its whole swing left to lose
    if (step === 3 && entry.from === 2) {
      const now = tauOf(spin.at, t);
      loop.drawn = Math.min(before.get("len") ?? TURN, TURN);
      spin.at = t - (now % TURN) / RATE;
      const start = holds.get("own from");
      if (start) start.v -= now - (now % TURN);
    }
    // the reader's starts fade from where they stood when the click step comes back
    if (step === 5 && entry.from === 6) {
      marks.forEach((m) => {
        if (m.gone >= t) return;
        m.born += t - m.gone;
        m.gone = t;
      });
    }
    // the self-driven paths go on from the length they were seen at, or start after a wait
    if (step === 6) {
      drive.back = foldOf(tauOf(drive.at, t));
      const was = before.get("drive len") ?? 0;
      drive.at = entry.from === 5 && was > 0.01 ? t - was / RATE : t + PATHS_AT;
    }
  }
  return playing === false ? Infinity : t - entry.at;
}

const back = (step: number) => entry.from > step;

// the friction as last aimed at, where it glided from, and when
const held = { aim: FRICTION, from: FRICTION, at: -Infinity };

function dampOf(aim: number, t: number, playing?: boolean): Glide {
  if (playing === false || t < held.at) {
    Object.assign(held, { aim, from: aim, at: -Infinity });
    return { from: aim, to: aim, s: 1 };
  }
  if (aim !== held.aim) {
    held.from = held.aim;
    held.aim = aim;
    held.at = t;
  }
  return { from: held.from, to: held.aim, s: ramp(t - held.at, 0, DAMP_GLIDE) };
}

/** the swing's own path with friction, the old friction turning into the new */
const spiralOf = (d: Glide, u: number): Point => lerpPoint(spiralAt(d.from, u), spiralAt(d.to, u), d.s);
/** the path pushed from the lowest place: the closed loop at k 0, the spiral of friction at k 1 */
const ownAt = (d: Glide, k: number, u: number): Point => (k <= 0 ? circleAt(u) : lerpPoint(circleAt(u), spiralOf(d, u), k));

const plain = (p: { cx: number; cy: number; half: number }, ext: number): Plane => ({ ...p, ext, tilt: 0 });

/** where everything aims on each step at this moment of its order */
function layoutOf(step: number, age: number, apart: boolean, stay: boolean): Lay {
  const ext = step >= 6 || (step === 5 && back(5) && age < ZOOM_BACK) ? EXT_VDP : EXT_OSC;
  let main = plain(MAIN, ext);
  let left = main;
  let la = 0;
  let third = 0;
  if (step === 7) {
    main = plain(FATE_R, EXT_VDP);
    left = main;
    // the copy leaves the plane only once the swing beside it has shrunk out of its way; coming back, it stays where it is
    if (age >= SPLIT_WAIT || back(7)) {
      left = plain(FATE_L, EXT_OSC);
      la = 1;
    }
  }
  if (step === 8) {
    main = age < FOLD_MOVE ? plain(FATE_R, EXT_VDP) : { ...plain(FOLDED, EXT_VDP), tilt: age < FOLD_TILT ? 0 : TILT };
    left = stay ? plain(FATE_L, EXT_OSC) : { ...main, ext: EXT_OSC };
    la = stay ? 1 : 0;
    third = age < FOLD_THIRD ? 0 : 1;
  }
  if (step === 6 && stay) {
    main = plain(FATE_R, EXT_VDP);
    left = plain(FATE_L, EXT_OSC);
    la = 1;
  }
  return { ax: apart ? TWO_AX : SIDE_X, bx: apart ? TWO_BX : SIDE_X, main, left, la, third };
}

// the layout as last drawn, and the clock time of that frame
const cam: { lay: Lay | null; t: number } = { lay: null, t: 0 };

const easePlane = (a: Plane, b: Plane, go: (x: number, y: number) => number): Plane => ({
  cx: go(a.cx, b.cx),
  cy: go(a.cy, b.cy),
  half: go(a.half, b.half),
  ext: Math.exp(go(Math.log(a.ext), Math.log(b.ext))),
  tilt: go(a.tilt, b.tilt),
});

/** the layout eased towards its aim, frame by frame; a still picture or a fresh start puts it there at once */
function cameraOf(target: Lay, t: number, playing?: boolean): Lay {
  if (playing === false || !cam.lay || t < cam.t) {
    cam.lay = target;
    cam.t = t;
    return target;
  }
  const dt = Math.min(MAX_DT, t - cam.t);
  const go = (a: number, b: number) => approach(a, b, dt, CAM_RATE);
  const v = cam.lay;
  cam.lay = { ax: go(v.ax, target.ax), bx: go(v.bx, target.bx), main: easePlane(v.main, target.main, go), left: easePlane(v.left, target.left, go), la: go(v.la, target.la), third: go(v.third, target.third) };
  cam.t = t;
  return cam.lay;
}

/** a point of the plane, in stage units from its centre, put on the stage; a tilted plane leans back like a floor */
function onStage(pl: Plane, q: Point): Point {
  const c = Math.cos(pl.tilt);
  const k = SHEAR * Math.sin(pl.tilt);
  return [pl.cx + q[0] + q[1] * k, pl.cy + q[1] * c];
}
const localOf = (pl: Plane, p: Point): Point => [(p[0] * pl.half) / pl.ext, (p[1] * pl.half) / pl.ext];
const at = (pl: Plane, p: Point): Point => onStage(pl, localOf(pl, p));

/** a path on the plane from one time to another, scaled towards the centre by a share */
function pathPoints(pl: Plane, f: (u: number) => Point, u0: number, u1: number, shrink = 0): Point[] {
  const pts: Point[] = [];
  if (u1 <= u0) return pts;
  const keep = 1 - shrink;
  for (let u = u0; u < u1; u += DRAW_DU) {
    const p = f(u);
    pts.push(at(pl, [p[0] * keep, p[1] * keep]));
  }
  const p = f(u1);
  pts.push(at(pl, [p[0] * keep, p[1] * keep]));
  return pts;
}

function drawArrow(pen: Pen, st: Stage, from: Point, dir: Point, len: number, colour: string) {
  if (len <= 0.05) return;
  const d = unit(dir);
  const tip: Point = [from[0] + d[0] * len, from[1] + d[1] * len];
  const angle = Math.atan2(d[1], d[0]);
  const head = Math.min(HEAD, len / 2);
  sLine(pen, st, [from, tip], colour, PATH_WEIGHT);
  for (const side of [-1, 1]) {
    const a = angle + Math.PI + side * HEAD_ANGLE;
    sLine(pen, st, [tip, [tip[0] + Math.cos(a) * head, tip[1] + Math.sin(a) * head]], colour, PATH_WEIGHT);
  }
}

/** the lowest the seat of a swing of this size reaches, under its pivot, with the seat's own thickness */
const seatLow = (st: Stage, k: number) => PIVOT_Y - ROD * k - half(st, SEAT_WEIGHT);

/** where the seat of a swing hangs, the way along which it moves, and its speed arrow from the seat's edge to its tip */
function swingOf(px: number, k: number, angle: number, speed: number, arrow: number) {
  const seat: Point = [px + Math.sin(angle) * ROD * k, PIVOT_Y - Math.cos(angle) * ROD * k];
  const sign = speed < 0 ? -1 : 1;
  const along: Point = [Math.cos(angle), Math.sin(angle)];
  const way: Point = [sign * along[0], sign * along[1]];
  const w = (SEAT_W / 2) * k;
  const from: Point = [seat[0] + way[0] * w, seat[1] + way[1] * w];
  const len = Math.abs(speed) * ARROW_K * k * arrow;
  const tip: Point = [from[0] + way[0] * len, from[1] + way[1] * len];
  return { seat, along, way, w, from, len, tip };
}

/** a swing seen from the side: its beam, its rope and its seat, at an angle; its speed as an arrow along the way the seat moves */
function drawSwing(pen: Pen, st: Stage, px: number, k: number, angle: number, alpha: number, speed: number, arrow: number) {
  if (k * alpha < 0.01) return;
  const { seat, along, way, w, from, len } = swingOf(px, k, angle, speed, arrow);
  withAlpha(pen, alpha, () => {
    sLine(pen, st, [[px - BEAM * k, PIVOT_Y], [px + BEAM * k, PIVOT_Y]], MUTED, BEAM_WEIGHT);
    sLine(pen, st, [[px, PIVOT_Y], seat], INK, THIN);
    sLine(pen, st, [[seat[0] - along[0] * w, seat[1] - along[1] * w], [seat[0] + along[0] * w, seat[1] + along[1] * w]], INK, SEAT_WEIGHT);
    drawArrow(pen, st, from, way, len, TWO);
  });
}

/** the first share of a line through points, by its length */
function partOf(pts: Point[], share: number): Point[] {
  const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let rest = share * lens.reduce((a, b) => a + b, 0);
  const out: Point[] = [pts[0]];
  for (let i = 0; i < lens.length; i += 1) {
    if (rest >= lens[i]) {
      out.push(pts[i + 1]);
      rest -= lens[i];
      continue;
    }
    if (lens[i] > 0) out.push(lerpPoint(pts[i], pts[i + 1], rest / lens[i]));
    break;
  }
  return out;
}

/** a dashed line from the swing to an axis and on from there to the point, drawn up to a share; the dot on the axis comes in as the line reaches it */
function drawLink(pen: Pen, st: Stage, from: Point, onAxis: Point, to: Point, share: number, colour: string) {
  const reach = share * (Math.hypot(onAxis[0] - from[0], onAxis[1] - from[1]) + Math.hypot(to[0] - onAxis[0], to[1] - onAxis[1]));
  pen.ctx.setLineDash(DASH);
  sLine(pen, st, partOf([from, onAxis, to], share), colour, THIN);
  pen.ctx.setLineDash([]);
  const first = Math.hypot(onAxis[0] - from[0], onAxis[1] - from[1]);
  withAlpha(pen, ramp(reach, first - DOT_IN, first), () => sDot(pen, st, onAxis[0], onAxis[1], DOT, colour));
}

/** the names of the two axes of a plane, at the end of the bottom one and above the top of the side one */
function namesOf(pen: Pen, st: Stage, pl: Plane, alpha: number): Label[] {
  const h = pl.half;
  const sp = spaceOf(st);
  const tall = roomOf(pen, st, "0", SIZE).h;
  const end = onStage(pl, [h, -h]);
  const top = onStage(pl, [-h, h]);
  return [
    { s: L("Position"), spot: { x: end[0], y: under(end[1] - fit(st, TICK, TICK_PX), tall, sp), align: "right" }, alpha, colour: MUTED, marks: [] },
    { s: L("Speed"), spot: { x: top[0], y: over(top[1], tall, sp), align: "left" }, alpha, colour: MUTED, marks: [] },
  ];
}

/**
 * the labels of the frame. a label is fully gone while its plate would touch another shown label or mark, and
 * fades over a clear space before that, so labels that move into each other never cover each other; a label that
 * comes first is not gated by the others, which give way to it, so it keeps its own fade
 */
export function drawLabels(pen: Pen, st: Stage, labels: Label[]) {
  const clear = fit(st, CLEAR, CLEAR_PX);
  const boxes = labels.map((l) => plateBox(pen, st, l.s, l.spot, SIZE));
  const gateOf = (c: number, a: number) => Math.max(ramp(c, 0, clear), 1 - ramp(a, 0, SEEN));
  labels.forEach((l, i) => {
    if (l.alpha < 0.01) return;
    let gate = 1;
    labels.forEach((o, j) => {
      if (j !== i && !l.first) gate = Math.min(gate, gateOf(clearance(boxes[i], { box: boxes[j] }), o.alpha));
    });
    for (const { m, a } of l.marks) gate = Math.min(gate, gateOf(clearance(boxes[i], m), a));
    withAlpha(pen, l.alpha * gate, () => sText(pen, st, l.s, l.spot.x, l.spot.y, l.colour, l.spot.align, SIZE));
  });
}

/** the two axes of a plane along its bottom and its left side, grown from their corner by a share */
function drawAxes(pen: Pen, st: Stage, pl: Plane, grow: number, alpha: number) {
  if (alpha < 0.01) return;
  const h = pl.half;
  const corner = onStage(pl, [-h, -h]);
  withAlpha(pen, alpha, () => {
    sLine(pen, st, [corner, onStage(pl, [lerp(-h, h, grow), -h])], MUTED, THIN);
    sLine(pen, st, [corner, onStage(pl, [-h, lerp(-h, h, grow)])], MUTED, THIN);
  });
  // the middle of each axis, where the swing hangs straight down and where it stands still
  const tick = fit(st, TICK, TICK_PX);
  withAlpha(pen, alpha * ramp(grow, 0.5, 0.6), () => {
    sLine(pen, st, [onStage(pl, [0, -h]), onStage(pl, [0, -h - tick])], MUTED, THIN);
    sLine(pen, st, [onStage(pl, [-h, 0]), onStage(pl, [-h - tick, 0])], MUTED, THIN);
  });
}

/** the direction of the rule at every place of a plane as a short stroke; show gives each stroke's share of its length */
function drawStrokes(pen: Pen, st: Stage, pl: Plane, dir: (p: Point) => Point, show: (i: number, p: Point) => number, alpha: number) {
  if (alpha < 0.01) return;
  const cell = (2 * pl.half) / GRID;
  withAlpha(pen, alpha * FIELD_ALPHA, () => {
    for (let i = 0; i < GRID; i += 1) {
      for (let j = 0; j < GRID; j += 1) {
        const q: Point = [-pl.half + cell * (i + 0.5), -pl.half + cell * (j + 0.5)];
        const p: Point = [(q[0] * pl.ext) / pl.half, (q[1] * pl.ext) / pl.half];
        const len = cell * STROKE_SHARE * show(i * GRID + j, p);
        if (len < 0.05) continue;
        const d = unit(dir(p));
        sLine(pen, st, [onStage(pl, [q[0] - (d[0] * len) / 2, q[1] - (d[1] * len) / 2]), onStage(pl, [q[0] + (d[0] * len) / 2, q[1] + (d[1] * len) / 2])], MUTED, THIN);
      }
    }
  });
}

const fieldDir = (f: Field) => (p: Point): Point => unit(f(p, 0) as Point);
/** the direction of one rule turning into another's */
const mixDir = (a: Field, b: Field, k: number) => (p: Point): Point => unit(lerpPoint(fieldDir(a)(p), fieldDir(b)(p), k));

const nearKnown = new Map<number, { d: number[]; most: number }>();
/** how far each stroke of the main plane stands from the swing's own spiral, in states, so the strokes along it come first */
function nearOf(d: number): { d: number[]; most: number } {
  const known = nearKnown.get(d);
  if (known) return known;
  const spiral: Point[] = [];
  for (let u = 0; u <= SPAN; u += DRAW_DU * 2) spiral.push(spiralAt(d, u));
  const cell = (2 * EXT_OSC) / GRID;
  const out: number[] = [];
  for (let i = 0; i < GRID; i += 1) {
    for (let j = 0; j < GRID; j += 1) {
      const p: Point = [-EXT_OSC + cell * (i + 0.5), -EXT_OSC + cell * (j + 0.5)];
      out.push(spiral.reduce((m, s) => Math.min(m, Math.hypot(s[0] - p[0], s[1] - p[1])), Infinity));
    }
  }
  const found = { d: out, most: Math.max(...out) };
  nearKnown.set(d, found);
  return found;
}

/** a start: its ring, its path from a time up to a time, and a small dot at the head */
function drawStart(pen: Pen, st: Stage, pl: Plane, xs: (u: number) => Point, start: Point, upTo: number, ring: number, alpha: number, colour: string, shrink = 0, from = 0) {
  if (alpha < 0.01) return;
  const keep = 1 - shrink;
  withAlpha(pen, alpha, () => {
    if (upTo > Math.max(0, from)) sLine(pen, st, pathPoints(pl, xs, from, upTo, shrink), colour, PATH_WEIGHT);
    const s = at(pl, [start[0] * keep, start[1] * keep]);
    if (ring > 0.01) sRing(pen, st, s[0], s[1], fit(st, RING, RING_PX) * ring, INK, THIN);
    if (upTo > 0) {
      const p = xs(upTo);
      const head = at(pl, [p[0] * keep, p[1] * keep]);
      sDot(pen, st, head[0], head[1], DOT, colour);
    }
  });
}

/** the ring that marks the rest point at the centre of a plane */
function drawRest(pen: Pen, st: Stage, pl: Plane, grow: number, alpha: number) {
  if (grow * alpha < 0.01) return;
  const c = onStage(pl, [0, 0]);
  withAlpha(pen, alpha, () => sRing(pen, st, c[0], c[1], fit(st, RING, RING_PX) * grow, ONE, PATH_WEIGHT));
}

/** the places taken away from the reader's starts are kept a moment, so a start shrinks away instead of vanishing */
function marksOf(values: Values, t: number, keepAll: boolean) {
  const first = values.count - values.starts.length;
  const live = new Set<number>();
  values.starts.forEach((p, j) => {
    const n = first + j;
    live.add(n);
    if (!marks.has(n)) marks.set(n, { p: inside(p), born: t, gone: Infinity });
  });
  for (const [n, m] of marks) {
    if (!live.has(n) && m.gone === Infinity) m.gone = t;
    if (!keepAll && t - m.gone > MARK_GONE) marks.delete(n);
  }
  return [...marks.entries()].sort((a, b) => a[0] - b[0]);
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const step = set.step;
  const age = ageOf(step, t, playing);
  const still = playing === false;
  // every share of the picture is held: its plan is a function of the step's age, and its plan late in the step is where it settles
  const hold = (key: string, plan: (a: number) => number) => heldOf(key, plan(age), plan(LATE), t, still, 1 / SETTLE);
  // the swings stand apart on the first step, and on the second until the words under them have gone; back on the first step they part only once the plane they would cross has faded, unless they never met
  const wasApart = before.get("apart") !== 0;
  const apart = step === 0 ? !(back(0) && age < PLANE_OUT && !wasApart) : step === 1 && !back(1) && age < LABELS_OUT[1] && wasApart;
  frame.set("apart", apart ? 1 : 0);
  // on the last step, and back on the driven step, the plane split off waits while the names of the fates under it leave, then fades in its place, and only then joins the main plane, so it never lies over it
  const leaving = step === 8 || (step === 6 && entry.from === 7);
  const leftFrom = leaving && (before.get("fates") ?? 0) > 0.01 ? LABELS_OUT[1] : 0;
  const leftEnd = leaving && (before.get("left shown") ?? 0) > 0.01 ? leftFrom + LEFT_OUT : 0;
  const lay = cameraOf(layoutOf(step, age, apart, age < leftEnd), t, playing);
  const pl = lay.main;
  const d = dampOf(set.friction, t, playing);
  const dNow = lerp(d.from, d.to, d.s);
  const own = still ? SPAN : tauOf(spin.at, t);
  const drv = still ? SPAN : step === 6 && back(6) && age < REWIND ? lerp(drive.back, 0, smooth(age / REWIND)) : tauOf(drive.at, t);
  const clicks = marksOf(data.values, t, step === 6 && entry.from === 5 && age < COLLAPSE);
  const lastClick = step === 5 ? clicks.filter(([, m]) => m.gone === Infinity).pop() : undefined;

  // how far the swing's own path has turned from the loop into the spiral; back on the friction step a spiral not yet whole goes on forming instead of opening first
  const reform = back(3) && (before.get("k") ?? 1) > 0.99;
  const k = hold("k", (a) => {
    if (step === 2 && back(2)) return 1 - smooth(ramp(a, 0, UNMORPH));
    if (step === 3) return reform ? (a < UNMORPH ? 1 - smooth(a / UNMORPH) : smooth(ramp(a, UNMORPH, UNMORPH + MORPH))) : smooth(ramp(a, 0, MORPH));
    return step >= 4 ? 1 : 0;
  });

  // the state the step's point follows, glided into from where the point stood
  let target: Point = ownAt(d, k, own);
  let key = `${step}`;
  if (step === 0) target = own > 0 ? circleAt(own) : S0;
  if (lastClick) {
    const [n, m] = lastClick;
    target = onPath(startPath(d.to, m.p), still ? SPAN : tauOf(m.born, t));
    key = `${step} ${n}`;
  }
  if (step >= 6) target = onDriven("inside", INSIDE, drv);
  // on a new step or a new source inside it the gap between where the point stood and where it should be closes over a moment, so the point never jumps; a path that goes on where it was leaves no gap
  if (key !== glide.key) {
    glide.off = [last[0] - target[0], last[1] - target[1]];
    glide.at = t;
    glide.key = key;
  }
  const remain = still ? 0 : 1 - smooth(ramp(t - glide.at, 0, GLIDE));
  const state: Point = [target[0] + glide.off[0] * remain, target[1] + glide.off[1] * remain];
  last = state;

  const planeAlpha = hold("plane", (a) => (step === 0 ? Math.min(fade.plane, 1 - ramp(a, 0, PLANE_OUT)) : fade.plane));
  const fresh = !back(step);
  const labels: Label[] = [];

  // the plane's axes, which grow out of their corner on the step that brings the plane
  const grow = hold("grow", (a) => (step === 0 ? 0 : step === 1 && fresh ? smooth(ramp(a, AXES_IN[0], AXES_IN[1])) : 1));
  seen("grow", planeAlpha);
  // the axis names leave while the plane splits and come back on the folded plane, each time from where they stood
  const namesWas = before.get("names") ?? 1;
  const names = hold("names", (a) => {
    if (step === 6 && back(6)) return lerp(namesWas, 1, ramp(a, NAMES_IN[0], NAMES_IN[1]));
    if (step === 7) return namesWas * (1 - ramp(a, NAMES_OUT[0], NAMES_OUT[1]));
    if (step === 8) return ramp(a, NAMES_BACK[0], NAMES_BACK[1]);
    return step === 0 ? 0 : step === 1 && fresh ? ramp(a, AXES_IN[1] - NAMES_LAG, AXES_IN[1]) : 1;
  });
  seen("names", planeAlpha);
  drawAxes(pen, st, pl, grow, planeAlpha);
  labels.push(...namesOf(pen, st, pl, names * planeAlpha));

  // the strokes of the main plane: none before the strokes step; there they come along the spiral first
  const near = nearOf(d.to);
  const appear = (i: number, a: number) => smooth(ramp(a, APPEAR_FROM + (near.d[i] / near.most) * APPEAR_SPREAD, APPEAR_FROM + (near.d[i] / near.most) * APPEAR_SPREAD + STROKE_GROW));
  const strokePlan = (i: number) => (a: number) => {
    if (step === 3) return entry.from === 4 ? 1 - ramp(a, 0, RETRACT) : 0;
    if (step === 4) return back(4) ? (a < RETRACT ? 1 - ramp(a, 0, RETRACT) : appear(i, a - RETRACT)) : appear(i, a);
    return step >= 5 ? 1 : 0;
  };
  const strokes: number[] = [];
  for (let i = 0; i < GRID * GRID; i += 1) {
    strokes.push(hold(`stroke ${i}`, strokePlan(i)));
    seen(`stroke ${i}`, planeAlpha);
  }
  // how far the direction of the strokes has turned from the swing with friction to the self-driven swing
  const turned = hold("field", (a) => (step === 5 ? (back(5) ? 1 - smooth(ramp(a, TURN_FIELD[0], TURN_FIELD[1])) : 0) : step === 6 ? (back(6) ? 1 : smooth(ramp(a, TURN_FIELD[0], TURN_FIELD[1]))) : step >= 7 ? 1 : 0));
  drawStrokes(pen, st, pl, mixDir(damped(dNow), driven, turned), (i) => strokes[i], planeAlpha);

  // the plane split off for the point attractor, with its own strokes and spirals; leaving, it fades in its place before it slides back under the main plane
  const la = lay.la * hold("left", (a) => (step === 6 || step === 8 ? 1 - ramp(a, leftFrom, leftFrom + LEFT_OUT) : 1));
  frame.set("left shown", la);
  const turn = hold("turn", (a) => (step === 7 ? (back(7) ? 1 : smooth(ramp(a, LEFT_TURN[0], LEFT_TURN[1]))) : step === 8 ? 1 : 0));
  // the paths of the split plane grow only on the fates step, on from where they stood while the plane is still in sight; elsewhere they keep the length they had when it was left
  const shownWas = before.get("shown") ?? Infinity;
  const goesOn = back(7) || (before.get("left shown") ?? 0) > 0.01;
  const shown = still ? Infinity : step === 7 ? (goesOn ? shownWas : 0) + age : shownWas;
  frame.set("shown", shown);
  if (la > 0.01) {
    const lp = lay.left;
    drawAxes(pen, st, lp, 1, la * planeAlpha);
    drawStrokes(pen, st, lp, mixDir(driven, damped(FRICTION), turn), () => 1, la * planeAlpha);
    FATES.forEach((p, i) => {
      const from = LEFT_PATHS + i * LEFT_APART;
      const upTo = shown === Infinity ? SPAN : tauOf(from, shown);
      drawStart(pen, st, lp, (u) => onPath(startPath(FRICTION, p), u), p, upTo, ramp(shown, from - RING_POP, from + RING_POP), la * planeAlpha, SKY);
    });
    drawRest(pen, st, lp, smooth(ramp(shown, LEFT_REST[0], LEFT_REST[1])), la * planeAlpha);
  }

  // the swing's own path: the loop drawn once round, the loop opening into the spiral, the spiral, and its collapse into the centre
  // the time of the push path when this step and the step before came on show, and how much of the loop the loop step drew
  const ownIn = still ? SPAN : tauOf(spin.at, entry.at);
  const lenWas = Math.min(before.get("len") ?? 0, TURN);
  // the loop step draws the loop on from the length it was rewound to on the step before
  if (step === 2 && !back(2)) {
    const u0 = still ? 0 : ownIn - (entry.from === 1 ? lenWas : 0);
    const len = Math.min(own - u0, TURN);
    frame.set("len", len);
    frame.set("own from", own - len);
    withAlpha(pen, planeAlpha, () => sLine(pen, st, pathPoints(pl, circleAt, u0, u0 + len), ONE, PATH_WEIGHT));
  }
  if (step === 1 && entry.from === 2) {
    const len = lenWas * (1 - smooth(age / REWIND));
    frame.set("len", len);
    withAlpha(pen, planeAlpha, () => sLine(pen, st, pathPoints(pl, circleAt, own - len, own), ONE, PATH_WEIGHT));
  }
  // back on the click step the spiral grows out of the centre only once the self-driven paths have rewound into their rings
  const collapse = hold("collapse", (a) => (step >= 6 ? (step === 6 && entry.from === 5 ? smooth(ramp(a, 0, COLLAPSE)) : 1) : step === 5 && back(5) ? 1 - smooth(ramp(a, REWIND, REWIND + COLLAPSE)) : 0));
  // on the strokes step the loop goes on opening from where the friction step left it, and only then becomes the spiral of a start
  const opening = step === 4 && entry.from === 3 && k < 1;
  const ownLine = (step === 2 && back(2)) || step === 3 || opening;
  const ownStart = (step === 4 && !opening) || step === 5 || (step === 6 && entry.from === 5 && collapse < 1);
  // the path starts where the loop step's drawing started, a turn back at most, and reaches back to the push as the loop opens; a neighbouring step keeps that start
  let base = Math.max(0, ownIn - TURN);
  if (step === 3 && entry.from === 2) base = ownIn - loop.drawn;
  if ((step === 2 && entry.from === 3) || (step === 4 && entry.from === 3)) base = before.get("base") ?? base;
  frame.set("base", base);
  // a start before the push keeps its place: the loop before it folds into the push as the spiral forms, so the closed loop never opens a gap
  const fromOf = (kk: number) => (base < 0 ? base : lerp(base, 0, kk));
  const opens = (step === 2 && back(2)) || step === 3 || (step === 4 && entry.from === 3);
  // the start is held: it moves along the path at a bounded speed and only towards where it settles, so no turn is cut away at once
  const ownFrom = ownLine || ownStart ? heldOf("own from", opens ? fromOf(k) : 0, opens ? fromOf(step === 2 ? 0 : 1) : 0, t, still, PATH_RATE, true) : 0;
  if (!ownLine && !ownStart && !(step === 2 && !back(2))) frame.delete("own from");
  if (ownLine) {
    if (step === 2) frame.set("len", own - ownFrom);
    withAlpha(pen, planeAlpha, () => sLine(pen, st, pathPoints(pl, (u) => ownAt(d, k, u), ownFrom, own), ONE, PATH_WEIGHT));
  }
  const canon = hold("own ring", (a) => {
    if (step === 5) return back(5) ? 1 : ramp(a, CANON_RING[0], CANON_RING[1]);
    if (step === 4 && entry.from === 5) return 1 - ramp(a, PRESET_BACK, PRESET_BACK + RING_OUT);
    return step === 6 && entry.from === 5 ? 1 : 0;
  });
  if (ownStart) drawStart(pen, st, pl, (u) => spiralOf(d, u), S0, own, canon, planeAlpha * (1 - collapse), ONE, collapse, ownFrom);
  seen("own ring", ownStart ? 1 - collapse : 0);

  // the two starts placed with the click step, and the reader's own; they rewind into their rings when the step is left back to strokes, from the length they had
  PRESETS.forEach((p, i) => {
    const xs = (u: number) => onPath(startPath(d.to, p), u);
    const upWas = Math.min(SPAN, before.get(`preset ${i}`) ?? 0);
    const born = PRESET_BORN[i] + (back(5) ? PRESET_LATE : 0);
    const lenOf = (a: number) => {
      if (step === 5) return still ? SPAN : Math.min(SPAN, tauOf(born, a));
      if (step === 4 && entry.from === 5) return lerp(upWas, 0, smooth(a / PRESET_BACK));
      return step === 6 && entry.from === 5 ? upWas : 0;
    };
    const upTo = heldOf(`preset ${i}`, lenOf(age), lenOf(LATE), t, still, PATH_RATE);
    const ring = hold(`preset ring ${i}`, (a) => (step === 5 ? ramp(a, born - 0.1, born + 0.1) : step === 4 && entry.from === 5 ? 1 - ramp(a, PRESET_BACK, PRESET_BACK + RING_OUT) : step === 6 && entry.from === 5 ? 1 : 0));
    const drawn = step === 5 || (step === 4 && entry.from === 5 && age < PRESET_BACK + RING_OUT) || (step === 6 && entry.from === 5 && collapse < 1);
    if (drawn) drawStart(pen, st, pl, xs, p, upTo, ring, planeAlpha * (1 - collapse), SKY, collapse);
    seen(`preset ring ${i}`, drawn ? 1 - collapse : 0);
    seen(`preset ${i}`, drawn ? 1 : 0);
  });
  for (const [, m] of clicks) {
    const xs = (u: number) => onPath(startPath(d.to, m.p), u);
    const upTo = still ? SPAN : Math.min(SPAN, tauOf(m.born, Math.min(t, m.gone)));
    if (step === 6 && entry.from === 5) {
      drawStart(pen, st, pl, xs, m.p, upTo, 1, planeAlpha * (1 - collapse), SKY, collapse);
      continue;
    }
    const gone = m.gone === Infinity ? 0 : ramp(t - m.gone, 0, MARK_GONE);
    drawStart(pen, st, pl, xs, m.p, upTo * (1 - gone), 1 - gone, planeAlpha * (1 - gone) * (1 - collapse), SKY, collapse);
  }
  const rest = hold("rest", (a) => (step === 5 ? (back(5) ? smooth(ramp(a, RINGS_GONE[1], RINGS_GONE[1] + OUT)) : smooth(ramp(a, REST_IN[0], REST_IN[1]))) : (step === 6 || step === 4) && entry.from === 5 ? 1 - ramp(a, 0, OUT) : 0));
  seen("rest", planeAlpha);
  drawRest(pen, st, pl, rest, planeAlpha);

  // the two self-driven paths, from inside and from outside, and the loop they wind onto
  const fresh6 = step === 6 && !back(6);
  const ringOf = (at6: number) => (a: number) => (step === 5 ? (back(5) ? 1 - ramp(a, RINGS_GONE[0], RINGS_GONE[1]) : 0) : fresh6 ? ramp(a, at6 - RING_POP, at6 + RING_POP) : step >= 6 ? 1 : 0);
  const inRing = hold("inside ring", ringOf(INSIDE_RING));
  const outRing = hold("outside ring", ringOf(OUTSIDE_RING));
  const outShown = hold("outside", (a) => (step === 5 ? (back(5) ? 1 : 0) : fresh6 ? ramp(a, OUTSIDE_RING - RING_POP, OUTSIDE_RING + RING_POP) : step >= 6 ? 1 : 0));
  const selfDriven = step >= 6 || (step === 5 && back(5) && age < RINGS_GONE[1]);
  const driveTo = selfDriven ? Math.min(SPAN, step === 5 ? lerp(foldOf(tauOf(drive.at, entry.at)), 0, smooth(age / REWIND)) : drv) : 0;
  if (selfDriven) {
    drawStart(pen, st, pl, (u) => onDriven("inside", INSIDE, u), INSIDE, driveTo, inRing, planeAlpha, TWO);
    drawStart(pen, st, pl, (u) => onDriven("outside", OUTSIDE, u), OUTSIDE, driveTo, outRing, planeAlpha * outShown, SKY);
  }
  frame.set("drive len", driveTo);
  for (const key of ["inside ring", "outside ring", "outside"]) seen(key, selfDriven ? 1 : 0);
  const loopShown = hold("loop", (a) => (step === 7 ? (back(7) ? 1 : smooth(ramp(a, LOOP_IN[0], LOOP_IN[1]))) : step === 8 ? 1 : step === 6 && back(6) ? 1 - ramp(a, 0, OUT) : 0));
  seen("loop", planeAlpha);
  if (loopShown > 0.01) {
    const loop = loopPoints().map((p) => at(pl, p));
    withAlpha(pen, planeAlpha, () => sLine(pen, st, loop.slice(0, Math.max(2, Math.round(loop.length * loopShown))), ONE, LOOP_WEIGHT));
  }

  // the swings: the one at rest, and the one that moves with the state
  const size = hold("size", (a) => (step === 0 && fresh ? smooth(ramp(a, GROW[0], GROW[1])) : 1));
  const restAlpha = hold("rest swing", (a) => (step === 0 ? (fresh ? 1 : ramp(a, PLANE_OUT, PLANE_OUT + OUT)) : step === 1 && fresh ? 1 - ramp(a, JOIN[0], JOIN[1]) : 0));
  const arrow = hold("arrow", (a) => (step === 0 ? (fresh ? smooth(ramp(a, ARROW_IN[0], ARROW_IN[1])) : 1) : step === 1 ? (fresh ? 1 : smooth(ramp(a, 0, OUT))) : step === 2 && !back(2) ? 1 - smooth(ramp(a, 0, OUT)) : 0));
  // back on the driven step the swing grows only once the plane split off has faded from its place
  const room = hold("room", (a) => (step >= 7 ? 0 : step === 6 && leftEnd > 0 ? ramp(a, leftEnd, leftEnd + LEFT_OUT) : 1));
  const moving = size * fade.swing * room;
  const swing = swingOf(lay.bx, moving, state[0] * ANGLE, state[1], arrow);
  seen("arrow", moving > 0.01 ? 1 : 0);

  // two lines from the swing to the axes, from its seat to the position and from the tip of its speed arrow to the speed, which go on to meet at the point
  const local = localOf(pl, state);
  const guides = hold("guides", (a) => {
    if ((step === 2 && !back(2)) || (step === 0 && entry.from === 1)) return 1 - smooth(ramp(a, 0, OUT));
    if (step === 1) return fresh ? smooth(ramp(a, GUIDES_IN[0], GUIDES_IN[1])) : smooth(ramp(a, GUIDES_BACK[0], GUIDES_BACK[1]));
    return 0;
  });
  seen("guides", moving > 0.01 ? planeAlpha : 0);
  const p = at(pl, state);
  if (guides > 0.01 && moving > 0.01) {
    const h = pl.half;
    withAlpha(pen, planeAlpha, () => {
      drawLink(pen, st, swing.seat, onStage(pl, [local[0], -h]), p, guides, SKY);
      drawLink(pen, st, swing.tip, onStage(pl, [-h, local[1]]), p, guides, TWO);
    });
  }

  // the point of the state
  const pop = hold("pop", (a) => (step === 0 ? 0 : step === 1 && fresh ? smooth(ramp(a, POP[0], POP[1])) : 1));
  seen("pop", planeAlpha);
  withAlpha(pen, planeAlpha * pop, () => sDot(pen, st, p[0], p[1], POINT * Math.max(pop, POP_LEAST), INK));

  drawSwing(pen, st, lay.ax, size, 0, restAlpha, 0, 0);
  drawSwing(pen, st, lay.bx, moving, state[0] * ANGLE, 1, state[1], arrow);

  // the words of the first step, under the two seats; each keeps clear of the other and of the other swing
  const sp = spaceOf(st);
  const tall = roomOf(pen, st, "0", SIZE).h;
  const words = hold("words", (a) => (step === 0 ? (fresh ? ramp(a, LABELS_IN[0], LABELS_IN[1]) : ramp(a, WORDS_BACK[0], WORDS_BACK[1])) : step === 1 && fresh ? 1 - ramp(a, LABELS_OUT[0], LABELS_OUT[1]) : 0));
  const wordY = under(seatLow(st, size), tall, sp);
  const ropeOf = (px: number, seat: Point): Mark => ({ pts: [[px, PIVOT_Y], seat], r: half(st, SEAT_WEIGHT) });
  labels.push(
    { s: L("At rest"), spot: { x: lay.ax, y: wordY, align: "center" }, alpha: words, colour: INK, marks: [{ m: ropeOf(lay.bx, swing.seat), a: moving }] },
    { s: L("Moving"), spot: { x: lay.bx, y: wordY, align: "center" }, alpha: words, colour: INK, marks: [{ m: ropeOf(lay.ax, swingOf(lay.ax, size, 0, 0, 0).seat), a: restAlpha * size }] },
  );

  // the names of the two fates under their planes
  const fates = hold("fates", (a) => (step === 7 ? smooth(ramp(a, FATE_LABELS[0], FATE_LABELS[1])) : leaving ? 1 - ramp(a, LABELS_OUT[0], LABELS_OUT[1]) : 0));
  seen("fates", lay.la > 0.01 ? 1 : 0);
  if (lay.la > 0.01) {
    for (const [plane, text] of [[lay.left, L("Rest at a point")], [pl, L("Circle a loop")]] as [Plane, string][]) {
      const base = onStage(plane, [0, -plane.half]);
      labels.push({ s: text, spot: { x: base[0], y: under(base[1] - fit(st, TICK, TICK_PX), tall, sp), align: "center" }, alpha: fates, colour: INK, marks: [] });
    }
  }

  // the third axis, which rises from the corner of the tilted plane; its name fades in and out at a bounded rate
  const thirdName = heldOf("third name", step === 8 ? ramp(lay.third, THIRD_NAME[0], THIRD_NAME[1]) : 0, step === 8 ? 1 : 0, t, still, 1 / NAME_FADE, true);
  seen("third name", lay.third > 0.01 ? 1 : 0);
  if (lay.third > 0.01) {
    const corner = onStage(pl, [-pl.half, -pl.half]);
    const top: Point = [corner[0], corner[1] + pl.half * THIRD * lay.third];
    const box: Box = { x0: corner[0] - sp.gap, y0: corner[1], x1: corner[0] + sp.gap, y1: top[1] };
    withAlpha(pen, planeAlpha, () => drawArrow(pen, st, corner, [0, 1], top[1] - corner[1], MUTED));
    const s = L("Third quantity");
    const { spot } = placeOf(pen, st, s, spotsAround(pen, st, s, top, sp.gap, ["above", "right above", "left above"], SIZE), [{ box }], [], SIZE);
    labels.push({ s, spot, alpha: thirdName * planeAlpha, colour: MUTED, marks: [], first: true });
  }
  drawLabels(pen, st, labels);
}
