import { CHAOS, DT, ROW_N, rowPaths, seriesOf, stateAt, threeOf, threePath } from "@/systems/rosslerRun";
import type { Path } from "@/systems/flow";

/**
 * the drawing in three dimensions of the rossler story: the paths it shows, in the drawing's own axes, and where a point of them stands on the stage
 * when the drawing fills a part of it. the camera is fixed; it is fitted to a box round the paths that are shown, so a small loop fills its zone as a
 * large path does. the page draws the paths itself, as lines on the canvas of the story
 */
type P3 = [number, number, number];

/** a part of the stage in stage units: the drawing takes one */
export type Zone = { x0: number; y0: number; x1: number; y1: number };
export const AIM = { azimuth: 0.9, elevation: 0.5 };
// the camera looks at the sphere round the box whole; the picture is then fitted to the zone by `placed`
export const ZOOM = 1;
export const FOV = 42;
// the room left round a path in its box, as a share of the box
const MARGIN = 0.07;
// the setting c of the loops is held to this step so that few paths are made while it moves
const C_STEP = 10;

/** the box round a path, in the drawing's own axes: the camera is fitted to it and the axes run along its edges */
export type Box3 = { lo: P3; hi: P3; centre: P3; ball: number; axes: Path[] };

const axisOf = (lo: P3, hi: P3, k: number): Path => {
  const xs = new Float64Array([...lo, ...lo]);
  xs[3 + k] = hi[k];
  return { xs, dim: 3, count: 2, dt: DT };
};

/** the box of paths in the drawing's own axes, with a margin */
function boxAround(paths: Path[]): Box3 {
  const lo: P3 = [Infinity, Infinity, Infinity];
  const hi: P3 = [-Infinity, -Infinity, -Infinity];
  for (const p of paths) {
    for (let i = 0; i < p.count; i += 1) {
      for (const d of [0, 1, 2]) {
        lo[d] = Math.min(lo[d], p.xs[i * 3 + d]);
        hi[d] = Math.max(hi[d], p.xs[i * 3 + d]);
      }
    }
  }
  for (const d of [0, 1, 2]) {
    const room = (hi[d] - lo[d]) * MARGIN;
    lo[d] -= room;
    hi[d] += room;
  }
  const centre: P3 = [0, 1, 2].map((d) => (lo[d] + hi[d]) / 2) as P3;
  return {
    lo,
    hi,
    centre,
    ball: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2,
    axes: [0, 1, 2].map((k) => axisOf(lo, hi, k)),
  };
}

const loopPaths = new Map<number, Path>();
/** the path at a setting c in the drawing's own axes, made once for each setting held to a tenth */
const loopsOf = (c: number): Path => {
  const key = Math.round(c * C_STEP);
  const known = loopPaths.get(key);
  if (known) return known;
  const made = threePath(seriesOf(key / C_STEP));
  loopPaths.set(key, made);
  return made;
};
let rowDrawn: Path[] | null = null;
/** the paths of the row in the drawing's own axes */
export const rowThree = (): Path[] => (rowDrawn ??= rowPaths().map(threePath));
const boxes = new Map<number, Box3>();
/** the box of the path at a setting c; at the chaotic setting it holds the row of neighbours as well, so the camera never moves when the row is shown */
export function boxOf(c: number): Box3 {
  const key = Math.round(c * C_STEP);
  const known = boxes.get(key);
  if (known) return known;
  const made = boxAround(key === Math.round(CHAOS * C_STEP) ? [loopsOf(c), ...rowThree()] : [loopsOf(c)]);
  boxes.set(key, made);
  return made;
}

/** the drawing's paths of the chaotic setting and of the row, made when the step that needs them is prepared */
export function prepareView(): void {
  loopsOf(CHAOS);
  boxOf(CHAOS);
  rowPaths();
}

