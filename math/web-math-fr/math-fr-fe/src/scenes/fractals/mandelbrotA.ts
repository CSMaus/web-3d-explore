import { grabOn } from "@/scenes/fractals/juliaKit";
import { ACT_RANGE, C_RANGE } from "@/scenes/fractals/mandelbrotActs";
import {
  C_AXES,
  C_AXES_SMALL,
  RING_ITEM,
  SCALE_ITEM,
  SET_COLS,
  SET_RASTER,
  SET_ROWS,
  STRIP_AXES,
  Z_AXES,
  boxOf,
  cellOf,
  clamp01,
  dotNumbers,
  layerOver,
  orbitPane,
  outlineOf,
  planeIn,
  setLayer,
  windowRaster,
} from "@/scenes/fractals/mandelbrotKit";
import type { Where } from "@/scenes/fractals/mandelbrotKit";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import type { Plane } from "@/scenes/stage/planeAxes";
import { propsOf } from "@/scenes/stage/parts";
import { decimalOf } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { BUDS, DISC_CENTRE, DISC_RADIUS, antennaOf, budEdge, budRadius, cycleLength, discEdge, escapeSteps, heartEdge, paletteShare, zeroOrbit } from "@/systems/mandelbrotStory";
import type { C } from "@/systems/complex";

/**
 * steps 1 to 10 of the page on the Mandelbrot set (ask, stays, leaves, colour, scan, set, heart, disc, buds, spokes): the check of one point, of a point that fails and of one at the
 * very edge, the colouring by the count of steps, the set built row by row, its name, and its three first parts (the heart, the circle on the left, the buds with their numbers and spokes).
 * the picture is built on the plane of values of c of chapter 8 (`mandelbrotKit.ts`); the points that move are set by the acts of `mandelbrotActs.ts`. a phone has a field of 100 by 100
 * units that is about 325 pixels across, so a line of text there is 5 units high and the numbers stand under the pictures, never beside them
 */

// the plane of values of c as the steps with a legend or a scale have it (the legend, on a phone, under the plane), in percent of the field
const BIG: Where = { wide: [3, 62, 14, 94], narrow: [2, 98, 15, 79] };
const SIDE: Where = { wide: [66, 98, 14, 90], narrow: [4, 96, 82, 99] };
// the plane of the steps `scan` (with a counter) and `set` (alone): on a phone it takes the whole width
const FULL: Where = { wide: [3, 62, 14, 94], narrow: [2, 98, 24, 99] };
const FULL_SET: Where = { wide: [3, 62, 14, 94], narrow: [2, 98, 12, 99] };
// the steps with a small plane beside the set (under it on a phone, with its name to the left of it)
const PART: Where = { wide: [3, 58, 14, 94], narrow: [4, 96, 10, 64] };
const PANE: Where = { wide: [62, 98, 14, 66], narrow: [40, 96, 66, 92] };
const PANE_NAME: Where = { wide: [62, 98, 70, 80], narrow: [4, 96, 93, 99] };
const PANE_HEAD: Where = { wide: [62, 98, 14, 66], narrow: [4, 38, 66, 92] };

const DOT = 5;
const ORBIT_DOT = 4;
// the points the steps name on the plane of values of c: the ones that pass, and the one that fails
const PASSES: C[] = [[-1, 0], [0.25, 0]];
const FAILS: C = [1, 0];
// the arrows of an orbit on the axis stand this far over and under it, in numbers of the plane, so the arrow there and the arrow back do not lie on each other
const LANE = 0.14;
// the orbit steps that are drawn as a path from zero on the small plane of the heart and of the circle
const PATH_STEPS = 7;
/** the three points outside the set of step `colour`: well outside, near, and close to the edge; the colour of each is the colour the picture of the set gives that point */
export const COLOUR_POINTS: C[] = [[0.85, 0.45], [-0.8, 0.62], [-1.3, 0.12]];

const comma = (value: number, digits: number): string => String(Number(value.toFixed(digits))).replace(".", decimalOf());

