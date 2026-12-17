import { describe, expect, it } from "vitest";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { defineScene, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { TEXT_SIZES, frameBox, graphEdge, titleSpots, unitPx, unitsOf } from "@/scenes/stage/frames";
import type { AxesSpec } from "@/scenes/stage/parts";
import { texOf } from "@/scenes/stage/tex";
import { TEXT_PIXELS, sizeOf } from "@/scenes/stage/type";
import { stageOf } from "@/scenes/kit";
import { LINE_STEP, drawText, lineOf, roomOf } from "@/scenes/stage/place";
import { Book, Sheet, actsOf, layOf, splitEven, stepsOf } from "@/scenes/stage/sheet";
import type { Plan } from "@/scenes/stage/sheet";
import { layoutProblems, stubPen } from "@/test/stageCheck";

/**
 * the shared builder of the steps, on a scene of three steps that names every ready part: a graph, a curve, a point with its tangent, a field of strokes,
 * a path on a plane, a formula with a tie, a panel of numbers. the chapter writes no text size, colour or axis of its own
 */
const SPEC: AxesSpec = { xMax: 4, yMin: 0, yMax: 16, xTicks: [1, 2, 3], yTicks: [4, 8, 12] };
const PLANE: AxesSpec = { xMin: -2, xMax: 2, yMin: -2, yMax: 2, xTicks: [], yTicks: [] };
const square = (t: number) => t * t;
const WORDS: Record<string, string> = { way: "Way, m", time: "Time, s", sum: "Sum" };

const book = new Book((id) => WORDS[id] ?? `[${id}]`);

/** the three steps on one stage, as a chapter writes them: it names the parts, the builder places them */
function build(narrow: boolean) {
  const lay = layOf(narrow);
  const one = new Sheet("one", lay, 0, book);
  one.graph(lay.chart, SPEC, { vertical: "way", time: "time" });
  one.curve(lay.chart, SPEC, square);
  const point = one.tangent(lay.chart, SPEC, square, 2);

  const two = new Sheet("two", lay, 1, book);
  two.graph(lay.chart, PLANE, { vertical: "way", time: "time" });
  two.strokes(lay.chart, PLANE, (t, v) => t - v, { cols: 3, rows: 3 });
  const path = two.path(lay.chart, PLANE, [[-1, -1], [0, 0.5], [1, 1]]);

  const three = new Sheet("three", lay, 0, book);
  const [cx, top, low] = [(lay.full.x0 + lay.full.x1) / 2, lay.full.y1 - 8, lay.full.y1 - 24];
  const f = three.formula(() => texOf([["s = t^2"]]), cx, top, { chars: 8 });
  const note = three.lit(cx, low, "t = 2", { align: "center" });
  // the tie runs from under the formula to over the note, stopping a text height short of each
  const tie = three.tie(f, [cx, top - unitsOf(narrow, TEXT_SIZES.main)], note, [cx, low + unitsOf(narrow, 2 * TEXT_SIZES.label)], { tone: "two" });
  three.panel({ ...lay.full, y1: low - 8 }, [{ head: "sum", rows: [{ cells: () => ["1", "4"], tone: "one" }] }]);
  return { one, two, three, point, path, tie, f, lay };
}

const wide = build(false);
const narrow = build(true);

const sheets = (b: ReturnType<typeof build>) => [b.one, b.two, b.three];
const scene = defineScene({
  items: book.items,
  narrow: { w: 100, h: 100 },
  wide: { w: 100, h: 45.8 },
  camera: true,
  steps: sheets(wide).map((s, i) => ({
    id: s.id,
    pose: s.poseOf,
    cues: s.cues,
    narrow: sheets(narrow)[i].poseOf,
    narrowCues: sheets(narrow)[i].cues,
    needs: s.needs,
  })),
  links: book.links,
});

describe("The shared builder of the steps", () => {
  it("sets the text sizes of the agreement: label 16, number 18, main record 28, instrument reading 28, least 14", () => {
    expect(TEXT_PIXELS).toEqual({ label: 16, number: 18, main: 28, head: 16, reading: 28 });
    expect(TEXT_SIZES).toEqual({ main: 28, number: 18, label: 16, calc: 14 });
  });

  it("keeps one colour for each role of a picture", () => {
    expect(Object.keys(ROLE_TONES)).toEqual(["ink", "muted", "one", "two", "sky"]);
  });

  it("gives the wide and the narrow sheet of a step the same items in the same order", () => {
    sheets(wide).forEach((s, i) => expect(Object.keys(s.pose)).toEqual(Object.keys(sheets(narrow)[i].pose)));
  });

  it("asks the book for the words of the labels and keeps their ids", () => {
    expect([...book.words].sort()).toEqual(["sum", "time", "way"]);
    expect([...wide.one.words].sort()).toEqual(["time", "way"]);
    expect(Object.values(wide.one.pose).some((p) => p.text === "Way, m")).toBe(true);
  });

  it("draws the tangent along the slope of the curve and through its point", () => {
    const { lay } = wide;
    const state = settle(scene, { step: 0, values: {}, t: 0 });
    const line = valuesOf(state, wide.point.line);
    const dot = valuesOf(state, wide.point.dot);
    const [sx, sy] = [(lay.chart.x1 - lay.chart.x0) / SPEC.xMax, (lay.chart.y1 - lay.chart.y0) / (SPEC.yMax - SPEC.yMin)];
    // at t = 2 the way t squared has the slope 4
    expect((line.y1 - line.y0) / (line.x1 - line.x0)).toBeCloseTo((4 * sy) / sx, 6);
    expect((line.x0 + line.x1) / 2).toBeCloseTo(dot.x, 6);
    expect((line.y0 + line.y1) / 2).toBeCloseTo(dot.y, 6);
    expect(dot.x).toBeCloseTo(lay.chart.x0 + 2 * sx, 6);
  });

  it("draws a path over a plane that starts at the mapped first point and ends with a dot at the last", () => {
    const { lay } = wide;
    const state = settle(scene, { step: 1, values: {}, t: 0 });
    const first = valuesOf(state, wide.path.lines[0]);
    const dot = valuesOf(state, wide.path.dot);
    // the middle of the plane is the origin: x runs from -2 to 2
    expect(first.x0).toBeCloseTo(lay.chart.x0 + ((lay.chart.x1 - lay.chart.x0) * 1) / 4, 6);
    expect(dot.x).toBeCloseTo(lay.chart.x0 + ((lay.chart.x1 - lay.chart.x0) * 3) / 4, 6);
  });

  it("ties a formula to the item it stands for by their offsets", () => {
    const def = book.items[wide.tie] as { kind: string; from: string; to: string };
    expect(def.kind).toBe("tie");
    expect(book.items[def.from].kind).toBe("formula");
    expect(wide.three.pose[wide.tie].dx0).toBeCloseTo(0, 9);
    expect(wide.three.pose[wide.tie].dy0).toBeLessThan(0);
  });

  it("sets a formula's box from the pixels of its text on each stage", () => {
    expect(Number(wide.three.pose[wide.f].h)).toBeCloseTo(1.2 * unitsOf(false, TEXT_SIZES.main), 9);
    expect(Number(narrow.three.pose[narrow.f].h)).toBeCloseTo(1.2 * unitsOf(true, TEXT_SIZES.main), 9);
    expect(Number(wide.three.pose[wide.f].scale)).toBe(1);
  });

  it("lays the frames of the field out in stage units on both stages", () => {
    const whole = frameBox(false, [0, 100, 0, 100]);
    expect([whole.x0, whole.y0, whole.x1]).toEqual([0, 0, 100]);
    expect(whole.y1).toBeCloseTo(45.8, 1);
    expect(frameBox(true, [0, 100, 0, 100])).toEqual({ x0: 0, y0: 0, x1: 100, y1: 100 });
    expect(wide.lay.bands(3)).toHaveLength(3);
    expect(narrow.lay.chart.y1).toBeLessThanOrEqual(100);
  });

  it("makes a scene the engine accepts, whose settled steps overlap nothing and leave no field", () => {
    const state = settle(scene, { step: 0, values: {}, t: 0 });
    expect(readOf(scene, state).alpha(Object.keys(wide.one.pose)[0])).toBe(1);
    expect(layoutProblems(scene).filter((line) => line.includes("settled"))).toEqual([]);
  });
});

describe("The point a reader moves, built by the shared builder", () => {
  const moved = new Book((id) => WORDS[id] ?? `[${id}]`);
  const plans: Plan[] = [
    {
      id: "move",
      layout: "pair",
      acts: ["move"],
      build: (s) => {
        const axes = s.graph(s.lay.chart, SPEC, { vertical: "way", time: "time" });
        const curve = s.curve(s.lay.chart, SPEC, square);
        const point = s.moving(s.lay.chart, SPEC, square, axes, { act: "move", from: 2, sweep: true });
        // a number that follows the dot is read from the picture, through the moment of the dot
        const value = s.num(s.lay.side.x0 + 4, s.lay.side.y1 - 4, 4, { solo: true, unit: "m" });
        s.link(value, "value", (read) => square(point.moment(read)));
        return [axes, curve, point.dot, value];
      },
    },
    { id: "rest", layout: "pair", build: (s) => [s.graph(s.lay.chart, SPEC, { vertical: "way" })] },
  ];
  const steps = stepsOf(moved, plans);
  const point = defineScene({ items: moved.items, narrow: { w: 100, h: 100 }, wide: { w: 100, h: 45.8 }, camera: true, steps, acts: actsOf(moved, { move: 2 }), links: moved.links });
  const dotOf = Object.keys(point.items).filter((n) => n.startsWith("move_d_one"))[0];
  const lineOf = Object.keys(point.items).filter((n) => n.startsWith("move_s_two"))[0];
  const numberOf = Object.keys(point.items).filter((n) => n.startsWith("move_n_"))[0];
  const chart = layOf(false).chart;

  it("puts the dot where the value of the act says, on the curve, and keeps it between the ends of the graph", () => {
    const at = (value: number) => valuesOf(settle(point, { step: 0, values: { move: value }, t: 0 }), dotOf);
    const [sx, sy] = [(chart.x1 - chart.x0) / SPEC.xMax, (chart.y1 - chart.y0) / (SPEC.yMax - SPEC.yMin)];
    for (const t of [0, 1, 2, 3, 4]) {
      expect(at(t).x).toBeCloseTo(chart.x0 + t * sx, 6);
      expect(at(t).y).toBeCloseTo(chart.y0 + square(t) * sy, 6);
    }
    expect(at(9).x).toBeCloseTo(chart.x1, 6);
    expect(at(-3).x).toBeCloseTo(chart.x0, 6);
  });

  it("draws the tangent along the slope through the dot and cuts it where it would leave the graph", () => {
    const state = (value: number) => settle(point, { step: 0, values: { move: value }, t: 0 });
    const line = valuesOf(state(2), lineOf);
    const dot = valuesOf(state(2), dotOf);
    // at 2 the slope of the square is 4
    const [sx, sy] = [(chart.x1 - chart.x0) / SPEC.xMax, (chart.y1 - chart.y0) / (SPEC.yMax - SPEC.yMin)];
    expect((line.y1 - line.y0) / (line.x1 - line.x0)).toBeCloseTo((4 * sy) / sx, 6);
    expect(((line.x0 + line.x1) / 2 - dot.x) ** 2 + ((line.y0 + line.y1) / 2 - dot.y) ** 2).toBeLessThan(1e-9);
    // at the end of the graph the line stops at its edge
    for (const t of [0, 4]) {
      const cut = valuesOf(state(t), lineOf);
      for (const x of [cut.x0, cut.x1]) expect(x >= chart.x0 - 1e-6 && x <= chart.x1 + 1e-6).toBe(true);
      for (const y of [cut.y0, cut.y1]) expect(y >= chart.y0 - 1e-6 && y <= chart.y1 + 1e-6).toBe(true);
    }
  });

  it("gives what follows the dot its value from the picture: the number is the height at the moment of the dot", () => {
    for (const t of [0, 1, 2, 3, 4]) expect(valuesOf(settle(point, { step: 0, values: { move: t }, t: 0 }), numberOf).value).toBeCloseTo(square(t), 6);
  });

  it("sends the dot once over the whole curve by itself when it is asked to, and back to the value of the act", () => {
    const onDot = (steps[0].cues ?? []).filter((c) => c.item === dotOf && c.prop === "x");
    // to the start of the curve, along it to the end, and back to where the act has the dot: the last follows the act, so it is worked out from its value
    expect(onDot).toHaveLength(3);
    expect(onDot.map((c) => typeof c.to)).toEqual(["function", "function", "function"]);
    const finish = onDot[2].to as (values: Record<string, number>) => number;
    expect(finish({ move: 3 })).toBeCloseTo(chart.x0 + 3 * ((chart.x1 - chart.x0) / SPEC.xMax), 6);
    // the dot of a step with no sweep has no cue at all: the act alone puts it
    expect((steps[1].cues ?? []).filter((c) => c.prop === "x")).toEqual([]);
  });
});

describe("The parts of the builder that keep two stages one", () => {
  it("refuses a step whose wide and narrow sheet name different items", () => {
    const book = new Book((id) => id);
    const odd: Plan = { id: "odd", layout: "solo", build: (s) => [s.lit(10, 10, "text", { align: s.narrow ? "center" : "left" })] };
    expect(() => stepsOf(book, [odd])).toThrow(/different items/);
    const hidden: Plan = { id: "fine", layout: "solo", build: (s) => [s.lit(10, 10, "text", { hide: true })] };
    expect(() => stepsOf(new Book((id) => id), [hidden])).not.toThrow();
  });

  it("cuts a long label into lines of about one length, and sets them as one paragraph at the usual step of lines of text", () => {
    const text = "Производная зависит от самой величины";
    const lines = splitEven(text, 2);
    expect(lines.join(" ")).toBe(text);
    expect(lines).toHaveLength(2);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThan(text.length * 0.7);
    expect(splitEven("one", 3)).toEqual(["one"]);
    const book = new Book((id) => (id === "long" ? text : id));
    const [wide, narrow] = [new Sheet("c", layOf(false), 0, book), new Sheet("c", layOf(true), 0, book)];
    for (const s of [wide, narrow]) {
      // one item, whose text has a line break; its plate is one line and a step of lines tall, not two labels the clear space apart
      const name = s.caption("long", 50, 50, 2);
      expect(String(s.pose[name].text)).toBe(lines.join("\n"));
      const pen = stubPen(s.narrow ? 272 : 774, s.narrow ? 272 : 448);
      const st = stageOf(pen, undefined, s.narrow, undefined, true);
      const [one, two] = [roomOf(pen, st, "Aa", sizeOf(st, "label")), roomOf(pen, st, "Aa\nAa", sizeOf(st, "label"))];
      expect(two.h).toBeCloseTo(one.h * (1 + LINE_STEP), 9);
      expect(LINE_STEP).toBeLessThan(1.5);
      expect(Number(s.pose[name].y)).toBeCloseTo(50 - (unitsOf(s.narrow, TEXT_SIZES.label) * LINE_STEP) / 2, 9);
    }
  });

  it("draws the lines of a text with line breaks at the usual step of lines, the whole text centred at its place", () => {
    const pen = stubPen(774, 448);
    const st = stageOf(pen, undefined, false, undefined, true);
    const drawn: number[] = [];
    pen.ctx.fillText = (_s: string, _x: number, y: number) => void drawn.push(y);
    drawText(pen, st, "one\ntwo", 50, 20, "#000", "center", sizeOf(st, "label"));
    expect(drawn).toHaveLength(2);
    expect(drawn[1] - drawn[0]).toBeCloseTo(lineOf(st, sizeOf(st, "label")).step * st.unit, 6);
    expect((drawn[0] + drawn[1]) / 2).toBeCloseTo(st.py(20), 6);
  });

  it("gives the graphs of a stack one time axis: only the last keeps room under it for its numbers and its title", () => {
    for (const narrow of [false, true]) {
      const shared = graphEdge(narrow, undefined, { times: false, timeTitle: false });
      expect(shared.b).toBeLessThan(graphEdge(narrow).b);
      const [upper, lower] = layOf(narrow).stack(2);
      expect(upper.y1 - upper.y0).toBeGreaterThan(lower.y1 - lower.y0);
    }
  });

  it("keeps the title of the time axis clear of the numbers under the axis, on both stages", () => {
    for (const narrow of [false, true]) {
      const { down } = titleSpots(narrow);
      // the numbers stand 3 stage units or 15 pixels under the axis, a number high; the title is a label high, and the plates of both keep a pad
      const unit = unitPx(narrow);
      const numbers = Math.max(3, 15 / unit) + (TEXT_SIZES.number / unit) / 2;
      expect(down - (TEXT_SIZES.label / unit) / 2).toBeGreaterThan(numbers);
    }
  });
});
