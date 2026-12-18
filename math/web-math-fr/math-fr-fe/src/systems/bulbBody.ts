import type { V3 } from "@/systems/bulbRecipe";

/**
 * the solid of the page on the three-dimensional set as the code of the experiment decides it (`gl/bulb.glsl.ts`), worked out on the processor for the pictures that need numbers and not
 * a bitmap of the shader: whether a point is in the solid, the estimate of the distance from a point to it, a plane cut through it, the folds round its axis, a ray marched by that
 * estimate, the way the camera of the shader puts a point on the screen, and the enlargements of the step `zoom`. the loop below is the loop of the shader, line by line
 */

/** the iterations the pictures of the story give the solid, as the frame of the shader in the story does (`gl/bulbFrame.ts`) */
export const BULB_INNER = 9;
/** the reach of the camera of the shader at the zoom 1, and the width of its view */
const REACH = 2.45;
const VIEW = 1.55;
/** the solid sits inside this radius at every power the page shows */
export const BULB_RADIUS = 1.35;

export type Bulb = {
  /** whether the point runs away: a point that does not is in the solid */
  out: boolean;
  /** the estimate of the distance from the point to the solid, as the shader takes its step by it; 0 inside */
  d: number;
};

/** the loop of the shader for the point `p` at the power `n` */
export function bulbAt(p: V3, n: number, inner: number = BULB_INNER): Bulb {
  let z: V3 = [p[0], p[1], p[2]];
  let dr = 1;
  let r = 0;
  let out = false;
  for (let i = 0; i < inner; i += 1) {
    r = Math.hypot(z[0], z[1], z[2]);
    if (r > 2) {
      out = true;
      break;
    }
    let theta = r === 0 ? 0 : Math.acos(Math.max(-1, Math.min(1, z[2] / r)));
    let phi = Math.atan2(z[1], z[0]);
    dr = r ** (n - 1) * n * dr + 1;
    const zr = r ** n;
    theta *= n;
    phi *= n;
    z = [zr * Math.sin(theta) * Math.cos(phi) + p[0], zr * Math.sin(theta) * Math.sin(phi) + p[1], zr * Math.cos(theta) + p[2]];
  }
  return { out, d: out ? (0.5 * Math.log(Math.max(r, 1e-6)) * r) / Math.max(dr, 1e-6) : 0 };
}

export const inBody = (p: V3, n: number): boolean => !bulbAt(p, n).out;

/** a plane through the centre as a way from two numbers (across, up) to a point of space */
export type PlaneOf = (across: number, up: number) => V3;
/** the horizontal plane through the centre, and the vertical one that holds the first axis and the vertical axis */
export const HORIZONTAL: PlaneOf = (u, v) => [u, v, 0];
export const VERTICAL: PlaneOf = (u, v) => [u, 0, v];

/** the cells of a square window of this half width over a plane that hold the solid, row 0 at the top; a cell is held where its centre is */
export function cutOf(n: number, plane: PlaneOf, cols: number, half = BULB_RADIUS): Uint8Array {
  const cells = new Uint8Array(cols * cols);
  for (let row = 0; row < cols; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const [u, v] = [-half + ((col + 0.5) / cols) * 2 * half, half - ((row + 0.5) / cols) * 2 * half];
      if (inBody(plane(u, v), n)) cells[row * cols + col] = 1;
    }
  }
  return cells;
}

const RADIAL_STEP = 0.02;

/** how far the solid reaches from the centre along the direction `angle` (radians from the first axis) in a plane: the last held point of the ray */
export function reachAt(n: number, plane: PlaneOf, angle: number): number {
  let far = 0;
  for (let r = RADIAL_STEP; r <= BULB_RADIUS + 0.1; r += RADIAL_STEP) if (inBody(plane(r * Math.cos(angle), r * Math.sin(angle)), n)) far = r;
  return far;
}

const AROUND = 360;

/**
 * the folds of the solid round its vertical axis: the directions in the horizontal plane where the solid reaches farthest from the axis, one for each fold, found as the
 * peaks of the reach round the axis. the reach is taken in 360 directions, averaged a little, and a peak is a direction that reaches at least as far as every direction
 * within a quarter of a fold of it
 */
export function foldsAt(n: number): { angle: number; reach: number }[] {
  const raw = Array.from({ length: AROUND }, (_, i) => reachAt(n, HORIZONTAL, (2 * Math.PI * i) / AROUND));
  // the buds on the folds make the reach ragged: it is averaged over a fortieth of a fold on each side before its peaks are looked for
  const soft = Math.max(1, Math.round(AROUND / (40 * (n - 1))));
  const reach = raw.map((_, i) => {
    let sum = 0;
    for (let k = -soft; k <= soft; k += 1) sum += raw[(i + k + AROUND) % AROUND];
    return sum / (2 * soft + 1);
  });
  const span = Math.max(2, Math.round(AROUND / (4 * (n - 1))));
  const found: number[] = [];
  for (let i = 0; i < AROUND; i += 1) {
    let top = true;
    let strict = false;
    for (let k = -span; k <= span; k += 1) {
      const other = reach[(i + k + AROUND) % AROUND];
      if (other > reach[i]) top = false;
      if (other < reach[i]) strict = true;
    }
    if (top && strict) found.push(i);
  }
  // the peaks of one fold that stand close together (a fold with a dip along its middle has two, a flat top many) are one fold, at the middle of them
  const gap = AROUND / (2 * (n - 1));
  const groups: number[][] = [];
  for (const i of found) {
    const last = groups[groups.length - 1];
    if (last && i - last[last.length - 1] < gap) last.push(i);
    else groups.push([i]);
  }
  // the first and the last group are one where the turn closes between them
  if (groups.length > 1 && groups[0][0] + AROUND - groups[groups.length - 1][groups[groups.length - 1].length - 1] < gap) {
    const first = groups.shift() as number[];
    groups[groups.length - 1].push(...first.map((i) => i + AROUND));
  }
  return groups.map((g) => {
    const middle = (g.reduce((a, b) => a + b, 0) / g.length) % AROUND;
    return { angle: (2 * Math.PI * middle) / AROUND, reach: Math.max(...g.map((i) => reach[i % AROUND])) };
  });
}

