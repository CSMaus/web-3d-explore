import { useLook } from "@/lib/store";

/**
 * the shading by the number of steps to escape, worked out on the processor: the same colouring as the shader of the experiments (`src/gl/escape.glsl.ts`, drawn by
 * the component `Escape`) written once more for a picture that is a bitmap and not a canvas of its own, so a scene of a story can lay it under its items.
 * the chapters on Julia sets and on the Mandelbrot set read it: the plane of starts for a given c, the plane of the values of c with zero as the start, the number
 * of steps to escape, the orbit of a point, the cycle an orbit comes to, and the palette of the site, the one the experiments take. the experiment itself is not changed
 */

export type C = [number, number];

/** the distance from the centre past which a point has escaped, and the most steps tried: the defaults of the experiments */
export const ESCAPE_RADIUS = 2;
export const ESCAPE_MOST = 180;
/** the shade is the share of the most steps raised to this power, as the shader does */
const SHADE_POWER = 0.45;
/** an orbit that goes farther than this from the centre is cut where it is: it has escaped for good */
export const ORBIT_BAIL = 4;

/** the step at which z, started at (`zx`, `zy`), goes farther than the radius from the centre under z squared plus c, counted from 1; -1 when it has not within `most` steps */
export function escapeStep(zx: number, zy: number, cx: number, cy: number, most: number = ESCAPE_MOST, radius: number = ESCAPE_RADIUS): number {
  const r2 = radius * radius;
  let [x, y] = [zx, zy];
  for (let i = 0; i < most; i += 1) {
    const next = x * x - y * y + cx;
    y = 2 * x * y + cy;
    x = next;
    if (x * x + y * y > r2) return i + 1;
  }
  return -1;
}

/**
 * the shade of a point from 0 to 1 by how soon it escapes (smoothed between the steps), and -1 for a point that does not escape within `most` steps, which is
 * drawn in the solid tone
 */
export function shadeAt(zx: number, zy: number, cx: number, cy: number, most: number = ESCAPE_MOST, radius: number = ESCAPE_RADIUS): number {
  const r2 = radius * radius;
  let [x, y] = [zx, zy];
  for (let i = 0; i < most; i += 1) {
    const next = x * x - y * y + cx;
    y = 2 * x * y + cy;
    x = next;
    const mag = x * x + y * y;
    if (mag > r2) {
      const smoothed = i + 1 + 1 - Math.log2(Math.max(Math.log(Math.sqrt(mag)) / Math.log(radius), 1e-6));
      return Math.pow(Math.max(0, Math.min(1, smoothed / most)), SHADE_POWER);
    }
  }
  return -1;
}

/** the part of the plane a picture shows: the centre and the width of a window; its height follows the shape of the picture */
export type View = { x: number; y: number; w: number };

/** a grid of shades, row 0 at the top as an image is: -1 where the point stays */
export type Field = { cols: number; rows: number; view: View; shade: Float32Array };

/** the shades of the plane of starts for the number c: every start z shaded by how soon it escapes under z squared plus c */
export function startsField(c: C, view: View, cols: number, rows: number, most: number = ESCAPE_MOST): Field {
  return gridOf(view, cols, rows, (x, y) => shadeAt(x, y, c[0], c[1], most));
}

/** the shades of the plane of the values of c with zero as the start: every c shaded by how soon the orbit of zero escapes */
export function valuesField(view: View, cols: number, rows: number, most: number = ESCAPE_MOST): Field {
  return gridOf(view, cols, rows, (x, y) => shadeAt(0, 0, x, y, most));
}

function gridOf(view: View, cols: number, rows: number, shade: (x: number, y: number) => number): Field {
  const high = (view.w * rows) / cols;
  const cells = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j += 1) {
    const y = view.y + (0.5 - (j + 0.5) / rows) * high;
    for (let i = 0; i < cols; i += 1) cells[j * cols + i] = shade(view.x + ((i + 0.5) / cols - 0.5) * view.w, y);
  }
  return { cols, rows, view, shade: cells };
}

