import { GROUND } from "@/lib/draw";
import { lerp, sBox, sDot, sFrame, sLine } from "@/scenes/kit";
import { H, circleAt, lerpTo } from "@/scenes/chaos/solversKit";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { TURN } from "@/systems/solvers";

/**
 * the custom items of the page on the numerical solution: the loop and the paths of the methods on a plane of the state, the dot that goes round,
 * the weight on its spring and the two small sketches of the first step. each draws in the colour of a role and sets no size of text
 */

type Frame = "x0" | "y0" | "x1" | "y1";
const FRAME: readonly Frame[] = ["x0", "y0", "x1", "y1"];
const WEIGHT = 2;
const DOT_PX = 5;
const PATH_DOT_PX = 3;
const DASH = [5, 4];
const EPS = 1e-9;

const boxOf = (p: Record<Frame, number>): Box => ({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 });
const holds = (b: Box, q: Point): boolean => q[0] >= b.x0 && q[0] <= b.x1 && q[1] >= b.y0 && q[1] <= b.y1;

/** the part of a segment inside a box, or nothing */
function clipSegment(p: Point, q: Point, b: Box): [Point, Point] | null {
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  let [lo, hi] = [0, 1];
  for (const [a, c] of [[-dx, p[0] - b.x0], [dx, b.x1 - p[0]], [-dy, p[1] - b.y0], [dy, b.y1 - p[1]]]) {
    if (a === 0) {
      if (c < 0) return null;
      continue;
    }
    const r = c / a;
    if (a < 0) lo = Math.max(lo, r);
    else hi = Math.min(hi, r);
    if (lo > hi) return null;
  }
  return [[p[0] + dx * lo, p[1] + dy * lo], [p[0] + dx * hi, p[1] + dy * hi]];
}

/** the runs of a line that lie inside a box: a line is cut at the edge of the box, not drawn past it */
export function clipRuns(pts: Point[], b: Box): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const cut = clipSegment(pts[i], pts[i + 1], b);
    if (!cut) {
      if (run.length) runs.push(run);
      run = [];
      continue;
    }
    const tail = run[run.length - 1];
    if (!tail || Math.hypot(tail[0] - cut[0][0], tail[1] - cut[0][1]) > EPS) {
      if (run.length) runs.push(run);
      run = [cut[0]];
    }
    run.push(cut[1]);
  }
  if (run.length) runs.push(run);
  return runs.filter((run) => run.length > 1);
}

/** the first `n` pieces of a path: its points up to the whole ones, and the part of the next piece */
export function firstPieces(pts: Point[], n: number): Point[] {
  const whole = Math.min(pts.length - 1, Math.floor(n));
  const out = pts.slice(0, whole + 1);
  if (whole < pts.length - 1 && n > whole) out.push(lerpTo(pts[whole], pts[whole + 1], n - whole));
  return out;
}

/** where a state stands on the stage, in a box that stands for a plane */
export const placeIn = (p: Record<Frame, number>, spec: AxesSpec, q: Point): Point => mapIn(boxOf(p), spec, q[0], q[1]);

type PathProps = Frame | "x" | "y" | "n";
type Drawn = { runs: Point[][]; dots: Point[] };

/** a path of a method on a plane: the first `n` pieces of it, cut at the edge of the box, with a dot at each end of a piece when asked for */
export function traceOf(spec: AxesSpec, pts: Point[], tone: Tone, weight: number, o: { dots?: boolean; dashed?: boolean } = {}): CustomItem<PathProps> {
  const drawn = (p: Record<PathProps, number>): Drawn => {
    const b = boxOf(p);
    const shown = firstPieces(pts, p.n).map((q) => placeIn(p, spec, q));
    const whole = Math.min(pts.length, Math.floor(p.n) + 1);
    return { runs: clipRuns(shown, b), dots: o.dots ? shown.slice(0, whole).filter((q) => holds(b, q)) : [] };
  };
  return {
    kind: "custom",
    props: [...FRAME, "x", "y", "n"],
    draw: ({ pen, st }: Ctx, p: Record<PathProps, number>) => {
      const { runs, dots } = drawn(p);
      const colour = ROLE_TONES[tone]();
      if (o.dashed) pen.ctx.setLineDash(DASH);
      for (const run of runs) sLine(pen, st, run, colour, weight);
      if (o.dashed) pen.ctx.setLineDash([]);
      for (const q of dots) sDot(pen, st, q[0], q[1], PATH_DOT_PX, colour);
    },
    marks: ({ st }: Ctx, p: Record<PathProps, number>): Mark[] => {
      const { runs, dots } = drawn(p);
      return [...runs.map((run): Mark => ({ pts: run, r: half(st, weight) })), ...dots.map((q): Mark => ({ pts: [q], r: PATH_DOT_PX / st.unit }))];
    },
  };
}

