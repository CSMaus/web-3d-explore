import { ACT_RANGE } from "@/scenes/fractals/similarActs";
import { PER_LEVEL, fitFigure, heightOf, linesOf, modelFit, modelNote, nameGap, polygonOf, rulerOf, traceOf, widthOf } from "@/scenes/fractals/similarKit";
import type { PolygonProps } from "@/scenes/fractals/similarKit";
import { rowsOf } from "@/scenes/fractals/similarPanel";
import type { Row } from "@/scenes/fractals/similarPanel";
import { frameBox, graphEdge } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn, propsOf } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { toNumbers, toStage } from "@/scenes/stage/planeAxes";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { LINE_STEP } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { CIRCLE_LENGTH, RICHARDSON, RULERS_KM, SIDES, circlePoints, coastLens, coastOf, coastRuler, perimeterAt, polygonPerimeter, richardsonTrend } from "@/systems/similar";

/**
 * steps 1 to 6 of the page on self-similarity (coast, ruler, never, circle, smooth, rough): the length of a coast that depends on the ruler, the measures of Richardson,
 * the length of a circle that does not, and the part of a circle and of a coast seen through a frame of magnification. the picture of a coast is built from the walk of
 * the model coast of `src/systems/similar.ts`, the same at every opening of the page
 */

type Where = { wide: Frame; narrow: Frame };
const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);

// the room of the coast and of the panel of numbers beside it (under it on a phone), in percent of the field
const COAST_AREA: Where = { wide: [3, 66, 10, 90], narrow: [4, 96, 2, 56] };
const PANEL_AREA: Where = { wide: [70, 98, 8, 92], narrow: [4, 96, 60, 99] };
// the weights of the lines: the coast, the ruler and its dots, a frame of magnification
const COAST_WEIGHT = 2;
const RULER_WEIGHT = 1.5;
const RULER_DOT = 3;
// the ruler of step 1 walks along the coast: it starts after the step has come in, and takes this long to go the whole way
const WALK_AT = ENTER_AFTER + 0.3;
const WALK_OVER = 3;
// an item that is drawn at least this opaque counts as shown by the counters that read it
const SHOWN = 0.5;
// a counter shows whole steps: a count a little short of a whole one still shows it
const WHOLE = 0.001;

const COAST = coastOf();
const COAST_ITEM = traceOf(COAST.pts, ROLE_TONES.one, COAST_WEIGHT);
const RULER_ITEMS = RULERS_KM.map((km) => rulerOf(coastRuler(km).marks, ROLE_TONES.two, RULER_WEIGHT, RULER_DOT));
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** the model coast, whole, in the box of its area; it is the same item on every step that names it, so it stays where it stands */
function coastIn(s: Sheet): { box: Box; line: string } {
  const box = modelFit(s, boxOf(s, COAST_AREA), COAST.aspect);
  modelNote(s, box);
  return { box, line: s.use("coast_line", COAST_ITEM, { ...propsOf(box), vx: 0.5, vy: COAST.aspect / 2, vw: 1 }) };
}

// --- step 1, coast ---

function coast(s: Sheet): string[] {
  const { box, line } = coastIn(s);
  const walked = coastRuler(RULERS_KM[0]);
  const walker = s.own("ruler200", RULER_ITEMS[0], { ...propsOf(box), shown: 0 });
  s.cue(walker, "shown", walked.steps, WALK_AT, WALK_OVER);
  const steps = (read: Read<Items>): number => Math.floor(read.value(walker, "shown") + WHOLE);
  const rows: Row[] = [
    { head: "ruler.choice", kind: "number", start: RULERS_KM[0], follow: () => RULERS_KM[0], whole: true },
    { head: "ruler.steps", kind: "number", start: 0, follow: steps, whole: true },
    { head: "coast.length", kind: "number", start: 0, follow: (read) => steps(read) * RULERS_KM[0], whole: true },
  ];
  rowsOf(s, boxOf(s, PANEL_AREA), rows);
  return [line, walker];
}

