import { ACT_START } from "@/scenes/fractals/juliaActs";
import { C_AT, JULIA_SPEC, MOVING, PLANE_VIEW, cTex, planeEdge, figureLayer, grabOn, layerBox, numbersRead, orbitIn, orbitItem, ringMarks, stageRead } from "@/scenes/fractals/juliaKit";
import type { Box, Plan, Sheet, Tone } from "@/scenes/fractals/juliaSheet";
import { frameBox, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { fitFigure, heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { mapIn, propsOf } from "@/scenes/stage/parts";
import type { Mark } from "@/scenes/stage/place";
import type { Plane } from "@/scenes/stage/planeAxes";
import { lazyOf } from "@/scenes/stage/prepare";
import { splitEven } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import type { C } from "@/systems/escape";
import { cycleOf, edgeAlong, escapeStep, meetingPoint, orbitOf, preimagesOf } from "@/systems/escape";

/**
 * steps 1 to 10 of the page on Julia sets (ask, filled, zero, small, zoom, mirror, rabbit, inside, edge, two): the figure that the starting points make, for one c and
 * as c is moved, its boundary, its self-similarity, its symmetry, and what becomes of the points inside and at the edge. the figure is a layer under the items, worked
 * out a step ahead and painted with the palette of the site; the plane, the dragged point and the frame of magnification are the shared builder's
 */

type Where = { wide: Frame; narrow: Frame };
const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);
// the box of a plane in a frame: the frame less the room the names of the axes and the number of the unit take, so they stand inside the frame
const planeBox = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide, planeEdge(s.narrow));

// the plane of starts and the note beside it (under it on a phone), in percent of the field. the plane is a square: on a phone it takes nearly the whole width
const PLANE: Where = { wide: [3, 60, 6, 94], narrow: [4, 96, 1.5, 84] };
const NOTE: Where = { wide: [64, 98, 30, 70], narrow: [4, 96, 86, 99] };

// the words that name the two axes of every plane of the chapter
const AXIS_NAMES = { right: "axis.right", up: "axis.up" };

// the radians of a number of degrees
const radians = (degrees: number): number => (degrees * Math.PI) / 180;
const clampTo = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** the plane of starts with the figure for a number c laid under it as a layer; the plane gives its axes, the unit mark and the way between stage points and numbers */
function ground(s: Sheet, c: C, area: Where = PLANE): { plane: Plane; layer: string } {
  const plane = s.plane(planeBox(s, area), JULIA_SPEC, AXIS_NAMES);
  return { plane, layer: s.layer(layerBox(plane.box), figureLayer(c, { view: PLANE_VIEW })) };
}

/** a dot at a pair of numbers of a plane */
function dotAt(s: Sheet, plane: Plane, at: C, o: { tone?: Tone; size?: number; solo?: boolean } = {}): string {
  const [x, y] = plane.toStage(at);
  return s.dot(x, y, { ...o, ...(o.solo ? { trail: 0 } : {}) });
}

/**
 * what the plane keeps a label off: its two axes, the numbers of the unit marks, and the frame of the layer under it (the line round the figure). a label is put at the
 * free place nearest a point, and these are what the shared placer does not see
 */
function axesMarks(s: Sheet, plane: Plane): Mark[] {
  const [zx, zy] = plane.toStage([0, 0]);
  const [ux, uy] = plane.toStage([1, 1]);
  const [n, b] = [heightOf(s, "number"), plane.box];
  // the name of the horizontal axis at the right end, with room round it: a name of the figure keeps off it as well as off the line of the frame
  const reach = widthOf(s, s.book.word("axis.right"), "label") * 1.2 + 4 * nameGap(s);
  const nameRoom: Mark = { box: { x0: b.x1 - reach, y0: zy, x1: b.x1, y1: zy + 2 * heightOf(s, "label") + nameGap(s) } };
  return [
    nameRoom,
    { pts: [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0]], r: unitsOf(s.narrow, 1) / 2 },
    { pts: [[b.x0, zy], [b.x1, zy]], r: 0.3 },
    { pts: [[zx, b.y0], [zx, b.y1]], r: 0.3 },
    { box: { x0: ux - n, y0: zy - 2.2 * n, x1: ux + n, y1: zy + 0.5 * n } },
    { box: { x0: zx - 2.2 * n, y0: uy - n, x1: zx + 2.2 * n, y1: uy + n } },
  ];
}