/** the loop of the exact answer: the circle the weight goes round on a plane, cut at the edge of the box */
export function loopOf(spec: AxesSpec, points: Point[], tone: Tone = "ink"): CustomItem<Frame | "x" | "y"> {
  const lines = (p: Record<Frame | "x" | "y", number>): Point[][] => clipRuns(points.map((q) => placeIn(p, spec, q)), boxOf(p));
  return {
    kind: "custom",
    props: [...FRAME, "x", "y"],
    draw: ({ pen, st }: Ctx, p: Record<Frame | "x" | "y", number>) => {
      for (const run of lines(p)) sLine(pen, st, run, ROLE_TONES[tone](), WEIGHT);
    },
    marks: ({ st }: Ctx, p: Record<Frame | "x" | "y", number>): Mark[] => lines(p).map((run): Mark => ({ pts: run, r: half(st, WEIGHT) })),
  };
}

type WalkProps = Frame | "turn" | "x" | "y";

/** the dot that goes round on a plane: its place is the point of a path after `turn` turns, and `x` and `y` are where it stands on the stage, set by a link */
export function walkerOf(spec: AxesSpec, at: (turn: number) => Point, tone: Tone = "ink"): CustomItem<WalkProps> & { stand: (read: (prop: WalkProps) => number) => Point } {
  const stand = (read: (prop: WalkProps) => number): Point => placeIn({ x0: read("x0"), y0: read("y0"), x1: read("x1"), y1: read("y1") }, spec, at(read("turn")));
  return {
    kind: "custom",
    props: [...FRAME, "turn", "x", "y"],
    stand,
    draw: ({ pen, st }: Ctx, p: Record<WalkProps, number>) => {
      const dot = stand((prop) => p[prop]);
      if (holds(boxOf(p), dot)) sDot(pen, st, dot[0], dot[1], DOT_PX, ROLE_TONES[tone]());
    },
    marks: ({ st }: Ctx, p: Record<WalkProps, number>): Mark[] => {
      const dot = stand((prop) => p[prop]);
      return holds(boxOf(p), dot) ? [{ pts: [dot], r: DOT_PX / st.unit }] : [];
    },
  };
}

/** the point of the exact loop after a share of a turn */
export const loopAt = (turn: number): Point => circleAt(TURN * turn);

// the weight on its spring: its size as shares of the box, the coils
const WEIGHT_TALL = 0.62;
const WEIGHT_WIDE = 0.2;
const COIL_REACH = 0.24;
const COILS = 5;
const LEAD = 0.05;
const TRAVEL = 0.8;

type SpringProps = Frame | "pos" | "span";

/** the geometry of the spring: the wall, the coil, the weight, from the box and the position of the weight in units of the state */
function springParts(p: Record<SpringProps, number>): { wall: Point[]; coil: Point[]; weight: Box } {
  const [w, h] = [p.x1 - p.x0, p.y1 - p.y0];
  const size = Math.min(h * WEIGHT_TALL, w * WEIGHT_WIDE);
  const mid = (p.y0 + p.y1) / 2;
  const centre = p.x0 + w / 2 + (p.pos / (p.span || 1)) * ((w / 2 - size / 2) * TRAVEL);
  const left = centre - size / 2;
  const [from, to] = [p.x0 + w * LEAD, left - w * LEAD];
  const coil: Point[] = [[p.x0, mid], [from, mid]];
  for (let i = 1; i < COILS * 2; i += 1) coil.push([lerp(from, to, i / (COILS * 2)), mid + (i % 2 === 1 ? 1 : -1) * h * COIL_REACH]);
  coil.push([to, mid], [left, mid]);
  return { wall: [[p.x0, p.y0], [p.x0, p.y1]], coil, weight: { x0: left, y0: mid - size / 2, x1: left + size, y1: mid + size / 2 } };
}

