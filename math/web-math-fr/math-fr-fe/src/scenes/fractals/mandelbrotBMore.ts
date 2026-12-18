import { circleOf } from "@/scenes/fractals/orbitKit";
import { fitFigure, numberLine } from "@/scenes/fractals/dimensionKit";
import { KOCH_ONE } from "@/scenes/fractals/dimensionBParts";
import { KOCH_HEIGHT } from "@/scenes/fractals/dimensionParts";
import { clusterLayerOf, layerAt, MAIN } from "@/scenes/fractals/dlaKit";
import { JULIA_SPEC, MOVING, grabOn } from "@/scenes/fractals/juliaKit";
import { JULIA_START } from "@/scenes/fractals/mandelbrotBActs";
import { DEEP_WINDOW, SPACE, boxIn, boxOf, squareIn, twinSquares, valuesPlane } from "@/scenes/fractals/mandelbrotBKit";
import type { Where } from "@/scenes/fractals/mandelbrotBKit";
import { ZOOM_PANES, enlargement } from "@/scenes/fractals/mandelbrotBZoom";
import { C_RANGE } from "@/scenes/fractals/mandelbrotActs";
import { C_AXES, SET_RASTER, dotNumbers, layerOver, outlineOf, setLayer } from "@/scenes/fractals/mandelbrotKit";
import type { Plan, Sheet } from "@/scenes/fractals/mandelbrotSheet";
import { numberOf } from "@/scenes/stage/items";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { propsOf } from "@/scenes/stage/parts";
import { LINE_STEP } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { splitEven } from "@/scenes/stage/sheet";
import { COUNTS } from "@/systems/aggregate";
import { isWhole } from "@/systems/juliaSets";
import { DEEP_VIEWS, DIMENSIONS, THREADS } from "@/systems/mandelbrotMap";
import type { Thread } from "@/systems/mandelbrotMap";

/**
 * steps 17 to 21 of the page on the Mandelbrot set (deep, julia, whole, dim, next): the enlargement at the gap between the heart and the circle, the set of Julia for the point c that is
 * dragged over the plane with the word that says whether it is one piece, the three small copies tied to the body by threads, the axis of dimension of chapter 2 with the boundary of the
 * set on the mark 2, and the formula of the whole figure with the axes of a space that has none yet. the parts the steps share are in `mandelbrotBKit.ts`, the enlargement in
 * `mandelbrotBZoom.ts`, the values the reader sets in `mandelbrotBActs.ts`
 */

// --- step 17, deep: the gap between the heart and the circle, enlarged eight times over ---

function deep(s: Sheet): string[] {
  return enlargement(s, { ...ZOOM_PANES, windowed: DEEP_WINDOW, views: DEEP_VIEWS, act: "deep", look: "deep_view" });
}

// --- step 18, julia: the point c over the set, and the set of Julia for it ---

// the plane with the point and the square of the figure beside it (under it on a phone), then the word that says what the figure is
const JULIA_PLANE: Where = { wide: [3, 50, 12, 88], narrow: [4, 96, 9, 50] };
const JULIA_FIGURE: Where = { wide: [54, 97, 12, 88], narrow: [4, 96, 53, 90] };
const JULIA_WORD: Where = { wide: [54, 97, 90, 99], narrow: [4, 96, 91, 99] };

/** the window of the figure of Julia: the whole plane of starts, as the figure of chapter 8 is drawn */
const FIGURE_VIEW = { vx: 0, vy: 0, vw: JULIA_SPEC.xMax - JULIA_SPEC.xMin };

/** the box of the figure on a stage given by its flag: the square it takes beside the plane, in one size with it */
const figureBox = (narrow: boolean) => twinSquares(boxIn(narrow, JULIA_PLANE), boxIn(narrow, JULIA_FIGURE))[1];