/**
 * the name of the figure's edge at a free place near a point of it: a long name is set in two lines on a phone, where one line would be wider than the room beside the
 * point, and it keeps clear of the axes. the place is the nearest the shared placer finds, so the name stands by its point and no line is drawn to it
 */
function named(s: Sheet, plane: Plane, id: string, at: C): string {
  const text = splitEven(s.book.word(id), s.narrow ? 2 : 1).join("\n");
  s.words.add(id);
  const [x, y] = s.room(text, plane.toStage(at), { avoid: axesMarks(s, plane) });
  return s.lit(x, y, text, { tone: "muted", align: "center" });
}

// --- step 1, ask ---

// the page of text and the figure beside it (under it on a phone)
const PAGE_AREA: Where = { wide: [4, 24, 12, 88], narrow: [16, 84, 1.5, 33] };
const SHAPE_AREA: Where = { wide: [52, 98, 6, 94], narrow: [4, 96, 41, 98.5] };
const PAGE_LINES = 9;

function ask(s: Sheet): string[] {
  const page = boxOf(s, PAGE_AREA);
  const shape = fitFigure(boxOf(s, SHAPE_AREA), 1);
  const sheet = s.frame(page.x0, page.y0, page.x1, page.y1, { tone: "muted" });
  // a page of text with no pictures: lines of the width of the page, the last one short
  const margin = 0.12 * Math.min(page.x1 - page.x0, page.y1 - page.y0);
  for (let k = 0; k < PAGE_LINES; k += 1) {
    const y = page.y1 - margin - (k * (page.y1 - page.y0 - 2 * margin)) / (PAGE_LINES - 1);
    s.seg(page.x0 + margin, y, k === PAGE_LINES - 1 ? page.x0 + (page.x1 - page.x0) * 0.55 : page.x1 - margin, y, { tone: "muted" });
  }
  s.layer(shape, figureLayer(C_AT.rabbit));
  const figure = s.frame(shape.x0, shape.y0, shape.x1, shape.y1, { tone: "muted" });
  const gap = 1.5;
  const [from, to]: [Point, Point] = s.narrow
    ? [[(page.x0 + page.x1) / 2, page.y0 - gap], [(shape.x0 + shape.x1) / 2, shape.y1 + gap]]
    : [[page.x1 + gap, (page.y0 + page.y1) / 2], [shape.x0 - gap, (shape.y0 + shape.y1) / 2]];
  s.arrow(from[0], from[1], to[0], to[1], { tone: "ink", weight: 1.5 });
  // the arrow is a custom item the placer does not see, so it is given as what the label keeps off
  s.free("years.note", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], { avoid: [{ pts: [from, to], r: 0.6 }] });
  return [sheet, figure];
}

// --- step 2, filled ---

// the angle of the ray, from the centre, along which the edge of the figure is marked, in degrees
const NAMED_EDGE = -35;

function filled(s: Sheet): string[] {
  const { plane } = ground(s, C_AT.crumpled);
  // three points with their names: one that stays, one that escapes, and one on the line between them. a name stands at the free place nearest its point, clear of the
  // axes and of the line round the figure
  dotAt(s, plane, [0.1, 0.3], { tone: "one" });
  s.free("stay.name", plane.toStage([0.1, 0.3]), { avoid: axesMarks(s, plane) });
  dotAt(s, plane, [-1.1, -1.0], { tone: "sky" });
  s.free("escape.name", plane.toStage([-1.1, -1.0]), { avoid: axesMarks(s, plane) });
  const rim = edgeAlong(C_AT.crumpled, radians(NAMED_EDGE));
  const mark = dotAt(s, plane, rim?.stays ?? [0, 0], { tone: "two" });
  named(s, plane, "julia.name", rim?.stays ?? [0, 0]);
  return [plane.axes, mark];
}

// --- step 3, zero ---

function zero(s: Sheet): string[] {
  const { plane } = ground(s, C_AT.circle);
  // the radius 1 on the axis: a segment from the centre to the unit mark
  const [x0, y0] = plane.toStage([0, 0]);
  const [x1, y1] = plane.toStage([1, 0]);
  s.seg(x0, y0, x1, y1, { tone: "two", weight: 2 });
  dotAt(s, plane, [-0.4, 0.35], { tone: "one" });
  s.free("stay.name", plane.toStage([-0.4, 0.35]), { avoid: axesMarks(s, plane) });
  const rim: C = [Math.cos(radians(NAMED_EDGE)), Math.sin(radians(NAMED_EDGE))];
  const circle = dotAt(s, plane, rim, { tone: "two" });
  named(s, plane, "julia.name", rim);
  return [plane.axes, circle];
}