// --- a ray marched by the estimate of the distance ---

export type March = {
  /** the points of the ray where a step starts, the first at `from`, and the last where the ray meets the solid (or where the steps ran out) */
  points: V3[];
  /** the radius of the circle about each point but the last: the estimate there, which is the length of the step */
  radii: number[];
  /** whether the ray met the solid */
  hit: boolean;
};

/** the point where a ray is taken to meet the solid: the estimate there is under this */
export const MEET = 0.012;
export const MARCH_MOST = 24;

/** the march along the unit vector `dir` from `from` by the estimate of the distance, to the solid or `most` steps */
export function marchOf(from: V3, dir: V3, n: number, most: number = MARCH_MOST): March {
  const points: V3[] = [from];
  const radii: number[] = [];
  let [t, hit] = [0, false];
  for (let k = 0; k < most; k += 1) {
    const p = points[points.length - 1];
    const here = bulbAt(p, n);
    if (!here.out || here.d < MEET) {
      hit = true;
      break;
    }
    radii.push(here.d);
    t += here.d;
    points.push([from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t]);
    if (t > 12) break;
  }
  if (!hit) {
    const last = points[points.length - 1];
    hit = !bulbAt(last, n).out || bulbAt(last, n).d < MEET;
  }
  return { points, radii, hit };
}

/** the unit vector from a point to another */
export function toward(a: V3, b: V3): V3 {
  const [x, y, z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const long = Math.hypot(x, y, z) || 1;
  return [x / long, y / long, z / long];
}

/** the way the surface faces at a point near it: the unit vector along the change of the estimate of the distance, taken across a short step as the shader does */
export function facing(p: V3, n: number, eps = 0.01): V3 {
  const at = (dx: number, dy: number, dz: number): number => bulbAt([p[0] + dx, p[1] + dy, p[2] + dz], n).d;
  const g: V3 = [at(eps, 0, 0) - at(-eps, 0, 0), at(0, eps, 0) - at(0, -eps, 0), at(0, 0, eps) - at(0, 0, -eps)];
  const long = Math.hypot(...g) || 1;
  return [g[0] / long, g[1] / long, g[2] / long];
}

// --- the camera of the shader ---

export type Camera = { spin: number; elevation: number; zoom: number };

/** where the camera of the shader puts a point of space on the screen: the two numbers it calls `uv`, from -1 to 1 across the picture (the second up) */
export function screenOf(p: V3, { spin, elevation, zoom }: Camera): [number, number] {
  const [ca, sa, ce, se] = [Math.cos(spin), Math.sin(spin), Math.cos(elevation), Math.sin(elevation)];
  const reach = REACH / zoom;
  const eye: V3 = [reach * ce * ca, reach * ce * sa, reach * se];
  const long = Math.hypot(...eye);
  const fwd: V3 = [-eye[0] / long, -eye[1] / long, -eye[2] / long];
  const side: V3 = [sa, -ca, 0];
  const up: V3 = [fwd[1] * side[2] - fwd[2] * side[1], fwd[2] * side[0] - fwd[0] * side[2], fwd[0] * side[1] - fwd[1] * side[0]];
  const v: V3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
  const depth = v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2];
  return [(VIEW * (v[0] * side[0] + v[1] * side[1] + v[2] * side[2])) / depth, (VIEW * (v[0] * up[0] + v[1] * up[1] + v[2] * up[2])) / depth];
}

// --- the enlargements of the step zoom ---

/** how many times the picture may be enlarged, each time by half again as close */
export const ZOOM_MOST = 5;

/** how far from the centre the solid is along the axis of the camera, from the side the camera looks from: the first held point of the line of sight */
export function nearSurface(n: number, { spin, elevation }: Pick<Camera, "spin" | "elevation">): number {
  const dir: V3 = [Math.cos(elevation) * Math.cos(spin), Math.cos(elevation) * Math.sin(spin), Math.sin(elevation)];
  for (let r = 2; r > 0; r -= 0.002) if (inBody([dir[0] * r, dir[1] * r, dir[2] * r], n)) return r;
  return 0;
}

/**
 * the zoom of the camera of the shader that brings the eye `k` halvings nearer to the surface it looks at: the eye stands the distance of the surface at the zoom 1 divided by
 * 2 to the power k from it, so what the picture holds is the part of the first picture that lies within the frame 2 to the power -k as wide
 */
export function zoomFor(n: number, camera: Pick<Camera, "spin" | "elevation">, k: number): number {
  const near = nearSurface(n, camera);
  return REACH / (near + (REACH - near) / 2 ** k);
}

/** the half width of the frame of the enlargement `k` in the share of the half width of the first picture */
export const frameShare = (k: number): number => 2 ** -k;
