import { LABEL_GAP, STARTS_AXES, TITLES, TWO_HOURS, chartOf, heightOf, strokeAt, widthOf } from "@/scenes/chaos/fieldKit";
import type { Chart } from "@/scenes/chaos/fieldKit";
import { sLine } from "@/scenes/kit";
import { titleSpots } from "@/scenes/stage/frames";
import { mapIn, propsOf } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { layOf } from "@/scenes/stage/sheet";
import type { Lay, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { HIGH, PALE_STARTS, START_AT, START_RANGE, dripSlope, slopeOf, solutionAt } from "@/systems/equation";
import type { Mark } from "@/scenes/stage/place";

/**
 * steps 8 and 9 of the page on the differential equation (field, starts): the short pieces the equation gives at every amount, laid in a grid over the graph
 * with the curve of the solution along them, and the curves from other starts, with the start the reader picks and its curve
 */

// the grid of pieces: its columns, and its rows, one for each whole amount from 1 to 10, the same on both stages; a phone shows every second column and every
// second row, which do not touch
const GRID = { cols: 12, rows: 10 };
// half the length of a piece, in stage units, on a wide stage and on a phone, and its weight
const STROKE_HALF = { wide: 1, narrow: 3 };
const STROKE_WEIGHT = 1;
// the curve of the solution from the start of 10, the weight of the curves of the step starts, and the samples a curve is drawn through
const fromTen = (t: number): number => solutionAt(HIGH, t);
const PALE_WEIGHT = 1;
const CURVE_WEIGHT = 2;
const SAMPLES = 40;
// the size of the dot that marks the start the reader picks on the amount axis
const MARK_SIZE = 5;

/** the curves of the pale starts, one function for each, so each is one look of the builder */
const PALE_FNS = PALE_STARTS.map((start) => (t: number): number => solutionAt(start, t));

/** a grid cell of pieces: its moment and amount, and whether a phone leaves it out */
type Cell = { t: number; v: number; hidden: boolean };

/** the cells of the grid over a graph, row by row from the bottom: the rows stand at the whole amounts, 5 among them */
function cellsOf(spec: Chart["spec"], narrow: boolean): Cell[] {
  const [xMin, xMax] = [spec.xMin ?? 0, spec.xMax];
  return Array.from({ length: GRID.cols * GRID.rows }, (_, k): Cell => {
    const [i, j] = [k % GRID.cols, Math.floor(k / GRID.cols)];
    return { t: xMin + ((i + 0.5) / GRID.cols) * (xMax - xMin), v: spec.yMin + j + 1, hidden: narrow && (i % 2 === 1 || j % 2 === 1) };
  });
}

type FieldProps = "x0" | "y0" | "x1" | "y1" | "mix";

/** the pieces of the field of the page over a graph: each is as steep as the equation says at its amount; `mix` turns the equation of the page, 0, into the one with the drip, 1 */
const strokeField: CustomItem<FieldProps> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "mix"],
  draw: ({ pen, st }: Ctx, p: Record<FieldProps, number>) => {
    for (const [from, to] of piecesOf(st.narrow, p)) sLine(pen, st, [from, to], ROLE_TONES.muted(), STROKE_WEIGHT);
  },
  marks: ({ st }: Ctx, p: Record<FieldProps, number>): Mark[] => piecesOf(st.narrow, p).map(([from, to]) => ({ pts: [from, to], r: half(st, STROKE_WEIGHT) })),
};

/** the ends of every piece shown of the grid, over the graph the pose gives */
function piecesOf(narrow: boolean, p: Record<FieldProps, number>): [[number, number], [number, number]][] {
  const c = chartOf({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 }, TWO_HOURS);
  const length = narrow ? STROKE_HALF.narrow : STROKE_HALF.wide;
  return cellsOf(TWO_HOURS, narrow)
    .filter((cell) => !cell.hidden)
    .map((cell) => strokeAt(c, cell.t, cell.v, (1 - p.mix) * slopeOf(cell.v) + p.mix * dripSlope(cell.v), length));
}

/** the field of pieces over a graph, as one item; `mix` is the switch of the drip (0 for the equation of the page) */
export function strokesOver(s: Sheet, c: Chart, o: { side?: number; mix?: number } = {}): string {
  const { mix = 0, ...base } = o;
  return s.own("strokes", strokeField, { ...propsOf(c.box), mix }, base);
}