/** the weight on its spring: a wall at the left of its box, the coil, and the weight, which stands at `pos` of the span of the state over half the box */
export const springItem: CustomItem<SpringProps> = {
  kind: "custom",
  props: [...FRAME, "pos", "span"],
  draw: ({ pen, st }: Ctx, p: Record<SpringProps, number>) => {
    const { wall, coil, weight } = springParts(p);
    sLine(pen, st, wall, ROLE_TONES.muted(), WEIGHT);
    sLine(pen, st, coil, ROLE_TONES.ink(), 1);
    sBox(pen, st, weight.x0, weight.y0, weight.x1, weight.y1, GROUND);
    sFrame(pen, st, weight.x0, weight.y0, weight.x1, weight.y1, ROLE_TONES.ink(), WEIGHT);
  },
  marks: ({ st }: Ctx, p: Record<SpringProps, number>): Mark[] => {
    const { wall, coil, weight } = springParts(p);
    return [{ pts: wall, r: half(st, WEIGHT) }, { pts: coil, r: half(st, 1) }, { box: weight }];
  },
};

// the two sketches of the step why, drawn in a unit square: a ball thrown over an arc and two clouds
const SKETCH_W = 2;
const SKETCH_N = 12;
const ARC_FOOT = 0.15;
const ARC_RISE = 0.6;
const PARABOLA = 4;
const BUMPS: Point[] = [[-1, 0.7], [0, 1], [1, 0.7]];
const CLOUDS: [number, number, number][] = [[0.36, 0.64, 0.13], [0.64, 0.34, 0.11]];
const BALL: Point = [0.5, ARC_FOOT + ARC_RISE];
const ARC: Point[] = Array.from({ length: SKETCH_N + 1 }, (_, i): Point => {
  const u = i / SKETCH_N;
  return [u, ARC_FOOT + ARC_RISE * PARABOLA * u * (1 - u)];
});
const cloudOf = ([cx, cy, r]: [number, number, number]): Point[][] => [
  [[cx + (BUMPS[0][0] - BUMPS[0][1]) * r, cy], [cx + (BUMPS[2][0] + BUMPS[2][1]) * r, cy]],
  ...BUMPS.map(([off, rad]) => Array.from({ length: SKETCH_N + 1 }, (_, i): Point => [cx + off * r + rad * r * Math.cos((Math.PI * i) / SKETCH_N), cy + rad * r * Math.sin((Math.PI * i) / SKETCH_N)])),
];

const sketchOf = (shapes: Point[][], ball?: Point): CustomItem<Frame> => {
  const placed = (p: Record<Frame, number>, q: Point): Point => {
    const side = Math.min(p.x1 - p.x0, p.y1 - p.y0);
    return [(p.x0 + p.x1) / 2 + (q[0] - 0.5) * side, (p.y0 + p.y1) / 2 + (q[1] - 0.5) * side];
  };
  return {
    kind: "custom",
    props: FRAME,
    draw: ({ pen, st }: Ctx, p: Record<Frame, number>) => {
      for (const shape of shapes) sLine(pen, st, shape.map((q) => placed(p, q)), ROLE_TONES.ink(), SKETCH_W);
      if (ball) {
        const at = placed(p, ball);
        sDot(pen, st, at[0], at[1], DOT_PX, ROLE_TONES.one());
      }
    },
    marks: ({ st }: Ctx, p: Record<Frame, number>): Mark[] => [
      ...shapes.map((shape): Mark => ({ pts: shape.map((q) => placed(p, q)), r: half(st, SKETCH_W) })),
      ...(ball ? [{ pts: [placed(p, ball)], r: DOT_PX / st.unit } as Mark] : []),
    ],
  };
};

export const ballSketch = sketchOf([ARC], BALL);
export const cloudSketch = sketchOf(CLOUDS.flatMap(cloudOf));

/** the first piece of a path from the start of the loop, for the close views: a piece is a step of the first picture */
export const PIECE = H;
