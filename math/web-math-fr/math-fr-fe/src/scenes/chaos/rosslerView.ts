import { MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { CHAOS, DT, PAIR, rowPaths, seriesOf, threePath } from "@/systems/rosslerRun";
import type { Path } from "@/systems/flow";

/**
 * the drawing in three dimensions of the rossler story, under the canvas: the paths it shows, worked out from the
 * held values of the layer items of the scene, and where the names of its axes stand on the canvas. the camera is fixed
 */
type P3 = [number, number, number];
export type Held = (item: string) => Record<string, number>;

/** the part of the picture the drawing takes: left, top, width, height as shares of the canvas */
export const PORT: [number, number, number, number] = [0.43, 0, 0.57, 1];
export const AIM = { azimuth: 0.9, elevation: 0.5 };
export const ZOOM = 1;
export const FOV = 42;
export const PERIOD = 48;
// the box every path lives in, in the drawing's own axes: x across, z up, y towards the eye
const LO: P3 = [-10, -0.5, -8.5];
const HI: P3 = [12.5, 24, 11.5];
const CENTRE: P3 = [0, 1, 2].map((d) => (LO[d] + HI[d]) / 2) as P3;
const BALL = Math.hypot(HI[0] - LO[0], HI[1] - LO[1], HI[2] - LO[2]) / 2;
// the names of the three axes, in the order of the drawing's axes
const NAMES = ["x", "z", "y"];
// the tail of each member of the row, in time units, and the least number of samples a drawn range holds
const TAIL = 1.5;
const LEAST = 3;
// the setting c of the loops is held to this step so that few paths are made while it moves
const C_STEP = 10;
// the strength of a line before the layer item's own
const FULL = 1;

const axis = (k: number): Path => {
  const xs = new Float64Array([...LO, ...LO]);
  xs[3 + k] = HI[k];
  return { xs, dim: 3, count: 2, dt: DT };
};
const AXES: Path[] = [axis(0), axis(1), axis(2)];
/** the corners of the box, never drawn, so the drawing is fitted to the same sphere whatever it shows */
const CORNERS: Path = (() => {
  const xs: number[] = [];
  for (const x of [LO[0], HI[0]]) for (const y of [LO[1], HI[1]]) for (const z of [LO[2], HI[2]]) xs.push(x, y, z);
  return { xs: new Float64Array(xs), dim: 3, count: 8, dt: DT };
})();

let trailPath: Path | null = null;
const trailOf = (): Path => (trailPath ??= threePath(seriesOf(CHAOS)));
let rowThree: Path[] | null = null;
const rowOf = (): Path[] => (rowThree ??= rowPaths().map(threePath));
const loopPaths = new Map<number, Path>();
const loopsOf = (c: number): Path => {
  const key = Math.round(c * C_STEP);
  const known = loopPaths.get(key);
  if (known) return known;
  const made = threePath(seriesOf(key / C_STEP));
  loopPaths.set(key, made);
  return made;
};

/** the share of a path that lies between two times, as the drawing takes a range */
const rangeOf = (p: Path, from: number, to: number): [number, number] => {
  const i = Math.max(0, Math.min(p.count - LEAST, Math.round(Math.min(from, to) / DT)));
  const j = Math.max(i + LEAST - 1, Math.min(p.count - 1, Math.round(to / DT)));
  return [i / p.count, (j + 1) / p.count];
};

export type Orbit = { paths: Path[]; colours: string[]; ranges: [number, number][]; lineAlpha: number[]; headAlpha: number[]; version: number };

// a number for each set of paths, so the drawing is rebuilt whenever the set changes
const ids = new WeakMap<Path, number>();
const versions = { key: "", n: 0, paths: 0 };
function versionOf(list: Path[]): number {
  const key = list
    .map((p) => {
      const known = ids.get(p);
      if (known !== undefined) return known;
      versions.paths += 1;
      ids.set(p, versions.paths);
      return versions.paths;
    })
    .join(" ");
  if (key !== versions.key) Object.assign(versions, { key, n: versions.n + 1 });
  return versions.n;
}

/** every path the drawing holds, with the range, line strength and head strength each has now */
export function orbitOf(held: Held): Orbit {
  const paths: Path[] = [];
  const colours: string[] = [];
  const ranges: [number, number][] = [];
  const lineAlpha: number[] = [];
  const headAlpha: number[] = [];
  const all: [number, number] = [0, 1];
  const put = (p: Path, colour: string, range: [number, number], line: number, head: number) => {
    paths.push(p);
    colours.push(colour);
    ranges.push(range);
    lineAlpha.push(line);
    headAlpha.push(head);
  };
  const axes = held("axes");
  for (const a of AXES) put(a, MUTED, all, axes.alpha ?? 0, 0);
  put(CORNERS, MUTED, all, 0, 0);
  const trail = held("trail");
  put(trailOf(), ONE, rangeOf(trailOf(), trail.from ?? 0, trail.to ?? 0), trail.alpha ?? 0, (trail.head ?? 0) * (trail.alpha ?? 0));
  const loops = held("loops");
  const settled = loopsOf(loops.c || CHAOS);
  put(settled, ONE, all, loops.alpha ?? 0, 0);
  const row = held("row");
  const run = row.run ?? 0;
  rowOf().forEach((p, i) => {
    const pair = i === PAIR[0] || i === PAIR[1] ? (row.pair ?? 0) : 0;
    const range = rangeOf(p, run - TAIL, run);
    put(p, TWO, range, (row.alpha ?? 0) * (FULL - pair), (row.alpha ?? 0) * (FULL - pair));
    if (pair > 0) put(p, SKY, range, (row.alpha ?? 0) * pair, (row.alpha ?? 0) * pair);
  });
  return { paths, colours, ranges, lineAlpha, headAlpha, version: versionOf(paths) };
}

/** where a point of the space shows on the canvas, in pixels: the camera of the drawing, fitted to the same sphere */
export function project(p: P3, width: number, height: number): [number, number] {
  const [l, top, w, h] = PORT;
  const vw = Math.max(1, width * w);
  const vh = Math.max(1, height * h);
  const aspect = vw / vh;
  const tall = ((FOV / 2) * Math.PI) / 180;
  const narrow = Math.min(tall, Math.atan(Math.tan(tall) * aspect));
  const away = BALL / Math.sin(narrow) / ZOOM;
  const spin = AIM.azimuth;
  const lift = AIM.elevation;
  const eye: P3 = [Math.cos(spin) * Math.cos(lift) * away, Math.sin(lift) * away, Math.sin(spin) * Math.cos(lift) * away];
  const back: P3 = [eye[0] / away, eye[1] / away, eye[2] / away];
  const up: P3 = [-Math.cos(spin) * Math.sin(lift), Math.cos(lift), -Math.sin(spin) * Math.sin(lift)];
  const right: P3 = [up[1] * back[2] - up[2] * back[1], up[2] * back[0] - up[0] * back[2], up[0] * back[1] - up[1] * back[0]];
  const rl = Math.hypot(...right) || 1;
  const rx: P3 = [right[0] / rl, right[1] / rl, right[2] / rl];
  const ry: P3 = [back[1] * rx[2] - back[2] * rx[1], back[2] * rx[0] - back[0] * rx[2], back[0] * rx[1] - back[1] * rx[0]];
  const d: P3 = [p[0] - CENTRE[0] - eye[0], p[1] - CENTRE[1] - eye[1], p[2] - CENTRE[2] - eye[2]];
  const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const depth = -dot(d, back);
  const nx = dot(d, rx) / depth / (Math.tan(tall) * aspect);
  const ny = dot(d, ry) / depth / Math.tan(tall);
  return [width * l + ((nx + 1) / 2) * vw, height * top + ((1 - ny) / 2) * vh];
}

/** the name of each axis and where its far end shows on a canvas of a size, in pixels */
export const axisNames = (width: number, height: number): { name: string; at: [number, number] }[] =>
  NAMES.map((name, k) => ({ name, at: project(HI.map((v, d) => (d === k ? v : LO[d])) as P3, width, height) }));