/** the dot of a point that passes and the ring of one that fails, on a plane of values of c */
function marks(s: Sheet, plane: Plane, passes: C[], fails: C[], at = 0): string[] {
  const names = passes.map((c) => {
    const [x, y] = plane.toStage(c);
    return s.dot(x, y, { tone: "one", size: DOT, trail: 0, at });
  });
  const rings = fails.map((c) => {
    const [x, y] = plane.toStage(c);
    return s.own("ring", RING_ITEM, { x, y }, { at });
  });
  return [...names, ...rings];
}

/**
 * the plane of values of c in an area, with the name of the plane over its left top corner (unless `named` is false), and the names of its axes: "right" over the right end of the
 * horizontal axis and "up" beside the top end of the vertical one, both where the set is not. a plane that is too small on a phone for the name to stand between the vertical axis and
 * the end of the horizontal one is left without the names of its axes there
 */
function cPlane(s: Sheet, area: Box, o: { named?: boolean; axes?: typeof C_AXES } = {}): Plane {
  const plane = planeIn(s, area, o.axes ?? C_AXES_SMALL);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  if (o.named !== false) s.label("values.plane", plane.box.x0, plane.box.y1 + gap + lab / 2, { tone: "muted", align: "left" });
  const [across, zero] = plane.toStage([0, 0]);
  const unit = (plane.box.x1 - plane.box.x0) / (C_RANGE.xMax - C_RANGE.xMin);
  const wide = widthOf(s, s.book.word("axis.right"), "label");
  // the name of the horizontal axis stands past its right end where the field has room for it there, else over its right end when the plane is wide enough, else nowhere
  const outside = plane.box.x1 + 2 * gap + wide <= (s.narrow ? 98 : 99);
  const hideRight = s.narrow && !outside && unit < wide + gap;
  const hideUp = s.narrow && unit < widthOf(s, s.book.word("axis.up"), "label") + 4 * gap;
  // a position differs between the stages, an alignment does not: the name is set from its left end on both
  if (outside) s.label("axis.right", plane.box.x1 + 2 * gap, zero, { tone: "muted", align: "left" });
  else s.label("axis.right", plane.box.x1 - wide, zero + lab / 2 + gap, { tone: "muted", align: "left", hide: hideRight });
  s.label("axis.up", across + gap, plane.box.y1 - lab / 2 - 3 * gap, { tone: "muted", align: "left", hide: hideUp });
  return plane;
}

/** the label of the small plane: over it on a wide stage, to the left of it on a phone, where the plane is too low to take a line over it */
function paneName(s: Sheet, plane: Plane): void {
  const lab = heightOf(s, "label");
  if (s.narrow) s.label("zero.orbit", boxOf(s, PANE_HEAD).x0, (plane.box.y0 + plane.box.y1) / 2, { tone: "muted", align: "left" });
  else s.label("zero.orbit", plane.box.x0, plane.box.y1 + nameGap(s) + lab / 2, { tone: "muted", align: "left" });
}

/** a mark (solid for what stays, empty for what leaves) at a place, and the word beside it */
function entry(s: Sheet, id: string, solid: boolean, x: number, y: number, tone: "muted" | "ink" = "muted"): void {
  if (solid) s.dot(x + DOT / 2, y, { tone: "one", size: DOT, trail: 0 });
  else s.own("ring", RING_ITEM, { x: x + DOT / 2, y });
  s.label(id, x + DOT + nameGap(s), y, { tone, align: "left" });
}

// --- step 1, ask ---

function ask(s: Sheet): string[] {
  const plane = cPlane(s, boxOf(s, BIG));
  marks(s, plane, PASSES, [FAILS]);
  // the legend: the head, and the two marks with what each says of the orbit of zero; on a phone the two stand in one line under the head
  const side = boxOf(s, SIDE);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  s.label("zero.orbit", side.x0, side.y1 - lab / 2, { tone: "ink", align: "left" });
  const first = side.y1 - lab - (s.narrow ? 2 : 4) * gap - lab / 2;
  entry(s, "fate.stay", true, side.x0, first);
  if (s.narrow) entry(s, "fate.escape", false, side.x0 + widthOf(s, s.book.word("fate.stay"), "label") + 6 * gap, first);
  else entry(s, "fate.escape", false, side.x0, first - lab - 4 * gap);
  return [plane.axes];
}