/** where a point of the space shows in a picture of a size, from its left and top: the camera of the drawing, fitted to the sphere round the box */
export function project(p: P3, vw: number, vh: number, box: Box3): [number, number] {
  const aspect = vw / vh;
  const tall = ((FOV / 2) * Math.PI) / 180;
  const narrow = Math.min(tall, Math.atan(Math.tan(tall) * aspect));
  const away = box.ball / Math.sin(narrow) / ZOOM;
  const spin = AIM.azimuth;
  const lift = AIM.elevation;
  const eye: P3 = [Math.cos(spin) * Math.cos(lift) * away, Math.sin(lift) * away, Math.sin(spin) * Math.cos(lift) * away];
  const back: P3 = [eye[0] / away, eye[1] / away, eye[2] / away];
  const up: P3 = [-Math.cos(spin) * Math.sin(lift), Math.cos(lift), -Math.sin(spin) * Math.sin(lift)];
  const right: P3 = [up[1] * back[2] - up[2] * back[1], up[2] * back[0] - up[0] * back[2], up[0] * back[1] - up[1] * back[0]];
  const rl = Math.hypot(...right) || 1;
  const rx: P3 = [right[0] / rl, right[1] / rl, right[2] / rl];
  const ry: P3 = [back[1] * rx[2] - back[2] * rx[1], back[2] * rx[0] - back[0] * rx[2], back[0] * rx[1] - back[1] * rx[0]];
  const d: P3 = [p[0] - box.centre[0] - eye[0], p[1] - box.centre[1] - eye[1], p[2] - box.centre[2] - eye[2]];
  const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const depth = -dot(d, back);
  const nx = dot(d, rx) / depth / (Math.tan(tall) * aspect);
  const ny = dot(d, ry) / depth / Math.tan(tall);
  return [((nx + 1) / 2) * vw, ((1 - ny) / 2) * vh];
}

// the share of its zone's width and height the box round the path takes in the picture, so no part of the path stands on the edge of its zone
const FILL = 0.96;

type Fit = { k: number; cx: number; cy: number };
const fits = new WeakMap<Box3, Map<string, Fit>>();

/** how the picture of a box is scaled and moved so that the box, as the camera sees it, fills the zone and the path inside it never leaves the zone */
function fitOf(box: Box3, vw: number, vh: number): Fit {
  const key = `${vw.toFixed(3)} ${vh.toFixed(3)}`;
  const held = fits.get(box) ?? new Map<string, Fit>();
  fits.set(box, held);
  const known = held.get(key);
  if (known) return known;
  const corners = [box.lo[0], box.hi[0]].flatMap((x) => [box.lo[1], box.hi[1]].flatMap((y) => [box.lo[2], box.hi[2]].map((z): P3 => [x, y, z])));
  const seen = corners.map((c) => project(c, vw, vh, box));
  const [u0, u1] = [Math.min(...seen.map((c) => c[0])), Math.max(...seen.map((c) => c[0]))];
  const [v0, v1] = [Math.min(...seen.map((c) => c[1])), Math.max(...seen.map((c) => c[1]))];
  const made = { k: (FILL * Math.min(vw / (u1 - u0), vh / (v1 - v0))), cx: (u0 + u1) / 2, cy: (v0 + v1) / 2 };
  held.set(key, made);
  return made;
}

/** where a point of the space stands on the stage, in stage units, when the drawing fills a zone: the picture of the box is fitted to the zone */
export function placed(p: P3, zone: Zone, box: Box3): [number, number] {
  const [vw, vh] = [zone.x1 - zone.x0, zone.y1 - zone.y0];
  const [u, v] = project(p, vw, vh, box);
  const fit = fitOf(box, vw, vh);
  return [zone.x0 + vw / 2 + (u - fit.cx) * fit.k, zone.y1 - (vh / 2 + (v - fit.cy) * fit.k)];
}

/** where a state of the rule stands on the stage when the drawing of the path at a setting c fills a zone */
export const spaceAt = (state: ArrayLike<number>, zone: Zone, c: number): [number, number] => placed(threeOf([state[0], state[1], state[2]]), zone, boxOf(c));

/** the three axes of a box on the stage when the drawing fills a zone: each as its two ends */
export const axisPoints = (box: Box3, zone: Zone): [number, number][][] =>
  box.axes.map((a) => [0, 1].map((end): [number, number] => placed([a.xs[end * 3], a.xs[end * 3 + 1], a.xs[end * 3 + 2]], zone, box)));

/** the stage points of the members of the row a time after its start, when the drawing fills a zone */
export const rowAt = (run: number, zone: Zone): [number, number][] => {
  const box = boxOf(CHAOS);
  return Array.from({ length: ROW_N }, (_, i) => placed(threeOf(stateAt(rowPaths()[i], run)), zone, box));
};