// --- step 2, ruler ---

function ruler(s: Sheet): string[] {
  const { box, line } = coastIn(s);
  const names = RULER_ITEMS.map((item, k) => s.own(`ruler${RULERS_KM[k]}`, item, { ...propsOf(box), shown: coastRuler(RULERS_KM[k]).steps }, { off: true }));
  // the switch brings the rulers in from the longest: the one chosen is a main item and the longer ones before it stand back
  s.act("ruler", (v) => Object.fromEntries(names.map((name, k) => [name, { alpha: clamp01(v - k + 1), side: clamp01(v - k) }])));
  const chosen = (read: Read<Items>): number => names.reduce((k, name, i) => (read.alpha(name) >= SHOWN ? i : k), 0);
  const steps = (read: Read<Items>): number => coastRuler(RULERS_KM[chosen(read)]).steps;
  const rows: Row[] = [
    { head: "ruler.choice", kind: "number", start: RULERS_KM[ACT_RANGE.ruler.start], follow: (read) => RULERS_KM[chosen(read)], whole: true },
    { head: "ruler.steps", kind: "number", start: coastRuler(RULERS_KM[ACT_RANGE.ruler.start]).steps, follow: steps, whole: true },
    { head: "coast.length", kind: "number", start: 0, follow: (read) => steps(read) * RULERS_KM[chosen(read)], whole: true },
  ];
  rowsOf(s, boxOf(s, PANEL_AREA), rows);
  return [line, ...names];
}

// --- step 3, never ---

// the frame of the graph of the measures, in percent: the whole width, less the room the four-digit numbers of its side keep
const MEASURE_GRAPH: Where = { wide: [10, 98, 10, 88], narrow: [9, 96, 1.5, 98] };
// the graph of the measures: the ruler along the bottom up to 200 km, the length of the coast up the side
const MEASURES: AxesSpec = { xMin: 0, xMax: 200, yMin: 0, yMax: 6000, xTicks: [50, 100, 150, 200], yTicks: [2000, 4000, 6000] };
// the dashed line goes on from the shortest measure to this ruler, in kilometres, in this many dashes
const TREND_TO = 10;
const DASHES = 12;
// where the note of the source stands in the plot, as shares of its width and height, and the lines of the note on each stage
const NOTE_AT = { x: 0.68, y: 0.78 };
const NOTE_ROWS = { wide: 2, narrow: 3 };

const MEASURE_POINTS: Point[] = RICHARDSON.map((m): Point => [m.ruler, m.length]);
const trend = richardsonTrend();
// the dashes go on from the last measure along the power law through the three: each is a piece of the line, and the next piece starts after a gap
const TREND_DASHES: Point[][] = Array.from({ length: DASHES }, (_, i): Point[] => {
  const last = RICHARDSON[RICHARDSON.length - 1];
  const at = (k: number): Point => {
    const reach = last.ruler + (TREND_TO - last.ruler) * (k / (2 * DASHES));
    return [reach, (last.length * trend.at(reach)) / trend.at(last.ruler)];
  };
  return [at(2 * i), at(2 * i + 1)];
});
const MEASURE_LINE = linesOf(MEASURES, [MEASURE_POINTS], ROLE_TONES.one, 2);
const TREND_LINE = linesOf(MEASURES, TREND_DASHES, ROLE_TONES.one, 1);