// --- steps 2 and 3, stays and leaves: the orbit of zero on a strip along the axis, and the point of the plane it paints or leaves empty ---

const ORBIT_A: Where = { wide: [3, 40, 14, 48], narrow: [4, 96, 11, 24] };
const ROW_A: Where = { wide: [3, 40, 52, 62], narrow: [4, 96, 25.5, 32] };
const FATE_A: Where = { wide: [3, 40, 66, 76], narrow: [4, 96, 33.5, 40] };
const PLANE_A: Where = { wide: [44, 98, 14, 94], narrow: [4, 96, 57, 99] };

/** a row of numbers across a box, each at the middle of its share of the width */
function row(s: Sheet, box: Box, values: readonly number[], digits = 2): string[] {
  const y = (box.y0 + box.y1) / 2;
  return values.map((v, i) => s.num(box.x0 + ((i + 0.5) / values.length) * (box.x1 - box.x0), y, v, { digits, tone: "ink" }));
}

/** the strip with the orbit of one real number: the points, and over it, across the width of its area, the number c it is for at the left and a word at the right */
function strip(s: Sheet, area: Box, c: number, orbit: readonly number[], head: string | null): { plane: Plane; dots: string[]; headY: number } {
  const plane = planeIn(s, area, STRIP_AXES);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const headY = plane.box.y1 + gap + lab / 2;
  s.lit(area.x0, headY, `c = ${comma(c, 2)}`, { tone: "ink", align: "left" });
  if (head) s.label(head, area.x1, headY, { tone: "muted", align: "right" });
  const inside = orbit.filter((v) => v >= STRIP_AXES.xMin && v <= STRIP_AXES.xMax);
  const dots = inside.map((v) => {
    const [x, y] = plane.toStage([v, 0]);
    return s.dot(x, y, { tone: "two", size: ORBIT_DOT, trail: 0 });
  });
  return { plane, dots, headY };
}

/** the arrows of an orbit on the lane over the axis (under it for a step to the left): from each point to the next, pulled in from the dots so the head stands clear of them */
function lane(s: Sheet, plane: Plane, from: readonly number[], to: readonly number[]): string[] {
  const pull = 0.07;
  return from.map((v, i) => {
    const sign = Math.sign(to[i] - v) || 1;
    const [a, b] = [plane.toStage([v + sign * pull, LANE * sign]), plane.toStage([to[i] - sign * pull, LANE * sign])];
    return s.arrow(a[0], a[1], b[0], b[1], { tone: "two", weight: 2 });
  });
}

function stays(s: Sheet): string[] {
  const { plane, dots } = strip(s, boxOf(s, ORBIT_A), -1, [0, -1], "zero.orbit");
  lane(s, plane, [0, -1], [-1, 0]);
  row(s, boxOf(s, ROW_A), [0, -1, 0, -1]);
  const fate = boxOf(s, FATE_A);
  entry(s, "fate.stay", true, fate.x0, (fate.y0 + fate.y1) / 2);
  const cp = cPlane(s, boxOf(s, PLANE_A));
  marks(s, cp, [PASSES[0]], [], 1.4);
  return [...dots, cp.axes];
}

const ORBIT_B: Where = { wide: [3, 40, 14, 36], narrow: [4, 96, 13, 24] };
const ROW_B: Where = { wide: [3, 40, 38, 48], narrow: [4, 96, 27, 34] };
const ORBIT_C: Where = { wide: [3, 40, 60, 82], narrow: [4, 96, 43, 54] };
const ROW_C: Where = { wide: [3, 40, 84, 94], narrow: [4, 96, 57, 64] };
const PLANE_B: Where = { wide: [44, 98, 14, 94], narrow: [4, 96, 74, 99] };
// the orbit of c = 1 that fits the strip, and the numbers that stand on the line under it
const LEAVING = zeroOrbit(FAILS, 4).map((p) => p[0]);
const CREEPING = zeroOrbit(PASSES[1], 4).map((p) => p[0]);
const CREEP_LIMIT = 0.5;