function julia(s: Sheet): string[] {
  const [boxA, boxB] = twinSquares(boxOf(s, JULIA_PLANE), boxOf(s, JULIA_FIGURE));
  const plane = valuesPlane(s, boxA);
  const layer = setLayer(s, plane.box);
  const c = grabOn(s, plane, C_RANGE, JULIA_START, { x: "juliaRe", y: "juliaIm" });
  const follow = dotNumbers(plane, C_AXES, c.dot);
  // the figure for the point, which follows the point through links: coarse while the point moves, sharp once it has stood still
  const figure = s.own("moving", MOVING.item, { ...propsOf(boxB), cre: JULIA_START[0], cim: JULIA_START[1], ...FIGURE_VIEW }, { solo: true });
  s.link(figure, "cre", (read) => follow(read)[0]);
  s.link(figure, "cim", (read) => follow(read)[1]);
  s.frame(boxB.x0, boxB.y0, boxB.x1, boxB.y1, { tone: "muted" });
  s.need(
    lazyOf(() =>
      [false, true].forEach((narrow) => MOVING.warm({ ...propsOf(figureBox(narrow)), cre: JULIA_START[0], cim: JULIA_START[1], ...FIGURE_VIEW })),
    ),
  );
  // the word: one piece where the figure is whole, dust where it has fallen apart; it is a number whose format is the word, so it is always that of the point as drawn
  const words = ["whole.name", "dust.name"].map((id) => {
    s.book.words.add(id);
    s.words.add(id);
    return s.book.word(id);
  });
  const at = boxOf(s, JULIA_WORD);
  const verdict = s.own("verdict", numberOf(ROLE_TONES.ink, "center", (v) => words[v > 0 ? 1 : 0]), { x: (at.x0 + at.x1) / 2, y: (at.y0 + at.y1) / 2, value: isWhole(JULIA_START) ? 0 : 1 }, { solo: true });
  s.link(verdict, "value", (read) => (isWhole(follow(read)) ? 0 : 1));
  return [plane.axes, c.dot, figure, layer];
}

// --- step 19, whole: the set with three small copies and the threads that tie them to it ---

const WHOLE: Where = { wide: [3, 62, 14, 94], narrow: [2, 98, 12, 99] };
// the side of the frame round a small copy, in numbers of the plane
const COPY_FRAME = 0.14;
// the thread of a copy is a thin line in the colour of a role, drawn over the set: the set is a fill, the thread a line
const THREAD_WEIGHT = 1;
const THREAD_ITEMS: Record<Thread["name"], ReturnType<typeof outlineOf>> = Object.fromEntries(THREADS.map((t) => [t.name, outlineOf(t.path, C_AXES, ROLE_TONES.two, THREAD_WEIGHT)])) as Record<Thread["name"], ReturnType<typeof outlineOf>>;

function whole(s: Sheet): string[] {
  const plane = valuesPlane(s, boxOf(s, WHOLE), { named: false, axes: C_AXES });
  const layer = setLayer(s, plane.box);
  const perUnit = (plane.box.x1 - plane.box.x0) / (C_RANGE.xMax - C_RANGE.xMin);
  const reach = (COPY_FRAME / 2) * perUnit;
  const frames = THREADS.map((t) => {
    const [x, y] = plane.toStage(t.copy);
    s.own(`thread_${t.name}`, THREAD_ITEMS[t.name], propsOf(plane.box));
    return s.frame(x - reach, y - reach, x + reach, y + reach, { tone: "two", weight: 1.5 });
  });
  s.label("set.name", plane.box.x0, plane.box.y1 + nameGap(s) + heightOf(s, "label") / 2, { tone: "ink", align: "left" });
  return [plane.axes, layer, ...frames];
}

// --- step 20, dim: the axis of dimension, with the boundary of the set on the mark 2 ---

// the four figures in equal frames over the line of dimension, each joined to its mark by a straight line, as on the axis of chapter 2
const DIM_FRAMES: Where = { wide: [6, 94, 11, 46], narrow: [6, 94, 16, 48] };
const DIM_LINE: Where = { wide: [8, 92, 72, 72], narrow: [8, 92, 60, 60] };
const DIM_TICKS = [DIMENSIONS.circle, DIMENSIONS.koch, DIMENSIONS.cluster, DIMENSIONS.boundary];
const FIGURE_IN_FRAME = 0.7;
const FRAME_AT = [1 / 8, 3 / 8, 5 / 8, 7 / 8];
const FRAME_SHARE = 0.2;
// the window of the cluster on its layer: the cells across, the same as the chapter on the body of the set takes for the same cluster
const CLUSTER_COLS = 111;
const CLUSTER_LAYER = clusterLayerOf({ cols: CLUSTER_COLS, data: MAIN });
// the widest a caption of the set may stand from the right edge of the field, in percent of its width
const EDGE_ROOM = 98;

