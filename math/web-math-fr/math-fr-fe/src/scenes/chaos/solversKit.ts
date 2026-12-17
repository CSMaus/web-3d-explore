import type { Point } from "@/scenes/stage/geometry";
import type { AxesSpec } from "@/scenes/stage/parts";
import type { Box } from "@/scenes/stage/sheet";
import { oscillator } from "@/systems/flow";
import { COARSE, TURN, errorAfter, rowOf } from "@/systems/solvers";

/**
 * what the steps of the page on the numerical solution share: the paths of the three methods on the weight on a spring, the planes they are drawn
 * on, and the small functions that place a plane inside a box. the sizes of text, the colours and the places of labels are the shared builder's
 */

/** the length of a step of the first picture: a turn in 16 steps */
export const H = TURN / COARSE;
const CIRCLE_N = 36;

const rule = oscillator(0, 1);
/** the direction the rule gives at a state: the derivative of the state */
export const slope = (p: Point): Point => {
  const [a, b] = rule(p, 0);
  return [a, b];
};
export const along = (p: Point, dir: Point, k: number): Point => [p[0] + dir[0] * k, p[1] + dir[1] * k];
export const lerpTo = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** the exact state of the weight after an angle of the turn: it starts at rest at the right and goes round the loop */
export const circleAt = (angle: number): Point => [Math.cos(angle), -Math.sin(angle)];
export const CIRCLE: Point[] = Array.from({ length: CIRCLE_N + 1 }, (_, i) => circleAt((TURN * i) / CIRCLE_N));
export const START: Point = [1, 0];

/** the paths of the three methods over one turn of 16 steps, and the path of Euler over two turns */
export const SPIRAL = rowOf("euler", COARSE).trail as Point[];
export const MIDWAY = rowOf("midpoint", COARSE).trail as Point[];
export const FOURWAY = rowOf("rk4", COARSE).trail as Point[];
/** the swings of the step energy: three turns of Euler's path, 32 steps a turn, so the growth of each swing over the last stays in the picture */
export const SWING_TURNS = 3;
export const SWING_PER_TURN = 2 * COARSE;
export const SWING = errorAfter("euler", SWING_PER_TURN * SWING_TURNS, SWING_TURNS).trail as Point[];
/** the state after a share of the turns, on a path of equal steps */
export const onTrail = (pts: Point[], k: number): Point => {
  const i = Math.min(pts.length - 2, Math.max(0, Math.floor(k)));
  return lerpTo(pts[i], pts[i + 1], Math.min(1, Math.max(0, k - i)));
};
export const radiusOf = (p: Point): number => Math.hypot(p[0], p[1]);

/** a plane of the state with a name, so the items made for it are told apart by it */
export type Plane = { key: string; spec: AxesSpec };
const plane = (key: string, reach: number, ticks: number[]): Plane => ({ key, spec: { xMin: -reach, xMax: reach, yMin: -reach, yMax: reach, xTicks: ticks, yTicks: ticks } });
/** the planes of the state: close to the loop, the whole path of Euler in one turn, and its path in two turns */
// the marked values stand off the loop, which has radius 1, so no number of an axis lies on it or on a line of the picture
export const NEAR = plane("near", 2.3, [-2, 2]);
/** the plane of the step euler: close round the loop with no numbers on its axes, so the one step drawn is large */
export const ZOOM = plane("zoom", 1.7, []);
// the marked values stand well inside the plane, so the title of the vertical axis, which stands over its top, never meets the number at its end
export const FAR = plane("far", 3.6, [-2, 2]);
export const WIDE = plane("wide", Math.ceil(radiusOf(SWING[SWING.length - 1])) + 1, [-5, 5]);

/** a plane that shows a part of the state: the square of this half side round a centre, with no axes */
export const windowOf = (key: string, centre: Point, reach: number): Plane => ({
  key,
  spec: { xMin: centre[0] - reach, xMax: centre[0] + reach, yMin: centre[1] - reach, yMax: centre[1] + reach, xTicks: [], yTicks: [] },
});

/** the least square of a box, in the middle of it: a plane keeps the same scale along and across, so a circle is a circle */
export function squareIn(box: Box): Box {
  const side = Math.min(box.x1 - box.x0, box.y1 - box.y0);
  const [cx, cy] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  return { x0: cx - side / 2, y0: cy - side / 2, x1: cx + side / 2, y1: cy + side / 2 };
}

/** the box a part of a box takes: the shares of its width and height from the left and from the bottom */
export const partOfBox = (box: Box, x0: number, y0: number, x1: number, y1: number): Box => {
  const [w, h] = [box.x1 - box.x0, box.y1 - box.y0];
  return { x0: box.x0 + x0 * w, y0: box.y0 + y0 * h, x1: box.x0 + x1 * w, y1: box.y0 + y1 * h };
};