/** the word of the verdict with its mark, at the right end of the head line of a strip */
function verdict(s: Sheet, area: Box, headY: number, id: string, solid: boolean): void {
  const wide = widthOf(s, s.book.word(id), "label");
  entry(s, id, solid, area.x1 - wide - DOT - nameGap(s), headY);
}

function leaves(s: Sheet): string[] {
  const [areaB, areaC] = [boxOf(s, ORBIT_B), boxOf(s, ORBIT_C)];
  const first = strip(s, areaB, FAILS[0], LEAVING, null);
  verdict(s, areaB, first.headY, "fate.escape", false);
  // the arrows of the orbit that leaves: from 0 to 1, from 1 to 2, and from 2 out past the right end of the strip
  lane(s, first.plane, [0, 1], [1, 2]);
  const [from, tip] = [first.plane.toStage([2 + 0.07, LANE]), first.plane.toStage([STRIP_AXES.xMax, LANE])];
  s.arrow(from[0], from[1], tip[0], tip[1], { tone: "two", weight: 2 });
  row(s, boxOf(s, ROW_B), LEAVING);
  const second = strip(s, areaC, PASSES[1][0], CREEPING, null);
  verdict(s, areaC, second.headY, "fate.stay", true);
  // the limit the orbit creeps to and never reaches: a muted dot at 0,5 with its number over it
  const [lx, ly] = second.plane.toStage([CREEP_LIMIT, 0]);
  s.dot(lx, ly, { tone: "muted", size: ORBIT_DOT - 1, trail: 0 });
  s.num(lx + nameGap(s), ly + heightOf(s, "number") / 2 + 0.8 * nameGap(s), CREEP_LIMIT, { digits: 2, tone: "muted", align: "left" });
  row(s, boxOf(s, ROW_C), CREEPING.slice(1));
  const cp = cPlane(s, boxOf(s, PLANE_B));
  marks(s, cp, [PASSES[1]], [FAILS], 1.2);
  return [...first.dots, ...second.dots, cp.axes];
}

// --- step 4, colour: three points outside the set, each with the number of steps it took and the colour that number gives ---

const CELL = 1.2;
const COLOUR_PLANE: Where = { wide: [3, 62, 14, 94], narrow: [2, 98, 14, 66] };
const COLOUR_SIDE: Where = { wide: [66, 98, 14, 90], narrow: [4, 96, 70, 99] };

function colour(s: Sheet): string[] {
  const plane = cPlane(s, boxOf(s, COLOUR_PLANE));
  const [num, gap, lab] = [heightOf(s, "number"), nameGap(s), heightOf(s, "label")];
  const side = boxOf(s, COLOUR_SIDE);
  // the set of the next step is worked out while this one is on the screen
  s.need(SET_RASTER.data);
  // the scale of the palette over the side panel, named, with a tick under it at the share each of the three points takes and the number of steps it took
  s.label("steps.name", side.x0, side.y1 - lab / 2, { tone: "ink", align: "left" });
  const bar: Box = { x0: side.x0, y0: side.y1 - lab - gap - 0.6 * num - gap, x1: side.x1, y1: side.y1 - lab - gap };
  s.own("scale", SCALE_ITEM, propsOf(bar));
  const cells = COLOUR_POINTS.map((c, k) => {
    const steps = escapeSteps(c) ?? 0;
    const share = paletteShare(c);
    const [x, y] = plane.toStage(c);
    const cell = s.own(`cell${k}`, cellOf(share), { x0: x - CELL, y0: y - CELL, x1: x + CELL, y1: y + CELL });
    s.num(x, y + CELL + gap + num / 2, steps, { whole: true, tone: "ink" });
    // the tick on the scale where the colour of the point stands
    const tx = bar.x0 + clamp01(share) * (bar.x1 - bar.x0);
    s.seg(tx, bar.y0 - 1.5 * gap, tx, bar.y0, { tone: "ink" });
    return cell;
  });
  return [plane.axes, ...cells];
}

