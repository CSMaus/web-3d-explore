import { mul } from "@/systems/quaternion";
import type { Q } from "@/systems/quaternion";

/**
 * the solid the step "square plus c" makes over the quaternions, cut down to three dimensions: the points c = (re, i, j, 0) whose orbit from zero under q -> q q + c does
 * not run off. every action over the quadruples of numbers is the multiplication of `src/systems/quaternion.ts`. the picture is made once, by marching rays to the solid with
 * the estimate of the distance to it; the solid is smooth, since all that survives of the quaternions on this cut is the flat set turned round its real axis
 */

const ITERATIONS = 14;
const ESCAPE = 4;
const MARCH_STEPS = 70;
const HIT = 0.004;
const NORMAL_STEP = 0.012;
/** where the camera looks, on the real axis, and how far it stands from there, in the units of the quaternions */
const CENTRE: [number, number, number] = [-0.75, 0, 0];
const EYE_DISTANCE = 4.4;
/** the width of the view at the centre */
const VIEW_WIDTH = 3.3;

const plus = (a: Q, b: Q): Q => [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3]];
const norm = (q: Q): number => Math.hypot(q[0], q[1], q[2], q[3]);

/** an estimate of the distance from c to the solid: 0 for a point that stays, else half the size of z times its logarithm over the size of its derivative */
export function distanceTo(c: Q): number {
  let z: Q = [0, 0, 0, 0];
  let dz: Q = [0, 0, 0, 0];
  for (let i = 0; i < ITERATIONS; i += 1) {
    const step = mul(z, dz);
    dz = plus([2 * step[0], 2 * step[1], 2 * step[2], 2 * step[3]], [1, 0, 0, 0]);
    z = plus(mul(z, z), c);
    const size = norm(z);
    if (size > ESCAPE) return (0.5 * size * Math.log(size)) / Math.max(norm(dz), 1e-9);
  }
  return 0;
}

export type Slice = { cols: number; rows: number; /** 1 where a ray meets the solid */ hit: Uint8Array; /** the light on the surface, from 0 to 1 */ shade: Float32Array };

const cut = (x: number, y: number, z: number): Q => [x, y, z, 0];
const unit3 = (v: [number, number, number]): [number, number, number] => {
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
const dot3 = (a: [number, number, number], b: [number, number, number]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** the solid seen from the direction `yaw` round the vertical and `pitch` up, in degrees, as a grid of rays */
export function sliceOf(cols: number, rows: number, yaw = 38, pitch = 24): Slice {
  const [a, e] = [(yaw * Math.PI) / 180, (pitch * Math.PI) / 180];
  const toEye = unit3([Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)]);
  const eye: [number, number, number] = [CENTRE[0] + toEye[0] * EYE_DISTANCE, CENTRE[1] + toEye[1] * EYE_DISTANCE, CENTRE[2] + toEye[2] * EYE_DISTANCE];
  const forward: [number, number, number] = [-toEye[0], -toEye[1], -toEye[2]];
  const side = unit3([-Math.sin(a), Math.cos(a), 0]);
  const up: [number, number, number] = [side[1] * forward[2] - side[2] * forward[1], side[2] * forward[0] - side[0] * forward[2], side[0] * forward[1] - side[1] * forward[0]];
  const light = unit3([toEye[0] + 0.5 * side[0] + 0.6 * up[0], toEye[1] + 0.5 * side[1] + 0.6 * up[1], toEye[2] + 0.5 * side[2] + 0.6 * up[2]]);
  const reach = VIEW_WIDTH / EYE_DISTANCE / 2;
  const hit = new Uint8Array(cols * rows);
  const shade = new Float32Array(cols * rows);
  const at = (p: [number, number, number]): number => distanceTo(cut(p[0], p[1], p[2]));
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const [u, v] = [((col + 0.5) / cols - 0.5) * 2 * reach, (0.5 - (row + 0.5) / rows) * 2 * reach * (rows / cols)];
      const ray = unit3([forward[0] + side[0] * u + up[0] * v, forward[1] + side[1] * u + up[1] * v, forward[2] + side[2] * u + up[2] * v]);
      let t = EYE_DISTANCE - 2.4;
      for (let s = 0; s < MARCH_STEPS && t < EYE_DISTANCE + 2.4; s += 1) {
        const p: [number, number, number] = [eye[0] + ray[0] * t, eye[1] + ray[1] * t, eye[2] + ray[2] * t];
        const d = at(p);
        if (d < HIT) {
          const n = unit3([
            at([p[0] + NORMAL_STEP, p[1], p[2]]) - at([p[0] - NORMAL_STEP, p[1], p[2]]),
            at([p[0], p[1] + NORMAL_STEP, p[2]]) - at([p[0], p[1] - NORMAL_STEP, p[2]]),
            at([p[0], p[1], p[2] + NORMAL_STEP]) - at([p[0], p[1], p[2] - NORMAL_STEP]),
          ]);
          hit[row * cols + col] = 1;
          shade[row * cols + col] = Math.min(1, 0.3 + 0.7 * Math.max(0, dot3(n, light)));
          break;
        }
        t += Math.max(d * 0.9, 0.004);
      }
    }
  }
  return { cols, rows, hit, shade };
}
