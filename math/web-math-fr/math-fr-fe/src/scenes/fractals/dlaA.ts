import { ACT_RANGE } from "@/scenes/fractals/dlaActs";
import {
  HEAD,
  circleOf,
  clusterLayerOf,
  hitsOf,
  layerAt,
  particlesOf,
  pathMarks,
  rampOf,
  rowsOf,
  squaresOf,
  thingItem,
  viewOf,
  walkOf,
  borderMark,
  cellBox,
} from "@/scenes/fractals/dlaKit";
import type { View } from "@/scenes/fractals/dlaKit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { fitFigure, heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Mark } from "@/scenes/stage/place";
import type { Items, Read } from "@/scenes/stage/types";
import {
  COUNTS,
  FRAME_PROBES,
  GRID,
  PROBES,
  PROBE_SEED,
  bayOf,
  branchFrames,
  fixedOffsets,
  offsetOf,
  outerShare,
  probeSites,
  tally,
  tipPath,
} from "@/systems/aggregate";
import { lazyOf } from "@/scenes/stage/prepare";

/**
 * steps 1 to 10 of the page on diffusion-limited aggregation (ask to rich): three branching things, the grid with its one fixed particle, the rule of a step, the first path
 * and the particle that sticks, the cluster that grows by the reader's buttons, the cluster of 100 against a disc of its area, the path of a particle from outside to a tip,
 * the 500 trial particles that show how the tips shield the bays, and one branch at three moments. the cluster, its paths and the trial particles are those of
 * `src/systems/aggregate.ts`: the cluster of 100 is the first 100 of the cluster of 2000 that the second half draws
 */

type Where = { wide: Frame; narrow: Frame };
const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);

// the room of the figure and of the counters beside it (under it on a phone), in percent of the field
// on a phone the figure is nearly as wide as the field and one row of counters stands under it
const FIGURE: Where = { wide: [3, 66, 6, 94], narrow: [4, 96, 1.5, 82] };
const PANEL: Where = { wide: [70, 98, 8, 92], narrow: [4, 96, 83, 99.5] };
// step 9 has the scale of the marks under its counter, so its figure is a little smaller on a phone
const FIGURE_SCREEN: Where = { wide: FIGURE.wide, narrow: [4, 96, 1.5, 68] };
const PANEL_SCREEN: Where = { wide: PANEL.wide, narrow: [4, 96, 69, 99.5] };
// the grid of the first two steps and of the walker's step is smaller than the room, so the arrows that leave it stay on the field
const SMALL: Where = { wide: [10, 60, 12, 88], narrow: [10, 90, 8, 92] };
// the three small drawings of step 1 and the three frames of step 10: three across the whole width
const ROW: Where[] = [0, 1, 2].map((k) => ({ wide: [3 + k * 32.5, 33 + k * 32.5, 14, 80], narrow: [3 + k * 32.5, 33 + k * 32.5, 24, 78] }));
const FRAMES_ROW: Where[] = [0, 1, 2].map((k) => ({ wide: [3 + k * 32.5, 33 + k * 32.5, 12, 76], narrow: [3 + k * 32.5, 33 + k * 32.5, 20, 60] }));

// the cells across the window of each picture: the grid of the first steps, the one that holds the first wanderer, the one that holds a cluster of 100, one frame of step 10
export const COLS = { seed: 13, path: 19, cluster: 29, frame: 13 } as const;
// the units of the count of the slow layer for one particle: the path of a particle is drawn between two whole counts, at 60 units a second
const SLOW = 9;
// the units a path takes for one step, so the first wanderer takes about three seconds to draw and a path from outside a little less
const FIRST_SCALE = 2;
const TIP_SCALE = 3;
// the window of a path from outside to a tip, in cells from the middle, and the paths of a good length
const TIP_WITHIN = 14;
const TIP_LENGTH = { least: 40, most: 250 };
// the trial particles of step 9 come in tens: a unit of the value `probes` is this many of them
const PROBE_UNIT = 10;
const PERCENT = 100;
// the scale of the marks of step 9 is at most this wide
const RAMP_WIDE = 24;
// and as many heights of a number high
const RAMP_HIGH = 1.4;
// a count a little short of a whole one still counts it
const WHOLE = 0.001;
// the share of the reach from which a bay is looked for, the cells of the path a label keeps off (one in this many), and the number of dashes of the circle
const BAY_FROM = 0.4;
const PATH_EVERY = 3;