// --- step 4, small ---

/** the number c the slider ends at; the figure is drawn for c a share `shift` of the way from 0 to it */
const SMALL_END: C = C_AT.crumpled;
const smallC = (shift: number): C => [SMALL_END[0] * shift, SMALL_END[1] * shift];
const WHOLE_WIDTH = JULIA_SPEC.xMax - JULIA_SPEC.xMin;

function small(s: Sheet): string[] {
  const plane = s.plane(planeBox(s, PLANE), JULIA_SPEC, AXIS_NAMES);
  const start = smallC(ACT_START.shift);
  const view = { vx: PLANE_VIEW.x, vy: PLANE_VIEW.y, vw: PLANE_VIEW.w };
  const inner = propsOf(layerBox(plane.box));
  const figure = s.own("moving", MOVING.item, { ...inner, cre: start[0], cim: start[1], ...view });
  // the sharp figure for the start is worked out a step ahead; a figure that is moved is coarse while it moves and sharp when it stops
  s.need(lazyOf(() => MOVING.warm({ ...inner, cre: start[0], cim: start[1], ...view })));
  const mark = dotAt(s, plane, start, { tone: "two", size: 5, solo: true });
  s.tag(mark, "c", { tone: "ink" });
  s.act("shift", (v) => ({ [figure]: { cre: smallC(v)[0], cim: smallC(v)[1] }, [mark]: { x: plane.toStage(smallC(v))[0], y: plane.toStage(smallC(v))[1] } }));
  // the number c as a record that follows the drawn point, so it can never disagree with the picture
  const note = boxOf(s, NOTE);
  s.record((v) => cTex(smallC(v)), ACT_START.shift, (read) => numbersRead(read, plane.axes, JULIA_SPEC, mark)[0] / SMALL_END[0], (note.x0 + note.x1) / 2, (note.y0 + note.y1) / 2, { chars: 17 });
  return [plane.axes, mark];
}

// --- step 5, zoom ---

// on a phone the plane takes the whole width, as the name of the horizontal axis at its right end needs it wide enough to keep clear of the vertical axis; the enlargement
// stands under it at the right, and the counter at its left
const FIGURE_AREA: Where = { wide: [3, 58, 6, 94], narrow: [4, 96, 1, 57] };
const ZOOM_AREA: Where = { wide: [62, 98, 14, 92], narrow: [34, 98, 59, 99] };
const COUNT_AREA: Where = { wide: [62, 98, 3, 11], narrow: [2, 32, 60, 70] };
// the frame starts this wide, in numbers, on the edge at this angle, and each enlargement halves it
const ZOOM_START = 0.5;
const ZOOM_ANGLE = 215;

function zoom(s: Sheet): string[] {
  const c = C_AT.crumpled;
  const { plane } = ground(s, c, FIGURE_AREA);
  const target = boxOf(s, ZOOM_AREA);
  const at = edgeAlong(c, radians(ZOOM_ANGLE))?.stays ?? [1, 0];
  const lens = s.lens(plane, JULIA_SPEC, { x: at[0], y: at[1], w: ZOOM_START }, { to: target });
  const view = { cre: c[0], cim: c[1], vx: at[0], vy: at[1], vw: ZOOM_START };
  const enlarged = s.own("zoom_view", MOVING.item, { ...propsOf(target), ...view });
  s.need(lazyOf(() => MOVING.warm({ ...propsOf(target), ...view })));
  // the frame and the window of the enlargement are set by the same act, each in its own unit, so the two can never disagree
  const scale = (plane.box.x1 - plane.box.x0) / WHOLE_WIDTH;
  s.act("zoom", (v) => ({ [lens.frame]: { hw: (ZOOM_START / 2 ** v / 2) * scale }, [enlarged]: { vw: ZOOM_START / 2 ** v } }));
  const count = boxOf(s, COUNT_AREA);
  s.record((v) => `\\times ${Math.round(v)}`, 1, (read) => ZOOM_START / lens.view(read).w, (count.x0 + count.x1) / 2, (count.y0 + count.y1) / 2, { chars: 5 });
  return [plane.axes, lens.frame];
}