// --- steps 5 and 6, scan and set: the set drawn row by row, and its name ---

function scan(s: Sheet): string[] {
  const plane = cPlane(s, boxOf(s, FULL));
  const layer = setLayer(s, plane.box, { reveal: 0 });
  // the button sets the act to 1, and the colouring goes down the rows by itself: a value of the layer moves at a bounded rate, so the rows take their time on every machine
  s.act("scan", (v) => ({ [layer]: { reveal: v * SET_ROWS } }));
  const [lab, gap, num] = [heightOf(s, "label"), nameGap(s), heightOf(s, "number")];
  const side = boxOf(s, SIDE);
  // the counter stands in the side panel, and on a phone in a line over the plane under the name of the plane
  const [x, y] = s.narrow ? [plane.box.x0, plane.box.y1 + 3 * gap + lab + num / 2] : [side.x0, side.y1 - lab / 2];
  s.label("scan.count", x, y, { tone: "muted", align: "left" });
  const count = s.num(x + widthOf(s, s.book.word("scan.count"), "label") + 2 * gap, y, 0, { whole: true, tone: "ink", align: "left", solo: true });
  s.link(count, "value", (read) => Math.round(read.value(layer, "reveal")) * SET_COLS);
  return [plane.axes, layer];
}

function set(s: Sheet): string[] {
  const plane = cPlane(s, boxOf(s, FULL_SET), { named: false, axes: C_AXES });
  const layer = setLayer(s, plane.box);
  marks(s, plane, PASSES, [FAILS]);
  s.label("set.name", plane.box.x0, plane.box.y1 + nameGap(s) + heightOf(s, "label") / 2, { tone: "ink", align: "left" });
  return [plane.axes, layer];
}

// --- steps 7 and 8, heart and disc: a part of the set, the point c dragged inside it, and the orbit of zero for that c ---

/** the plane with the set and the part outlined, a point to drag, and the small plane with the orbit */
function part(s: Sheet, name: string, line: readonly C[], from: C, acts: { x: string; y: string }, word: string): { plane: Plane; heroes: string[] } {
  const plane = cPlane(s, boxOf(s, PART));
  const layer = setLayer(s, plane.box);
  const outline = s.own(name, outlineOf(line, C_AXES, ROLE_TONES.two, 2), propsOf(plane.box));
  const c = grabOn(s, plane, C_RANGE, from, acts);
  const pane = orbitPane(s, boxOf(s, PANE), Z_AXES, from, dotNumbers(plane, C_AXES, c.dot), { path: PATH_STEPS, cycle: true });
  const area = boxOf(s, PANE_NAME);
  paneName(s, pane.plane);
  s.label(word, area.x0, area.y1 - heightOf(s, "label") / 2, { tone: "ink", align: "left" });
  return { plane, heroes: [plane.axes, layer, outline, c.dot, ...pane.cycle] };
}

function heart(s: Sheet): string[] {
  return part(s, "outline_heart", heartEdge(), [ACT_RANGE.heartRe.start, ACT_RANGE.heartIm.start], { x: "heartRe", y: "heartIm" }, "one.point").heroes;
}

function disc(s: Sheet): string[] {
  const { plane, heroes } = part(s, "outline_disc", discEdge(), [ACT_RANGE.discRe.start, ACT_RANGE.discIm.start], { x: "discRe", y: "discIm" }, "cycle.two");
  // the centre and the radius of the circle: a dot at -1 (the number -1 of the axis under it names the centre), a segment of the length of the radius up from it, and the number of
  // the radius over the end of that segment, outside the circle
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const [cx, cy] = plane.toStage(DISC_CENTRE);
  const [, top] = plane.toStage([DISC_CENTRE[0], DISC_CENTRE[1] + DISC_RADIUS]);
  s.seg(cx, cy, cx, top, { tone: "ink", weight: 2 });
  s.dot(cx, cy, { tone: "ink", size: 3, trail: 0 });
  s.num(cx, top + gap + num / 2, DISC_RADIUS, { digits: 2, tone: "ink" });
  return heroes;
}