const [TWO, INK] = [ROLE_TONES.two, ROLE_TONES.ink];

// --- the data of the first ten steps: the cluster of the story, one wanderer after another, and the trial particles ---

const head = HEAD();
const paths: Point[][] = head.paths.map((cells) => cells.map((cell) => offsetOf(GRID, cell)));
/** the first wanderer: its cells up to the one it sticks in, and that one */
const FIRST = paths[1];
const STUCK: Point = FIRST[FIRST.length - 1];
const FIRST_STEPS = FIRST.length - 2;
/** a thing the cluster of the story must hold for a picture: when its seed gives none, the seed is wrong and the page is not built */
function found<T>(what: T | null, name: string): T {
  if (what === null) throw new Error(`the cluster of the story has no ${name}: change its seed`);
  return what;
}
const TIP = found(tipPath(head, COUNTS.hundred, TIP_WITHIN, TIP_LENGTH), "path to a tip");
const FRAMES = found(branchFrames(head, COUNTS.hundred, PROBE_SEED), "branch to show");

/** the particle of the cluster that the path of step 8 touches: the fixed cell beside its end that is farthest from the middle */
const TIP_PARTICLE: Point = fixedOffsets(head, COUNTS.hundred)
  .filter(([x, y]) => Math.abs(x - TIP.site[0]) + Math.abs(y - TIP.site[1]) === 1)
  .sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]))[0];
const BAY: Point = bayOf(head, COUNTS.hundred, TIP_PARTICLE, BAY_FROM);

/** the trial particles of step 9: where each would stop, in the order released, the most hits in one cell, and how many of the first n stopped on the outer quarter */
const PROBE = lazyOf(() => {
  const sites = probeSites(head, COUNTS.hundred, PROBES, PROBE_SEED);
  const cells = sites.map((cell) => offsetOf(GRID, cell));
  const outer = [0, ...sites.map((_, n) => Math.round(outerShare(head, COUNTS.hundred, sites.slice(0, n + 1)) * (n + 1)))];
  return { cells, most: tally(sites)[0].hits, outer };
});

// --- the layers and items of the pictures ---

const SEED_LAYER = clusterLayerOf({ cols: COLS.seed, data: HEAD });
const PATH_LAYER = clusterLayerOf({ cols: COLS.path, data: HEAD });
const SLOW_LAYER = clusterLayerOf({ cols: COLS.cluster, data: HEAD, per: SLOW });
const CLUSTER_LAYER = clusterLayerOf({ cols: COLS.cluster, data: HEAD });
const FRAME_LAYERS = [0, 1, 2].map(() => clusterLayerOf({ cols: COLS.frame, data: HEAD, centre: FRAMES.tip }));

const FIRST_WALK = walkOf(COLS.path, () => paths, TWO, { weight: 1.5, scale: FIRST_SCALE });
const MORE_WALK = walkOf(COLS.cluster, () => paths, TWO, { weight: 1.5, scale: 1 });
const TIP_WALK = walkOf(COLS.cluster, () => [TIP.path], TWO, { weight: 1.5, scale: TIP_SCALE });
const HITS = hitsOf(COLS.cluster, () => PROBE().cells, () => PROBE().most, TWO, INK, PROBE_UNIT);