/** the cells that stay and have a cell that escapes beside them: the edge of the solid part, a line one cell thick */
export function edgeCells(field: Field): Uint8Array {
  const { cols, rows, shade } = field;
  const edge = new Uint8Array(cols * rows);
  const escapes = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < cols && j < rows && shade[j * cols + i] >= 0;
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      if (shade[j * cols + i] >= 0) continue;
      if (escapes(i - 1, j) || escapes(i + 1, j) || escapes(i, j - 1) || escapes(i, j + 1)) edge[j * cols + i] = 1;
    }
  }
  return edge;
}

/** how many cells of a field stay (the solid part) */
export const stayCount = (field: Field): number => field.shade.reduce((n, s) => (s < 0 ? n + 1 : n), 0);

// --- orbits ---

/** the orbit of a start under z squared plus c: the start and the `count` points after it, cut after the first that goes past `ORBIT_BAIL` */
export function orbitOf(start: C, c: C, count: number, bail: number = ORBIT_BAIL): C[] {
  const path: C[] = [[start[0], start[1]]];
  let [x, y] = start;
  for (let i = 0; i < count; i += 1) {
    const next = x * x - y * y + c[0];
    y = 2 * x * y + c[1];
    x = next;
    path.push([x, y]);
    if (Math.hypot(x, y) > bail) break;
  }
  return path;
}

/** the step at which the orbit of zero goes past the radius, from 1, or null when it stays within `most` steps: the test of the chapter, which says whether the figure is whole */
export function zeroEscapes(c: C, most: number = ESCAPE_MOST, radius: number = ESCAPE_RADIUS): number | null {
  const step = escapeStep(0, 0, c[0], c[1], most, radius);
  return step < 0 ? null : step;
}

/** the points an orbit that stays comes to and goes round in turn: its cycle, found after `settle` steps, or null when the orbit has no cycle of at most `longest` points */
export function cycleOf(start: C, c: C, settle = 1500, longest = 12, tolerance = 1e-7): C[] | null {
  let [x, y] = start;
  for (let i = 0; i < settle; i += 1) {
    const next = x * x - y * y + c[0];
    y = 2 * x * y + c[1];
    x = next;
    if (Math.hypot(x, y) > ESCAPE_RADIUS) return null;
  }
  const first: C = [x, y];
  const cycle: C[] = [first];
  for (let k = 1; k <= longest; k += 1) {
    const next = x * x - y * y + c[0];
    y = 2 * x * y + c[1];
    x = next;
    if (Math.hypot(x - first[0], y - first[1]) < tolerance) return cycle;
    cycle.push([x, y]);
  }
  return null;
}

/** the fixed point of z squared plus c that the lobes of the figure meet at (the one nearer the centre) */
export function meetingPoint(c: C): C {
  // z squared - z + c = 0, so z = (1 - sqrt(1 - 4c)) / 2, the root with the principal square root
  const [re, im] = [1 - 4 * c[0], -4 * c[1]];
  const r = Math.hypot(re, im);
  const root: C = [Math.sqrt((r + re) / 2), (im < 0 ? -1 : 1) * Math.sqrt((r - re) / 2)];
  return [(1 - root[0]) / 2, -root[1] / 2];
}

/** the points that z squared plus c takes to `w`, to the depth given: two for each step back (the two square roots of w minus c), the deepest generation last */
export function preimagesOf(w: C, c: C, depth: number): C[][] {
  const levels: C[][] = [];
  let now: C[] = [w];
  for (let k = 0; k < depth; k += 1) {
    now = now.flatMap(([x, y]): C[] => {
      const [re, im] = [x - c[0], y - c[1]];
      const r = Math.hypot(re, im);
      const root: C = [Math.sqrt((r + re) / 2), (im < 0 ? -1 : 1) * Math.sqrt((r - re) / 2)];
      return [root, [-root[0], -root[1]]];
    });
    levels.push(now);
  }
  return levels;
}