function never(s: Sheet): string[] {
  const box = frameBox(s.narrow, s.narrow ? MEASURE_GRAPH.narrow : MEASURE_GRAPH.wide, graphEdge(s.narrow));
  const axes = s.graph(box, MEASURES, { vertical: "coast.length", time: "axis.ruler" });
  const joined = s.own("measures", MEASURE_LINE, propsOf(box));
  s.own("trend", TREND_LINE, propsOf(box));
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const dots = RICHARDSON.map((m) => {
    const [x, y] = mapIn(box, MEASURES, m.ruler, m.length);
    const dot = s.dot(x, y, { tone: "one" });
    // each number stands down and to the left of its dot, where the line, which goes up to the left and down to the right of it, is not
    s.num(x - gap, y - num / 2 - gap, m.length, { whole: true, align: "right", tone: "ink" });
    return dot;
  });
  // the note stands low in the plot, under the line; its first line is at the height asked for, so the whole text is centred half its lines lower
  const [w, h] = [box.x1 - box.x0, box.y1 - box.y0];
  const rows = s.narrow ? NOTE_ROWS.narrow : NOTE_ROWS.wide;
  const first = box.y0 + NOTE_AT.y * h + ((rows - 1) / 2) * heightOf(s, "label") * LINE_STEP;
  s.caption("richardson.note", box.x0 + NOTE_AT.x * w, first, rows);
  return [axes, joined, ...dots];
}

// --- step 4, circle ---

// the circle and the number of its polygon on a wide stage and on a phone, in percent; the counter, and the graph of the perimeter beside it
const CIRCLE_AREA: Where = { wide: [3, 40, 8, 92], narrow: [24, 76, 1.5, 38] };
const PERIMETER_AREA: Where = { wide: [46, 98, 8, 28], narrow: [4, 96, 39, 48] };
const PERIMETER_GRAPH: Where = { wide: [46, 98, 30, 92], narrow: [4, 96, 50, 99] };
// the graph of the perimeter: the number of sides along the bottom, the perimeter up the side, from nothing to a little over the length of the circle
const SIDES_GRAPH: AxesSpec = { xMin: 0, xMax: 52, yMin: 0, yMax: 6.6, xTicks: [...SIDES], yTicks: [2, 4, 6] };
const CIRCLE_ITEM = traceOf(circlePoints(), ROLE_TONES.ink, 1.5);
const POLYGON_ITEM = polygonOf(ROLE_TONES.two, 2);

function circle(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, CIRCLE_AREA), 1);
  s.own("circle", CIRCLE_ITEM, { ...propsOf(box), vx: 0.5, vy: 0.5, vw: 1 });
  const polygon = s.own("polygon", POLYGON_ITEM, { x0: box.x0, y0: box.y0, x1: box.x1, lv: 0 } satisfies Record<PolygonProps, number>);
  s.act("circle", (v) => ({ [polygon]: { lv: v * PER_LEVEL } }));
  const level = (read: Read<Items>): number => read.value(polygon, "lv") / PER_LEVEL;
  rowsOf(s, boxOf(s, PERIMETER_AREA), [{ head: "perimeter.name", kind: "number", start: polygonPerimeter(SIDES[0]), follow: (read) => perimeterAt(level(read)), digits: 2 }]);
  // the graph of the perimeter against the number of sides: a dot for each polygon, coming in as the sides are doubled, and the level of the circle's length
  const plot = frameBox(s.narrow, s.narrow ? PERIMETER_GRAPH.narrow : PERIMETER_GRAPH.wide, graphEdge(s.narrow));
  s.graph(plot, SIDES_GRAPH);
  const [left, right] = [mapIn(plot, SIDES_GRAPH, 0, CIRCLE_LENGTH), mapIn(plot, SIDES_GRAPH, SIDES_GRAPH.xMax, CIRCLE_LENGTH)];
  s.seg(left[0], left[1], right[0], right[1], { tone: "muted" });
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const top = Math.max(left[1], right[1]) + num / 2 + gap;
  s.num(right[0] - widthOf(s, "6.28", "number") / 2 - gap, top, CIRCLE_LENGTH, { digits: 2, tone: "ink" });
  const dots = SIDES.map((sides) => {
    const [x, y] = mapIn(plot, SIDES_GRAPH, sides, polygonPerimeter(sides));
    return s.dot(x, y, { tone: "two", off: true });
  });
  s.act("circle", (v) => Object.fromEntries(dots.map((dot, k) => [dot, { alpha: clamp01(v - k + 1) }])));
  return [polygon, ...dots];
}