// --- step 6, mirror ---

const f = (z: C, c: C): C => [z[0] * z[0] - z[1] * z[1] + c[0], 2 * z[0] * z[1] + c[1]];
const MIRROR_C = C_AT.crumpled;

function mirror(s: Sheet): string[] {
  const { plane } = ground(s, MIRROR_C);
  const z0: C = [ACT_START.mirrorRe, ACT_START.mirrorIm];
  const grab = grabOn(s, plane, JULIA_SPEC, z0, { x: "mirrorRe", y: "mirrorIm" });
  const [px, py] = plane.toStage(z0);
  const [qx, qy] = plane.toStage([-z0[0], -z0[1]]);
  const [rx, ry] = plane.toStage(f(z0, MIRROR_C));
  // the second start, -z, and the line through the centre that joins the two
  const second = s.dot(qx, qy, { tone: "sky", solo: true, trail: 0, size: 5 });
  const through = s.seg(px, py, qx, qy, { tone: "muted", solo: true });
  const across = (v: number): number => mapIn(plane.box, JULIA_SPEC, clampTo(v, JULIA_SPEC.xMin, JULIA_SPEC.xMax), 0)[0];
  const up = (v: number): number => mapIn(plane.box, JULIA_SPEC, 0, clampTo(v, JULIA_SPEC.yMin, JULIA_SPEC.yMax))[1];
  s.act("mirrorRe", (v) => ({ [second]: { x: across(-v) }, [through]: { x0: across(v), x1: across(-v) } }));
  s.act("mirrorIm", (v) => ({ [second]: { y: up(-v) }, [through]: { y0: up(v), y1: up(-v) } }));
  // the first step of both: one point, the same for z and -z. the arrows and the point follow the drawn starts through links
  const step = s.dot(rx, ry, { tone: "ink", solo: true, trail: 0, size: 5 });
  const first = s.arrow(px, py, rx, ry, { tone: "one", weight: 2, solo: true });
  const other = s.arrow(qx, qy, rx, ry, { tone: "sky", weight: 1, solo: true });
  const landing = (read: Read<Items>): C => f(numbersRead(read, plane.axes, JULIA_SPEC, grab.dot), MIRROR_C);
  s.link(step, "x", (read) => stageRead(read, plane.axes, JULIA_SPEC, landing(read))[0]);
  s.link(step, "y", (read) => stageRead(read, plane.axes, JULIA_SPEC, landing(read))[1]);
  for (const [arrow, from] of [[first, grab.dot], [other, second]] as const) {
    s.link(arrow, "x0", (read) => read.value(from, "x"));
    s.link(arrow, "y0", (read) => read.value(from, "y"));
    s.link(arrow, "x1", (read) => stageRead(read, plane.axes, JULIA_SPEC, landing(read))[0]);
    s.link(arrow, "y1", (read) => stageRead(read, plane.axes, JULIA_SPEC, landing(read))[1]);
  }
  // each name keeps to its own side of its point, so the three never meet: z above and to the left, -z to the left and below, the point of the first step above it
  s.tag(grab.dot, "z", { tone: "ink", sides: ["left above", "above", "left"] });
  s.tag(second, "−z", { tone: "ink", sides: ["left", "left below", "below"] });
  s.tag(step, "z² + c", { tone: "ink", sides: ["above", "left above", "right above"] });
  return [plane.axes, grab.dot, second, step];
}

// --- step 7, rabbit ---

// the generations of the points that the meeting point goes back to, drawn smaller than it
const MEETING_BACK = 2;

function rabbit(s: Sheet): string[] {
  const c = C_AT.rabbit;
  const { plane } = ground(s, c);
  // the point where the three lobes meet is the fixed point of the step the figure turns round; the points that the step takes to it are such meeting points too
  for (const level of preimagesOf(meetingPoint(c), c, MEETING_BACK)) for (const at of level) dotAt(s, plane, at, { tone: "two", size: 3 });
  const main = dotAt(s, plane, meetingPoint(c), { tone: "two", size: 6 });
  return [plane.axes, main];
}

// --- step 8, inside ---

// the points of an orbit that are drawn
const ORBIT_POINTS = 40;