/**
 * a point of the edge of the figure along the ray from the centre at this angle (in radians): the last point on the ray that stays and the first that escapes after
 * it, closer to each other than `tolerance`; null when the ray never leaves a figure that fills it or never meets one
 */
export function edgeAlong(c: C, angle: number, most: number = ESCAPE_MOST, reach = 1.9, tolerance = 1e-4, step = 0.01): { stays: C; escapes: C } | null {
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const stays = (r: number): boolean => escapeStep(r * ux, r * uy, c[0], c[1], most) < 0;
  if (!stays(0)) return null;
  let [lo, hi] = [0, -1];
  for (let r = step; r <= reach; r += step) {
    if (!stays(r)) {
      hi = r;
      break;
    }
    lo = r;
  }
  if (hi < 0) return null;
  while (hi - lo > tolerance) {
    const mid = (lo + hi) / 2;
    if (stays(mid)) lo = mid;
    else hi = mid;
  }
  return { stays: [lo * ux, lo * uy], escapes: [hi * ux, hi * uy] };
}

// --- the palette of the site ---

/** the colours the experiments use: the five stops of the ramp, and the solid tone of the part that stays; `id` names the palette, so a picture knows when it must be painted again */
export type Look = { id: string; ramp: string[]; body: string };

/** the palette of the site now, as the experiments take it */
export function siteLook(): Look {
  const palette = useLook.getState().palette;
  return { id: palette.id, ramp: palette.ramp, body: palette.roles[1] ?? palette.ink };
}

export type Rgb = [number, number, number];

/** a colour in the form css gives it (`#rrggbb`, `#rgb`, `rgb(...)`) as three bytes; white where it cannot be read */
export function bytesOf(css: string): Rgb {
  const text = css.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const full = hex[1].length === 3 ? [...hex[1]].map((d) => d + d).join("") : hex[1];
    return [0, 2, 4].map((k) => parseInt(full.slice(k, k + 2), 16)) as Rgb;
  }
  const rgb = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(text);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return [255, 255, 255];
}

/**
 * the colour the shader of the experiments shows for a hex colour: three.js reads it as sRGB and keeps it linear, and a shader that writes its colour as it is
 * puts the linear value on the screen. the same bytes are written here, so a picture in a story is the picture of the experiment
 */
const linearByte = (byte: number): number => {
  const s = byte / 255;
  return 255 * (s < 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));
};
export const shownBytes = (css: string): Rgb => bytesOf(css).map(linearByte) as Rgb;

/** the colour of the ramp at the shade `t` from 0 to 1: the five stops joined by straight steps, as the shader does */
export function rampAt(stops: readonly Rgb[], t: number): Rgb {
  const x = Math.max(0, Math.min(1, t)) * 4;
  const i = Math.min(3, Math.floor(x));
  const f = x - Math.floor(x);
  const [a, b] = [stops[i], stops[i + 1]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/**
 * paints a field into the bytes of a bitmap (RGBA, row 0 at the top): the points that stay in the solid tone, the others on the ramp of the palette. with `edge` the
 * cells of the edge of the solid part are painted in that colour (a css colour), so the boundary is a line of its own and not only a change of tone
 */
export function paintField(field: Field, look: Look, cells: Uint8ClampedArray, o: { shift?: number; edge?: string } = {}): void {
  const stops = look.ramp.slice(0, 5).map(shownBytes);
  while (stops.length < 5) stops.push(stops[stops.length - 1] ?? [0, 0, 0]);
  const body = shownBytes(look.body);
  const line = o.edge ? bytesOf(o.edge) : null;
  const edge = line ? edgeCells(field) : null;
  const shift = o.shift ?? 0;
  for (let k = 0; k < field.shade.length; k += 1) {
    const s = field.shade[k];
    const [r, g, b] = edge?.[k] && line ? line : s < 0 ? body : rampAt(stops, shift === 0 ? s : (s + shift) % 1);
    cells[k * 4] = Math.round(r);
    cells[k * 4 + 1] = Math.round(g);
    cells[k * 4 + 2] = Math.round(b);
    cells[k * 4 + 3] = 255;
  }
}