// --- step 8, field ---

function field(s: Sheet): string[] {
  const c = chartOf(s.lay.chartF, TWO_HOURS);
  const axes = s.graph(c.box, TWO_HOURS, TITLES);
  strokesOver(s, c);
  const curve = s.curve(c.box, TWO_HOURS, fromTen, { tone: "one" });
  // the name of the field stands under the numbers of the time axis, at the left end, in the row of the title of that axis; on a phone that row is too short for the name
  // and the title together (the shared builder would pale them), so there the name stands in the free corner of the graph, at its top right end, over the curve
  // (a text stands centred on both stages, at the middle of the room it takes)
  const [label, room] = [heightOf(s, "label"), widthOf(s, s.book.word("field.name"), "label")];
  if (s.narrow) s.label("field.name", c.box.x1 - LABEL_GAP / 2 - room / 2, c.box.y1 - label / 2 - LABEL_GAP, { align: "center", tone: "ink" });
  else s.label("field.name", c.box.x0 + room / 2, c.box.y0 - titleSpots(s.narrow).down, { align: "center", tone: "ink" });
  return [axes, curve];
}

// --- step 9, starts ---

type Own = "x0" | "y0" | "x1" | "y1" | "start";

/** the points of the curve of the solution from a start, over a graph box */
const pointsOf = (p: Record<Own, number>) => Array.from({ length: SAMPLES + 1 }, (_, i) => mapIn(p, TWO_HOURS, (TWO_HOURS.xMax * i) / SAMPLES, solutionAt(p.start, (TWO_HOURS.xMax * i) / SAMPLES)));

/** the curve of the solution from the start of its pose: the start is a value an act can change, so the curve is one item for every start */
const startCurve: CustomItem<Own> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "start"],
  draw: ({ pen, st }: Ctx, p: Record<Own, number>) => sLine(pen, st, pointsOf(p), ROLE_TONES.one(), CURVE_WEIGHT),
  marks: ({ st }: Ctx, p: Record<Own, number>) => [{ pts: pointsOf(p), r: half(st, CURVE_WEIGHT) }],
};

/** the graph a reader drags the start on: the whole width of the field */
const startBox = (lay: Lay) => lay.chartF;

/** the amount a pointer height on the stage stands for, held to the range of the start and rounded to its step */
export function startAt(y: number, narrow: boolean): number {
  const [box, spec] = [startBox(layOf(narrow)), STARTS_AXES];
  const value = spec.yMin + ((y - box.y0) / (box.y1 - box.y0)) * (spec.yMax - spec.yMin);
  return Math.max(START_RANGE.min, Math.min(START_RANGE.max, Math.round(value / START_RANGE.step) * START_RANGE.step));
}

function starts(s: Sheet): string[] {
  const c = chartOf(startBox(s.lay), STARTS_AXES);
  const axes = s.graph(c.box, STARTS_AXES, TITLES);
  strokesOver(s, c, { side: 1 });
  // the curves of the other starts, each named by the number at the axis where it starts
  PALE_STARTS.forEach((_, k) => s.curve(c.box, STARTS_AXES, PALE_FNS[k], { tone: "muted", weight: PALE_WEIGHT }));
  const own = s.own("start", startCurve, { ...propsOf(c.box), start: START_AT });
  s.act("start", (value) => ({ [own]: { start: value } }));
  // the mark of the start on the amount axis follows the curve of the picture
  const frameOf = (read: Read<Items>) => ({ x0: read.value(own, "x0"), y0: read.value(own, "y0"), x1: read.value(own, "x1"), y1: read.value(own, "y1") });
  const mark = s.dot(c.box.x0, c.at(0, START_AT)[1], { tone: "ink", size: MARK_SIZE, trail: 0, solo: true });
  s.link(mark, "y", (read) => mapIn(frameOf(read), STARTS_AXES, 0, read.value(own, "start"))[1]);
  return [axes, own, mark];
}

export const FIELD: Plan[] = [
  { id: "field", layout: "pair", build: field },
  { id: "starts", layout: "pair", acts: ["start"], build: starts },
];

/** the value each act of these steps starts at */
export const FIELD_START: Record<string, number> = { start: START_AT };