function dim(s: Sheet): string[] {
  const area = boxOf(s, DIM_FRAMES);
  const place = boxOf(s, DIM_LINE);
  const line = numberLine(s, 1, 2, place.x0, place.x1, (place.y0 + place.y1) / 2, DIM_TICKS, { ink: [DIMENSIONS.boundary], named: "axis.dim" });
  const [w, cy] = [place.x1 - place.x0, (area.y0 + area.y1) / 2];
  const side = Math.min(w * FRAME_SHARE, area.y1 - area.y0);
  const inner = side * FIGURE_IN_FRAME;
  const [gap, lab] = [nameGap(s), heightOf(s, "label")];
  const centres = FRAME_AT.map((share) => place.x0 + w * share);
  centres.forEach((cx, i) => {
    s.frame(cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2, { tone: "muted" });
    s.seg(cx, cy - side / 2, line.at(DIM_TICKS[i]), line.y, { tone: "muted" });
  });
  const box = (k: number) => squareIn({ x0: centres[k] - inner / 2, y0: cy - inner / 2, x1: centres[k] + inner / 2, y1: cy + inner / 2 }, inner);
  const ring = s.own("dim_circle", circleOf(ROLE_TONES.one, 1.5), { cx: centres[0], cy, r: inner / 2 });
  const koch = s.own("koch_frame", KOCH_ONE, { x0: centres[1] - inner / 2, y0: cy - (KOCH_HEIGHT * inner) / 2, x1: centres[1] + inner / 2 });
  const cluster = layerAt(s, CLUSTER_LAYER, box(2), COUNTS.thousand);
  const boundary = layerOver(s, fitFigure(box(3), 1), SET_RASTER);
  // the name of the set stands over the last frame, in two lines on a phone, kept clear of the right edge of the field
  const rows = s.narrow ? 2 : 1;
  const text = s.book.word("set.name");
  const longest = Math.max(...splitEven(text, rows).map((l) => widthOf(s, l, "label")));
  const [x, y] = [Math.min(centres[3], EDGE_ROOM - longest / 2), cy + side / 2 + gap + lab / 2 + (rows - 1) * lab * LINE_STEP];
  s.caption("set.name", x, y, rows, { tone: "ink" });
  return [ring, koch, cluster, boundary];
}

// --- step 21, next: the formula of the whole figure, the set under it, and the axes of a space beside them ---

const NEXT_FORMULA: Where = { wide: [4, 50, 8, 28], narrow: [4, 96, 2, 20] };
const NEXT_SET: Where = { wide: [4, 50, 30, 96], narrow: [4, 96, 22, 62] };
const NEXT_SPACE: Where = { wide: [56, 96, 20, 90], narrow: [20, 80, 66, 97] };
// the text size of the formula, in pixels: larger than the main record, the main item of the step
const NEXT_PX = 48;
const NEXT_CHARS = 6;
// where the question mark stands in the box of the axes: a share of its width and height from its centre
const MARK_AT = [0.2, 0.25];

function next(s: Sheet): string[] {
  const at = boxOf(s, NEXT_FORMULA);
  const formula = s.formula(() => "z^{2}+c", (at.x0 + at.x1) / 2, (at.y0 + at.y1) / 2, { chars: NEXT_CHARS, px: NEXT_PX });
  const plane = valuesPlane(s, boxOf(s, NEXT_SET), { named: false });
  const layer = setLayer(s, plane.box);
  const room = boxOf(s, NEXT_SPACE);
  const size = Math.min(room.x1 - room.x0, room.y1 - room.y0);
  const [cx, cy] = [(room.x0 + room.x1) / 2, (room.y0 + room.y1) / 2];
  s.own("space_axes", SPACE, { cx, cy, size });
  s.lit(cx + MARK_AT[0] * size, cy + MARK_AT[1] * size, "?", { tone: "ink", align: "center", role: "main" });
  return [formula, plane.axes, layer];
}

export const MORE: Plan[] = [
  { id: "deep", layout: "pair", acts: ["deep"], build: deep },
  { id: "julia", layout: "pair", acts: ["juliaRe", "juliaIm"], build: julia },
  { id: "whole", layout: "pair", build: whole },
  { id: "dim", layout: "pair", build: dim },
  { id: "next", layout: "pair", build: next },
];