// --- step 9, buds: the buds with their numbers, one chosen by a press, and the cycle of its orbit as a polygon ---

// the side of a bud its number stands on, by the place of the bud, so the numbers of neighbouring buds and the ticks of the axes keep clear of each other: the buds of 3 to the left and
// a little toward the axis, the buds of 4 over and under, the buds of 5 up and out and down and out
const NUMBER_SIDE: [number, number][] = [[-1, -0.5], [-1, 0.5], [0.3, 1], [1, 0]];

/** the number of a bud stands outside it, on the side `NUMBER_SIDE` names */
function budNumber(s: Sheet, plane: Plane, i: number): string {
  const bud = BUDS[i];
  const [x, y] = plane.toStage(bud.centre);
  const [dx, dy] = NUMBER_SIDE[i];
  const length = Math.hypot(dx, dy);
  const scale = (plane.box.x1 - plane.box.x0) / (C_RANGE.xMax - C_RANGE.xMin);
  const num = heightOf(s, "number");
  // a number stands off its bud by the bud's radius, a gap and half its own size
  const reach = budRadius(bud) * scale + nameGap(s) + (dx === 0 ? num / 2 : 0.7 * num);
  return s.num(x + (dx / length) * reach, y + (dy / length) * reach, bud.period, { whole: true, tone: "ink" });
}

function buds(s: Sheet): string[] {
  const plane = cPlane(s, boxOf(s, PART));
  const layer = setLayer(s, plane.box);
  const outlines = BUDS.map((bud, i) => s.own(`outline_bud${i}`, outlineOf(budEdge(bud), C_AXES, ROLE_TONES.two, 2), propsOf(plane.box), { off: true }));
  BUDS.forEach((_, i) => budNumber(s, plane, i));
  const [x, y] = plane.toStage(BUDS[ACT_RANGE.bud.start].centre);
  const marker = s.dot(x, y, { tone: "ink", size: DOT, solo: true, trail: 0 });
  s.act("bud", (v) => ({
    [marker]: { x: plane.toStage(BUDS[Math.round(v)].centre)[0], y: plane.toStage(BUDS[Math.round(v)].centre)[1] },
    ...Object.fromEntries(outlines.map((name, i) => [name, { alpha: i === Math.round(v) ? 1 : 0 }])),
  }));
  const follow = dotNumbers(plane, C_AXES, marker);
  const pane = orbitPane(s, boxOf(s, PANE), Z_AXES, BUDS[ACT_RANGE.bud.start].centre, follow, { path: 0, cycle: true });
  paneName(s, pane.plane);
  const area = boxOf(s, PANE_NAME);
  const y1 = area.y1 - heightOf(s, "label") / 2;
  s.label("bud.choice", area.x0, y1, { tone: "ink", align: "left" });
  const count = s.num(area.x0 + widthOf(s, s.book.word("bud.choice"), "label") + 2 * nameGap(s), y1, BUDS[ACT_RANGE.bud.start].period, { whole: true, tone: "ink", align: "left", solo: true });
  s.link(count, "value", (read: Read<Items>) => cycleLength(follow(read)));
  return [plane.axes, layer, marker, ...pane.cycle];
}

// --- step 10, spokes: the top of a bud enlarged, the spokes that meet over it counted ---

const ZOOM: Where = { wide: [3, 62, 8, 94], narrow: [4, 96, 6, 82] };
const SPOKES: Where = { wide: [66, 98, 14, 90], narrow: [4, 96, 85, 99] };
const ZOOM_SIDE = 240;
const MOST_SPOKES = 5;
// the window of the enlargement is this many times the distance from the middle of the bud to where its spokes meet, and a spoke is drawn to this share of the window
const WINDOW_OVER_REACH = 2.4;
const SPOKE_REACH = 0.3;