// the four neighbours a particle steps to: right, left, up, down
const DIRECTIONS: Point[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// the arrows of step 3 leave a cell at this many cells from its middle and end at this many: long enough that the four labels stand apart on a phone
const ARROW_FROM = 0.6;
const ARROW_TO = { wide: 3.4, narrow: 2.2 };
// the units the engine moves a value in a second
const RATE = 60;

/** a label of the page at the free place nearest a point, with a pointer from it to the thing it names; the cells given are kept clear */
function named(s: Sheet, id: string, near: Point, target: Point, avoid: Mark[]): string {
  const at = s.room(s.book.word(id), near, { avoid });
  const label = s.label(id, at[0], at[1], { align: "center" });
  // the pointer leaves the label on the side that faces the thing it names
  const [dx, dy] = [target[0] - at[0], target[1] - at[1]];
  const [hw, hh] = [widthOf(s, s.book.word(id), "label") / 2 + nameGap(s), heightOf(s, "label") / 2 + nameGap(s)];
  const reach = Math.min(Math.abs(dx) > 0 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 0 ? hh / Math.abs(dy) : Infinity);
  if (reach < 1) s.arrow(at[0] + dx * reach, at[1] + dy * reach, target[0], target[1], { tone: "muted" });
  return label;
}

// --- step 1, ask ---

function ask(s: Sheet): string[] {
  const things = (["frost", "wire", "stone"] as const).map((kind, k) => s.own(`thing_${kind}`, thingItem(kind), boxOf(s, ROW[k])));
  const first = boxOf(s, ROW[0]);
  const last = boxOf(s, ROW[2]);
  s.label("who.note", (first.x0 + last.x1) / 2, first.y0 - 2 * heightOf(s, "label"), { align: "center" });
  return things;
}

// --- step 2, seed ---

function seed(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, SMALL), 1), COLS.seed);
  const layer = layerAt(s, SEED_LAYER, view.box, COUNTS.seed);
  s.label("fixed.name", ...labelSpot(s, "fixed.name", view.at(2, 2), [{ box: cellBox(view, [0, 0]) }, borderMark(view)]), { align: "center" });
  return [layer];
}

/** the free place for a label of the page near a point */
const labelSpot = (s: Sheet, id: string, near: Point, avoid: Mark[]): Point => s.room(s.book.word(id), near, { avoid });

// --- step 3, walker ---

function walker(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, SMALL), 1), COLS.seed);
  const layer = layerAt(s, SEED_LAYER, view.box, COUNTS.seed);
  const start = FIRST[0];
  const second = s.own("second", squaresOf(COLS.seed, TWO, [start]), view.box);
  const reach = s.narrow ? ARROW_TO.narrow : ARROW_TO.wide;
  // each arrow is named by the label the engine sets beside it, clear of the other arrows, of the grid's border and of the other labels
  DIRECTIONS.forEach((d) => {
    const [from, to] = [view.at(start[0] + ARROW_FROM * d[0], start[1] + ARROW_FROM * d[1]), view.at(start[0] + reach * d[0], start[1] + reach * d[1])];
    s.arrow(from[0], from[1], to[0], to[1], { tone: "ink", weight: 1.5 });
    // the head of the arrow is a dot, which the label stands beside
    s.say(s.dot(to[0], to[1], { tone: "ink", size: 1 }), "one.four");
  });
  return [layer, second];
}

// --- steps 4 and 5, walk and stick ---

/** the first wanderer, drawn up to the cell before the one it sticks in by the reader's button, the whole path from the next step on */
function firstWalk(s: Sheet, view: View, o: { side?: number }): string {
  return s.use("dla_walk_first", FIRST_WALK, { x0: view.box.x0, y0: view.box.y0, x1: view.box.x1, y1: view.box.y1, which: 1, shown: 0 }, o);
}

function walk(s: Sheet): string[] {
  const [figure, panel] = [boxOf(s, FIGURE), boxOf(s, PANEL)];
  const view = viewOf(fitFigure(figure, 1), COLS.path);
  const layer = layerAt(s, PATH_LAYER, view.box, COUNTS.seed);
  const way = firstWalk(s, view, {});
  s.act("walk", (v) => ({ [way]: { shown: v * FIRST_STEPS * FIRST_SCALE } }));
  rowsOf(s, panel, [{ head: "steps.count", start: 0, follow: (read) => Math.floor(read.value(way, "shown") / FIRST_SCALE + WHOLE), whole: true }]);
  return [way, layer];
}

function stick(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, FIGURE), 1), COLS.path);
  const layer = layerAt(s, PATH_LAYER, view.box, COUNTS.seed);
  const way = s.use("dla_walk_first", FIRST_WALK, { x0: view.box.x0, y0: view.box.y0, x1: view.box.x1, y1: view.box.y1, which: 1, shown: (FIRST.length - 1) * FIRST_SCALE }, { side: 1 });
  const grain = s.own("grain", squaresOf(COLS.path, TWO, [STUCK]), view.box);
  const avoid: Mark[] = [{ box: cellBox(view, [0, 0]) }, { box: cellBox(view, STUCK) }, borderMark(view), ...pathMarks(view, FIRST, PATH_EVERY)];
  const at = labelSpot(s, "stuck.name", view.at(STUCK[0] - 2, STUCK[1] - 2), avoid);
  s.label("stuck.name", at[0], at[1], { align: "center" });
  return [grain, layer, way];
}