// --- steps 5 and 6, smooth and rough: a part of a figure through a frame of magnification ---

// the figure on the left (above, on a phone) and its enlargement on the right (under), in percent
const FIGURE_AREA: Where = { wide: [3, 49, 8, 92], narrow: [4, 96, 1.5, 48] };
const ZOOM_AREA: Where = { wide: [53, 98, 8, 92], narrow: [4, 96, 52, 98.5] };
// the frame starts this wide, in the unit of the figure, and each enlargement halves it
const FRAME_START = 0.3;
const CIRCLE_LENS_ANGLE = (40 * Math.PI) / 180;
const CIRCLE_LENS: Point = [0.5 + 0.5 * Math.cos(CIRCLE_LENS_ANGLE), 0.5 + 0.5 * Math.sin(CIRCLE_LENS_ANGLE)];
const ZOOM_WEIGHT = 2;
const CIRCLE_ZOOM = traceOf(circlePoints(), ROLE_TONES.one, ZOOM_WEIGHT);
const COAST_ZOOM = traceOf(COAST.pts, ROLE_TONES.one, ZOOM_WEIGHT);

/** a figure with the frame of magnification on it, and the part of it in the frame enlarged beside it; the enlargement follows the drawn frame */
function framed(s: Sheet, figure: { aspect: number; item: typeof CIRCLE_ITEM; zoom: typeof CIRCLE_ZOOM; at: Point; name: string }, act: "smooth" | "rough"): string[] {
  const coastal = figure.name === "coast";
  const box = coastal ? modelFit(s, boxOf(s, FIGURE_AREA), figure.aspect) : fitFigure(boxOf(s, FIGURE_AREA), figure.aspect);
  if (coastal) modelNote(s, box);
  const target = boxOf(s, ZOOM_AREA);
  const spec: PlaneSpec = { xMin: 0, xMax: 1, yMin: 0, yMax: figure.aspect };
  const plane: Plane = { box, axes: "", toStage: (at) => toStage(box, spec, at), toNumbers: (at, keep) => toNumbers(box, spec, at, keep) };
  const shown = s.own(`${figure.name}_figure`, figure.item, { ...propsOf(box), vx: 0.5, vy: figure.aspect / 2, vw: 1 });
  const lens = s.lens(plane, spec, { x: figure.at[0], y: figure.at[1], w: FRAME_START }, { to: target });
  const zoomed = s.own(`${figure.name}_zoom`, figure.zoom, { ...propsOf(target), vx: figure.at[0], vy: figure.at[1], vw: FRAME_START });
  // the frame and the window of the enlargement are set by the same act, each in its own unit, so the two can never disagree; a link would read the frame of the wide stage on both
  const scale = box.x1 - box.x0;
  s.act(act, (v) => ({ [lens.frame]: { hw: ((FRAME_START / 2 ** v) / 2) * scale }, [zoomed]: { vw: FRAME_START / 2 ** v } }));
  return [shown, zoomed, lens.frame];
}

function smooth(s: Sheet): string[] {
  return framed(s, { aspect: 1, item: CIRCLE_ITEM, zoom: CIRCLE_ZOOM, at: CIRCLE_LENS, name: "circle" }, "smooth");
}

function rough(s: Sheet): string[] {
  return framed(s, { aspect: COAST.aspect, item: COAST_ITEM, zoom: COAST_ZOOM, at: coastLens(), name: "coast" }, "rough");
}

export const MEASURE: Plan[] = [
  { id: "coast", layout: "pair", build: coast },
  { id: "ruler", layout: "pair", acts: ["ruler"], build: ruler },
  { id: "never", layout: "solo", build: never },
  { id: "circle", layout: "pair", acts: ["circle"], build: circle },
  { id: "smooth", layout: "pair", acts: ["smooth"], build: smooth },
  { id: "rough", layout: "pair", acts: ["rough"], build: rough },
];