const ZOOMS = ([3, 4, 5] as const).map((period) => {
  const antenna = antennaOf(period);
  const bud = BUDS.find((b) => b.period === period && b.up)!;
  const centre: C = [(antenna.tip[0] + bud.centre[0]) / 2, (antenna.tip[1] + bud.centre[1]) / 2];
  const width = WINDOW_OVER_REACH * Math.hypot(antenna.tip[0] - bud.centre[0], antenna.tip[1] - bud.centre[1]);
  const range = { xMin: centre[0] - width / 2, xMax: centre[0] + width / 2, yMin: centre[1] - width / 2, yMax: centre[1] + width / 2 };
  return { period, antenna, bud, width, range, raster: windowRaster(ZOOM_SIDE, { x: centre[0], y: centre[1], w: width }) };
});

function spokes(s: Sheet): string[] {
  const area = boxOf(s, ZOOM);
  const side = Math.min(area.x1 - area.x0, area.y1 - area.y0);
  const [cx, cy] = [(area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2];
  const box: Box = { x0: cx - side / 2, y0: cy - side / 2, x1: cx + side / 2, y1: cy + side / 2 };
  const layers = ZOOMS.map((z) => layerOver(s, box, z.raster, { off: true }));
  // the spokes of each bud, as the numbers 1 to its own number at the ends of the arms
  const numbers = Array.from({ length: MOST_SPOKES }, (_, k) => s.num(cx, cy, k + 1, { whole: true, tone: "ink", off: true, solo: true }));
  const at = (z: (typeof ZOOMS)[number], c: C): [number, number] => [box.x0 + ((c[0] - z.range.xMin) / z.width) * side, box.y0 + ((c[1] - z.range.yMin) / z.width) * side];
  const gap = nameGap(s) + heightOf(s, "number") * 0.7;
  s.act("spokes", (v) => {
    const z = ZOOMS.find((q) => q.period === Math.round(v)) ?? ZOOMS[0];
    const pose: Record<string, object> = {};
    layers.forEach((name, i) => (pose[name] = { alpha: ZOOMS[i] === z ? 1 : 0 }));
    numbers.forEach((name, k) => {
      const angle = z.antenna.spokes[k] ?? 0;
      const [tx, ty] = at(z, z.antenna.tip);
      const reach = SPOKE_REACH * side;
      pose[name] = { alpha: k < z.period ? 1 : 0, x: tx + Math.cos(angle) * (reach + gap), y: ty + Math.sin(angle) * (reach + gap) };
    });
    return pose;
  });
  const info = boxOf(s, SPOKES);
  const y1 = info.y1 - heightOf(s, "label") / 2;
  s.label("bud.choice", info.x0, y1, { tone: "ink", align: "left" });
  const count = s.num(info.x0 + widthOf(s, s.book.word("bud.choice"), "label") + 2 * nameGap(s), y1, ACT_RANGE.spokes.start, { whole: true, tone: "ink", align: "left", solo: true });
  s.act("spokes", (v) => ({ [count]: { value: Math.round(v) } }));
  return [...layers, ...numbers];
}

export const FIRST: Plan[] = [
  { id: "ask", layout: "pair", build: ask },
  { id: "stays", layout: "pair", build: stays },
  { id: "leaves", layout: "pair", build: leaves },
  { id: "colour", layout: "pair", build: colour },
  { id: "scan", layout: "pair", acts: ["scan"], build: scan },
  { id: "set", layout: "pair", build: set },
  { id: "heart", layout: "pair", acts: ["heartRe", "heartIm"], build: heart },
  { id: "disc", layout: "pair", acts: ["discRe", "discIm"], build: disc },
  { id: "buds", layout: "pair", acts: ["bud"], build: buds },
  { id: "spokes", layout: "pair", acts: ["spokes"], build: spokes },
];