/** an orbit that follows the start a dragged point holds, for the number c of the step */
function orbitOfDot(s: Sheet, plane: Plane, dot: string, c: C, tone: "ink" | "sky"): string {
  const orbit = s.own(`orbit_${tone}`, orbitItem(JULIA_SPEC, ORBIT_POINTS, tone), { ...propsOf(plane.box), zx: 0, zy: 0, cre: c[0], cim: c[1] }, { solo: true });
  s.link(orbit, "zx", (read) => numbersRead(read, plane.axes, JULIA_SPEC, dot)[0]);
  s.link(orbit, "zy", (read) => numbersRead(read, plane.axes, JULIA_SPEC, dot)[1]);
  return orbit;
}

/** the cycle the interior of the figure comes to, marked: a dot on each of its points and the name of the cycle at a free place near them */
function cycleMarks(s: Sheet, plane: Plane, cycle: C[], name: string, start: C, c: C): string[] {
  const dots = cycle.map((at) => dotAt(s, plane, at, { tone: "two", size: 5 }));
  const mid: C = [cycle.reduce((a, p) => a + p[0], 0) / cycle.length, cycle.reduce((a, p) => a + p[1], 0) / cycle.length];
  // the name keeps off the axes and off the orbit of the start the step begins with
  const path: Mark = { pts: orbitOf(start, c, ORBIT_POINTS).map((at) => plane.toStage(at)), r: 0.6 };
  s.free(name, plane.toStage(mid), { avoid: [...axesMarks(s, plane), path, ...ringMarks(s, plane.toStage(start))] });
  return dots;
}

function inside(s: Sheet): string[] {
  const c = C_AT.rabbit;
  const { plane } = ground(s, c);
  const z0: C = [ACT_START.insideRe, ACT_START.insideIm];
  const grab = grabOn(s, plane, JULIA_SPEC, z0, { x: "insideRe", y: "insideIm" });
  // the orbit is drawn under the dots of the cycle it comes to
  orbitOfDot(s, plane, grab.dot, c, "ink");
  cycleMarks(s, plane, cycleOf([0, 0], c) ?? [], "cycle.three", z0, c);
  return [plane.axes, grab.dot];
}

// --- step 9, edge ---

const PAIR_GAPS = [0.01, 0.005, 0.0025];
const PAIRS = new Map<string, { a: C; b: C; gap: number }>();

/** the two starts at the edge of the figure on the ray at this angle: one a little inside, one a little outside, as near as the edge lets both keep their outcome */
export function pairAt(c: C, degrees: number): { a: C; b: C; gap: number } {
  const key = `${c[0]},${c[1]}|${degrees}`;
  const known = PAIRS.get(key);
  if (known) return known;
  const edge = edgeAlong(c, radians(degrees));
  const [ux, uy] = [Math.cos(radians(degrees)), Math.sin(radians(degrees))];
  let made = { a: edge?.stays ?? ([0, 0] as C), b: edge?.escapes ?? ([0, 0] as C), gap: 0 };
  if (edge) {
    const [lo, hi] = [Math.hypot(...edge.stays), Math.hypot(...edge.escapes)];
    for (const d of PAIR_GAPS) {
      const [a, b]: [C, C] = [[(lo - d) * ux, (lo - d) * uy], [(hi + d) * ux, (hi + d) * uy]];
      if (escapeStep(a[0], a[1], c[0], c[1]) < 0 && escapeStep(b[0], b[1], c[0], c[1]) >= 0) {
        made = { a, b, gap: Math.hypot(a[0] - b[0], a[1] - b[1]) };
        break;
      }
    }
    if (made.gap === 0) made = { a: edge.stays, b: edge.escapes, gap: Math.hypot(edge.stays[0] - edge.escapes[0], edge.stays[1] - edge.escapes[1]) };
  }
  PAIRS.set(key, made);
  return made;
}

