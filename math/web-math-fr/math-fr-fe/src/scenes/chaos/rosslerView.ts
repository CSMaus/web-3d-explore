import { MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { clearance } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { CHAOS, DT, PAIR, ROW_N, rowPaths, seriesOf, stateAt, threeOf, threePath } from "@/systems/rosslerRun";
import type { Path } from "@/systems/flow";

/**
 * the drawing in three dimensions of the rossler story, under the canvas: the paths it shows, worked out from the
 * held values of the layer items of the scene, and where the names of its axes stand on the canvas. the camera is fixed;
 * it is fitted to a box round the paths that are shown, so a small loop fills its zone as a large path does
 */
type P3 = [number, number, number];
export type Held = (item: string) => Record<string, number>;

/** a part of the stage in stage units: the drawing takes one, and the names of its axes are placed in it */
export type Zone = { x0: number; y0: number; x1: number; y1: number };
export const AIM = { azimuth: 0.9, elevation: 0.5 };
// the camera is fitted tighter than the sphere round the box, so the path fills its zone
export const ZOOM = 1.35;
export const FOV = 42;
export const PERIOD = 48;
// the names of the three axes, in the order of the drawing's axes: x across, z up, y towards the eye
const NAMES = ["x", "z", "y"];
// the least number of samples a drawn range holds, and the room left round a path in its box, as a share of the box
const LEAST = 3;
const MARGIN = 0.07;
// the setting c of the loops is held to this step so that few paths are made while it moves
const C_STEP = 10;
// the strength of a path that is shown at all
const SHOWN = 0.01;

/** the box round a path, in the drawing's own axes: the camera is fitted to it and the axes run along its edges */
export type Box3 = { lo: P3; hi: P3; centre: P3; ball: number; axes: Path[]; corners: Path };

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
  const xs: number[] = [];
  for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) xs.push(x, y, z);
  return {
    lo,
    hi,
    centre,
    ball: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2,
    axes: [0, 1, 2].map((k) => axisOf(lo, hi, k)),
    corners: { xs: new Float64Array(xs), dim: 3, count: 8, dt: DT },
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

let trailPath: Path | null = null;
const trailOf = (): Path => (trailPath ??= loopsOf(CHAOS));
/** the drawing's paths of the chaotic setting and of the row, made when the step that needs them is prepared */
export function prepareView(): void {
  trailOf();
  boxOf(CHAOS);
  rowPaths();
}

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

/** the setting c whose box the camera is fitted to, from what is shown: the chaotic path and its row, or the larger of the loops */
export function boxSetting(held: Held): number {
  const on = (item: string) => (held(item).alpha ?? 0) > SHOWN;
  if (on("trail") || !(on("loops") || on("loops2"))) return CHAOS;
  return Math.max(on("loops") ? held("loops").c || CHAOS : 0, on("loops2") ? held("loops2").c || CHAOS : 0);
}

/** every path the drawing holds that is shown, with the range, line strength and head strength each has now */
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
  const box = boxOf(boxSetting(held));
  const axes = held("axes");
  for (const a of box.axes) put(a, MUTED, all, axes.alpha ?? 0, 0);
  put(box.corners, MUTED, all, 0, 0);
  const trail = held("trail");
  const trailAlpha = trail.alpha ?? 0;
  if (trailAlpha > SHOWN) put(trailOf(), ONE, rangeOf(trailOf(), trail.from ?? 0, trail.to ?? 0), trailAlpha, (trail.head ?? 0) * trailAlpha);
  // the stretch of path the two neighbours of the pair have gone along, from the time `from` to the time `to` after the row's start
  const turns = held("turns");
  if ((turns.alpha ?? 0) > SHOWN) {
    for (const i of PAIR) put(rowThree()[i], SKY, rangeOf(rowThree()[i], turns.from ?? 0, turns.to ?? 0), turns.alpha ?? 0, 0);
  }
  const loops = held("loops");
  if ((loops.alpha ?? 0) > SHOWN) put(loopsOf(loops.c || CHAOS), ONE, all, loops.alpha ?? 0, 0);
  const second = held("loops2");
  if ((second.alpha ?? 0) > SHOWN) put(loopsOf(second.c || CHAOS), TWO, all, second.alpha ?? 0, 0);
  return { paths, colours, ranges, lineAlpha, headAlpha, version: versionOf(paths) };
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

/** where a point of the space stands on the stage, in stage units, when the drawing fills a zone */
export function placed(p: P3, zone: Zone, box: Box3): [number, number] {
  const [u, v] = project(p, zone.x1 - zone.x0, zone.y1 - zone.y0, box);
  return [zone.x0 + u, zone.y1 - v];
}

/** the name of each axis and where its far end stands on the stage when the drawing fills a zone */
export const axisNames = (zone: Zone, box: Box3): { name: string; at: [number, number] }[] =>
  NAMES.map((name, k) => ({ name, at: placed(box.hi.map((v, d) => (d === k ? v : box.lo[d])) as P3, zone, box) }));

/** the stage points of the members of the row a time after its start, when the drawing fills a zone */
export const rowAt = (run: number, zone: Zone): [number, number][] => {
  const box = boxOf(CHAOS);
  return Array.from({ length: ROW_N }, (_, i) => placed(threeOf(stateAt(rowPaths()[i], run)), zone, box));
};

/** the stage point of one member of the row a time after its start, when the drawing fills a zone */
export const memberAt = (i: number, t: number, zone: Zone): [number, number] => placed(threeOf(stateAt(rowPaths()[i], t)), zone, boxOf(CHAOS));

// the directions a number tries round the point it stands at, in order: above, the upper sides, the sides, below
const SIDES: [number, number][] = [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [2, 1], [-2, 1], [2, -1], [-2, -1], [1, 2], [-1, 2], [1, -2], [-1, -2]];
const RINGS = 8;
const RING_STEP = 0.5;
/**
 * the spot nearest to a point where a number of a half width and a half height stands clear of the marks given and inside an area:
 * round the point it tries each side in turn, then the same at larger distances; failing all, it stays above the point
 */
export function spotAt(at: [number, number], half: [number, number], marks: Mark[], soft: Mark[], area: Zone, gap: number): [number, number] {
  const fits = (x: number, y: number, kept: Mark[]) =>
    x - half[0] >= area.x0 && x + half[0] <= area.x1 && y - half[1] >= area.y0 && y + half[1] <= area.y1 &&
    kept.every((m) => clearance({ x0: x - half[0], y0: y - half[1], x1: x + half[0], y1: y + half[1] }, m) >= gap);
  // the marks that must stay clear first, then the ones that only help the number read
  for (const kept of [[...marks, ...soft], marks]) {
    for (let k = 1; k <= RINGS; k += RING_STEP) {
      for (const [dx, dy] of SIDES) {
        const [x, y] = [at[0] + dx * (half[0] + gap) * k, at[1] + dy * (half[1] + gap) * k];
        if (fits(x, y, kept)) return [x, y];
      }
    }
  }
  // nothing keeps the whole gap: the spot that comes nearest to it
  let best: [number, number] = [at[0], at[1] + half[1] + gap];
  let most = -Infinity;
  for (let k = 1; k <= RINGS; k += RING_STEP) {
    for (const [dx, dy] of SIDES) {
      const [x, y] = [at[0] + dx * (half[0] + gap) * k, at[1] + dy * (half[1] + gap) * k];
      if (x - half[0] < area.x0 || x + half[0] > area.x1 || y - half[1] < area.y0 || y + half[1] > area.y1) continue;
      const least = marks.reduce((a, m) => Math.min(a, clearance({ x0: x - half[0], y0: y - half[1], x1: x + half[0], y1: y + half[1] }, m)), Infinity);
      if (least > most) {
        most = least;
        best = [x, y];
      }
    }
  }
  return best;
}

/** points along the stretch of the chaotic path and along the three axes, on the stage, so a name can be put clear of them */
export function pathPoints(zone: Zone, from: number, to: number, every: number): [number, number][] {
  const box = boxOf(CHAOS);
  const out: [number, number][] = [];
  const path = seriesOf(CHAOS);
  for (let t = from; t <= to; t += every) out.push(placed(threeOf(stateAt(path, t)), zone, box));
  for (const a of box.axes) {
    for (let k = 0; k <= 12; k += 1) {
      const w = k / 12;
      out.push(placed([0, 1, 2].map((d) => a.xs[d] * (1 - w) + a.xs[3 + d] * w) as P3, zone, box));
    }
  }
  return out;
}