// --- step 6, more ---

/** the particle whose path is drawn when the slow layer holds this many (a fraction is a particle on its way), and how far along it is */
function releasing(count: number): { which: number; share: number } {
  const whole = Math.floor(count + WHOLE);
  // a link is read on every step, also where the layer is not shown and holds nothing: the path is then the first one
  const [which, share] = count - whole > WHOLE ? [whole, count - whole] : [whole - 1, 1];
  return { which: Math.max(1, Math.min(paths.length - 1, which)), share };
}

function more(s: Sheet): string[] {
  const [figure, panel] = [boxOf(s, FIGURE), boxOf(s, PANEL)];
  const view = viewOf(fitFigure(figure, 1), COLS.cluster);
  const layer = layerAt(s, SLOW_LAYER, view.box, ACT_RANGE.more.start);
  const way = s.own("walk_more", MORE_WALK, { x0: view.box.x0, y0: view.box.y0, x1: view.box.x1, y1: view.box.y1, which: 1, shown: 0 }, { solo: true });
  const now = (read: Read<Items>) => releasing(read.value(layer, "count") / SLOW);
  s.act("more", (v) => ({ [layer]: { count: v * SLOW } }));
  s.link(way, "which", (read) => now(read).which);
  s.link(way, "shown", (read) => (paths[now(read).which].length - 1) * now(read).share);
  rowsOf(s, panel, [{ head: "fixed.count", start: ACT_RANGE.more.start, follow: (read) => particlesOf(read, layer, SLOW), whole: true }]);
  return [layer, way];
}

// --- step 7, hundred ---

function hundred(s: Sheet): string[] {
  const [figure, panel] = [boxOf(s, FIGURE), boxOf(s, PANEL)];
  const view = viewOf(fitFigure(figure, 1), COLS.cluster);
  const layer = layerAt(s, CLUSTER_LAYER, view.box, ACT_RANGE.hundred.start);
  s.act("hundred", (v) => ({ [layer]: { count: v } }));
  // the circle has the area of the cluster: its radius follows the particles drawn
  const ring = s.own("disc", circleOf(COLS.cluster, TWO, 1.5), { x0: view.box.x0, y0: view.box.y0, x1: view.box.x1, y1: view.box.y1, r: 0 }, { solo: true });
  s.link(ring, "r", (read) => Math.sqrt(particlesOf(read, layer, 1) / Math.PI));
  const at = labelSpot(s, "cluster.name", view.at(-9, 12), [borderMark(view), ...fixedOffsets(head, COUNTS.hundred).map((c): Mark => ({ box: cellBox(view, c) }))]);
  s.label("cluster.name", at[0], at[1], { align: "center" });
  rowsOf(s, panel, [{ head: "fixed.count", start: ACT_RANGE.hundred.start, follow: (read) => particlesOf(read, layer, 1), whole: true }]);
  return [layer, ring];
}

// --- step 8, first ---