function edge(s: Sheet): string[] {
  const c = C_AT.rabbit;
  const { plane } = ground(s, c);
  const start = pairAt(c, ACT_START.edgeAt);
  const kept = dotAt(s, plane, start.a, { tone: "one", size: 4, solo: true });
  const gone = dotAt(s, plane, start.b, { tone: "sky", size: 4, solo: true });
  s.act("edgeAt", (v) => {
    const pair = pairAt(c, Math.round(v));
    return { [kept]: { x: plane.toStage(pair.a)[0], y: plane.toStage(pair.a)[1] }, [gone]: { x: plane.toStage(pair.b)[0], y: plane.toStage(pair.b)[1] } };
  });
  orbitOfDot(s, plane, kept, c, "ink");
  orbitOfDot(s, plane, gone, c, "sky");
  // each orbit is named by its outcome where it ends: the one that stays at the cycle it comes to, the one that escapes where it leaves the plane. the names keep off the
  // axes and off the two orbits of the start of the step
  const [keptPath, gonePath] = [start.a, start.b].map((at) => orbitIn(JULIA_SPEC, at, c, ORBIT_POINTS));
  const keep = [...axesMarks(s, plane), ...[keptPath, gonePath].map((path): Mark => ({ pts: path.map((at) => plane.toStage(at)), r: 0.6 }))];
  const cycle = cycleOf([0, 0], c) ?? [[0, 0] as C];
  const centre: C = [cycle.reduce((a, p) => a + p[0], 0) / cycle.length, cycle.reduce((a, p) => a + p[1], 0) / cycle.length];
  s.free("fate.stay", plane.toStage(centre), { avoid: keep, tone: "ink" });
  const leaves = (v: number): Point => plane.toStage(orbitIn(JULIA_SPEC, pairAt(c, Math.round(v)).b, c, ORBIT_POINTS).at(-1) ?? [0, 0]);
  const outcome = s.free("fate.escape", leaves(ACT_START.edgeAt), { avoid: keep, tone: "ink" });
  // the name of the escape stands where the orbit leaves, however the pair is moved
  const [from, here] = [leaves(ACT_START.edgeAt), [Number(s.pose[outcome].x), Number(s.pose[outcome].y)]];
  s.act("edgeAt", (v) => ({ [outcome]: { x: leaves(v)[0] + here[0] - from[0], y: leaves(v)[1] + here[1] - from[1] } }));
  // the distance between the two starts, as a record that follows the drawn dots
  const note = boxOf(s, NOTE);
  const apart = (read: Read<Items>): number => {
    const [a, b] = [numbersRead(read, plane.axes, JULIA_SPEC, kept), numbersRead(read, plane.axes, JULIA_SPEC, gone)];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  s.record((v) => `\\Delta z = ${v.toFixed(3)}`, start.gap, apart, (note.x0 + note.x1) / 2, (note.y0 + note.y1) / 2, { chars: 12 });
  return [plane.axes, kept, gone];
}

// --- step 10, two ---

function two(s: Sheet): string[] {
  const c = C_AT.two;
  const { plane } = ground(s, c);
  const z0: C = [ACT_START.twoRe, ACT_START.twoIm];
  const grab = grabOn(s, plane, JULIA_SPEC, z0, { x: "twoRe", y: "twoIm" });
  orbitOfDot(s, plane, grab.dot, c, "ink");
  // the two points of the cycle, 0 and -1, marked on the axis with their numbers over it
  const cycle: C[] = [[0, 0], [-1, 0]];
  for (const at of cycle) dotAt(s, plane, at, { tone: "two", size: 5 });
  // the numbers stand at the free place nearest each point of the cycle: off the axes, the dots and the orbit of the start; the name of the cycle after them
  const path: Mark = { pts: orbitOf(z0, c, ORBIT_POINTS).map((at) => plane.toStage(at)), r: 0.6 };
  const keep = [...axesMarks(s, plane), path, ...ringMarks(s, plane.toStage(z0))];
  for (const at of cycle) {
    const [x, y] = s.room(String(at[0]), plane.toStage(at), { role: "number", avoid: keep });
    s.num(x, y, at[0], { whole: true, tone: "ink" });
  }
  const mid = plane.toStage([-0.5, 0]);
  s.free("cycle.two", mid, { avoid: keep });
  return [plane.axes, grab.dot];
}

export const FIRST: Plan[] = [
  { id: "ask", layout: "pair", build: ask },
  { id: "filled", layout: "solo", build: filled },
  { id: "zero", layout: "solo", build: zero },
  { id: "small", layout: "pair", acts: ["shift"], build: small },
  { id: "zoom", layout: "pair", acts: ["zoom"], build: zoom },
  { id: "mirror", layout: "solo", acts: ["mirrorRe", "mirrorIm"], build: mirror },
  { id: "rabbit", layout: "solo", build: rabbit },
  { id: "inside", layout: "solo", acts: ["insideRe", "insideIm"], build: inside },
  { id: "edge", layout: "pair", acts: ["edgeAt"], build: edge },
  { id: "two", layout: "solo", acts: ["twoRe", "twoIm"], build: two },
];