function first(s: Sheet): string[] {
  const view = viewOf(fitFigure(boxOf(s, FIGURE), 1), COLS.cluster);
  const layer = layerAt(s, CLUSTER_LAYER, view.box, COUNTS.hundred);
  // the path is drawn from a moment after the step has come in, as fast as the engine moves a value, and the cell it sticks in is filled when the path ends
  const [drawn, seconds] = [ENTER_AFTER + 0.4, ((TIP.path.length - 1) * TIP_SCALE) / RATE];
  const way = s.own("walk_tip", TIP_WALK, { x0: view.box.x0, y0: view.box.y0, x1: view.box.x1, y1: view.box.y1, which: 0, shown: 0 });
  s.cue(way, "shown", (TIP.path.length - 1) * TIP_SCALE, drawn, seconds);
  const end = s.own("tip_end", squaresOf(COLS.cluster, TWO, [TIP.site]), view.box, { at: drawn + seconds });
  const cells = fixedOffsets(head, COUNTS.hundred).map((c): Mark => ({ box: cellBox(view, c) }));
  const avoid: Mark[] = [borderMark(view), ...cells, ...pathMarks(view, TIP.path, PATH_EVERY), { box: cellBox(view, TIP.site) }];
  const [tipAt, bayAt] = [view.at(TIP_PARTICLE[0], TIP_PARTICLE[1]), view.at(BAY[0], BAY[1])];
  named(s, "tip.name", [tipAt[0] + 2 * view.cell * Math.sign(TIP_PARTICLE[0] || 1), tipAt[1] + 2 * view.cell * Math.sign(TIP_PARTICLE[1] || 1)], tipAt, avoid);
  named(s, "bay.name", bayAt, bayAt, avoid);
  return [layer, way, end];
}

// --- step 9, screen ---

/** the share of the first n trial particles that stopped on the outer quarter, in percent: none while none is released */
const outerPercent = (n: number): number => (n > 0 ? (PERCENT * PROBE().outer[Math.min(n, PROBES)]) / n : 0);

function screen(s: Sheet): string[] {
  const [figure, panel] = [boxOf(s, FIGURE_SCREEN), boxOf(s, PANEL_SCREEN)];
  const view = viewOf(fitFigure(figure, 1), COLS.cluster);
  const layer = layerAt(s, CLUSTER_LAYER, view.box, COUNTS.hundred);
  s.need(PROBE);
  const marks = s.own("hits", HITS, { x0: view.box.x0, y0: view.box.y0, x1: view.box.x1, y1: view.box.y1, probes: 0 });
  s.act("screen", (v) => ({ [marks]: { probes: (v * PROBES) / PROBE_UNIT } }));
  const { bottom } = rowsOf(s, panel, [{ head: "outer.share", start: 0, follow: (read) => outerPercent(Math.round(read.value(marks, "probes") * PROBE_UNIT)), whole: true, unit: "%" }]);
  // the scale of the marks, from none to the most visited cell, and under it the numbers of its ends: nothing, and the most trial particles that stopped in one cell
  const [num, wide] = [heightOf(s, "number"), Math.min(panel.x1 - panel.x0, RAMP_WIDE)];
  const scale = s.own("ramp", rampOf(TWO, INK), { x0: panel.x0, y0: bottom - RAMP_HIGH * num, x1: panel.x0 + wide, y1: bottom });
  const under = bottom - (RAMP_HIGH + 0.9) * num;
  s.num(panel.x0, under, 0, { whole: true, align: "left" });
  const most = s.num(panel.x0 + wide, under, 0, { whole: true, align: "right", solo: true });
  s.link(most, "value", () => PROBE().most);
  return [layer, marks, scale];
}

// --- step 10, rich ---

function rich(s: Sheet): string[] {
  const names: string[] = [];
  FRAMES.counts.forEach((count, k) => {
    const box = fitFigure(boxOf(s, FRAMES_ROW[k]), 1);
    names.push(layerAt(s, FRAME_LAYERS[k], box, count));
    s.own("branch_end", squaresOf(COLS.frame, TWO, [FRAMES.ends[k]], FRAMES.tip), box);
    s.lit((box.x0 + box.x1) / 2, box.y0 - 2 * heightOf(s, "number"), `${FRAMES.caught[k]} / ${FRAME_PROBES}`, { align: "center", tone: "ink", role: "number" });
  });
  return names;
}

export const FIRST_HALF_STEPS: Plan[] = [
  { id: "ask", layout: "solo", build: ask },
  { id: "seed", layout: "solo", build: seed },
  { id: "walker", layout: "solo", build: walker },
  { id: "walk", layout: "pair", acts: ["walk"], build: walk },
  { id: "stick", layout: "solo", build: stick },
  { id: "more", layout: "pair", acts: ["more"], build: more },
  { id: "hundred", layout: "pair", acts: ["hundred"], build: hundred },
  { id: "first", layout: "solo", build: first },
  { id: "screen", layout: "pair", acts: ["screen"], build: screen },
  { id: "rich", layout: "solo", build: rich },
];
