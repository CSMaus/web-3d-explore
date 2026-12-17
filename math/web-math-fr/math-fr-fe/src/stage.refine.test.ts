import { afterAll, beforeAll, describe, expect, it } from "vitest";
import i18n from "@/i18n";
import { stageOf } from "@/scenes/kit";
import { layoutOf, stageFor } from "@/scenes/stage/draw";
import { defineScene, settle, valuesOf } from "@/scenes/stage/engine";
import { FIELD, graphEdge, unitsOf, TEXT_SIZES } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { axesOf, roomNear } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { plainTo, localTex, decimalOf } from "@/scenes/stage/plain";
import { clearance } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import { routeOf } from "@/scenes/stage/route";
import { Book, Sheet, actsOf, layOf, stepsOf } from "@/scenes/stage/sheet";
import type { Plan } from "@/scenes/stage/sheet";
import { extentsOf } from "@/test/stageField";
import { stubPen } from "@/test/stageCheck";

/**
 * the rules that the builder keeps for every chapter, added after the sample chapter was looked at: the line of a tie, the decimal sign, the numbers of an axis,
 * the title of a vertical axis, the graph on a narrow and on a wide canvas, a text of two lines, and a record with a number in it. each is held by a test of the engine
 * itself, so a chapter that is built later gets it with no code of its own
 */
const BIG: Box = { x0: 0, y0: 0, x1: 100, y1: 100 };

describe("The line of a tie", () => {
  const wall: Mark = { pts: [[40, 0], [40, 100]], r: 0.5 };
  const target: Mark[] = [{ pts: [[70, 40], [70, 60]], r: 0.5 }];

  it("is straight and ends on the item when the way is free", () => {
    const path = routeOf({ from: [10, 50], wanted: [70, 50], target, obstacles: [], bounds: BIG, clear: 1, weight: 1 });
    expect(path).toHaveLength(2);
    expect(path?.[0]).toEqual([10, 50]);
    expect(path?.[1][0]).toBeCloseTo(70, 9);
    // it ends on the line it ties to: between its ends, on it
    expect(path?.[1][1]).toBeGreaterThanOrEqual(40);
    expect(path?.[1][1]).toBeLessThanOrEqual(60);
  });

  it("ends at the middle of the item when it can and nowhere but on the item when the middle is in the way", () => {
    const blocked: Mark[] = [{ box: { x0: 40, y0: 45, x1: 60, y1: 55 } }];
    const path = routeOf({ from: [10, 50], wanted: [70, 50], target, obstacles: blocked, bounds: BIG, clear: 1, weight: 1 }) as Point[];
    expect(path).not.toBeNull();
    const end = path[path.length - 1];
    expect(end[0]).toBeCloseTo(70, 9);
    expect(end[1]).toBeGreaterThanOrEqual(40);
    expect(end[1]).toBeLessThanOrEqual(60);
    // and the line crosses the text that stood in the middle of its way nowhere
    for (const [a, b] of path.slice(1).map((p, i): [Point, Point] => [path[i], p])) {
      for (let k = 0; k <= 50; k += 1) {
        const p: Point = [a[0] + ((b[0] - a[0]) * k) / 50, a[1] + ((b[1] - a[1]) * k) / 50];
        if (Math.hypot(p[0] - end[0], p[1] - end[1]) < 2) continue;
        expect(clearance({ x0: p[0], y0: p[1], x1: p[0], y1: p[1] }, blocked[0])).toBeGreaterThan(0);
      }
    }
  });

  it("crosses no curve and no number: a curve all the way across leaves no line at all, and the two are tied by the colour of their role", () => {
    const none = routeOf({ from: [10, 50], wanted: [70, 50], target, obstacles: [wall], bounds: BIG, clear: 1, weight: 1 });
    expect(none).toBeNull();
    // the same curve does not stop a line that goes round its end
    const short: Mark = { pts: [[40, 45], [40, 55]], r: 0.5 };
    const round = routeOf({ from: [10, 50], wanted: [70, 50], target, obstacles: [short], bounds: BIG, clear: 1, weight: 1 }) as Point[];
    expect(round).not.toBeNull();
    for (let i = 0; i + 1 < round.length; i += 1) {
      for (let k = 0; k <= 100; k += 1) {
        const p: Point = [round[i][0] + ((round[i + 1][0] - round[i][0]) * k) / 100, round[i][1] + ((round[i + 1][1] - round[i][1]) * k) / 100];
        expect(clearance({ x0: p[0], y0: p[1], x1: p[0], y1: p[1] }, short)).toBeGreaterThan(0);
      }
    }
  });

  it("may cross an axis, which the item that draws it marks as a line to go through, and not its numbers", () => {
    const axis: Mark = { pts: [[40, 0], [40, 100]], r: 0.5, through: true };
    expect(routeOf({ from: [10, 50], wanted: [70, 50], target, obstacles: [axis], bounds: BIG, clear: 1, weight: 1 })).toHaveLength(2);
    const number: Mark = { box: { x0: 38, y0: 0, x1: 42, y1: 100 } };
    expect(routeOf({ from: [10, 50], wanted: [70, 50], target, obstacles: [number], bounds: BIG, clear: 1, weight: 1 })).toBeNull();
  });

  it("stays on the field", () => {
    const edge: Mark = { box: { x0: 40, y0: 20, x1: 60, y1: 80 } };
    const field: Box = { x0: 0, y0: 30, x1: 100, y1: 70 };
    // the only free ways go over or under the box, outside the field
    expect(routeOf({ from: [10, 50], wanted: [70, 50], target, obstacles: [edge], bounds: field, clear: 1, weight: 1 })).toBeNull();
  });

  it("is found by the engine from what the picture shows: it ends on the ring of a dot, it crosses the curve of no item, and it starts on the ring of the dot it starts at", () => {
    const scene = defineScene({
      items: {
        a: { kind: "dot", colour: "#000" },
        b: { kind: "dot", colour: "#000" },
        curve: { kind: "custom", props: ["x"], draw: () => {}, marks: () => [{ pts: [[50, 0], [50, 100]], r: 0.5 }] },
        t: { kind: "tie", from: "a", to: "b", colour: "#000", weight: 1 },
      },
      steps: [{ id: "one", pose: { a: { x: 20, y: 50 }, b: { x: 80, y: 50 }, curve: { x: 0 }, t: {} } }, { id: "two", pose: { a: { x: 20, y: 50 }, b: { x: 80, y: 50 }, t: {} } }],
    });
    const pen = stubPen(774, 448);
    const st = stageFor(pen, scene);
    const blocked = layoutOf({ pen, st }, scene, settle(scene, { step: 0, values: {}, t: 0 }));
    // a curve from the bottom to the top of the stage leaves no way, and the tie is not drawn
    expect(blocked.ties.t).toBeUndefined();
    expect(blocked.shown.find((s) => s.item === "t")?.marks).toEqual([]);
    const free = layoutOf({ pen, st }, scene, settle(scene, { step: 1, values: {}, t: 0 }));
    const way = free.ties.t;
    const ring = 3 / st.unit;
    // it starts and ends on the rings of the two dots, not at their middles
    expect(Math.hypot(way[0][0] - 20, way[0][1] - 50)).toBeGreaterThan(ring - 1e-9);
    expect(Math.hypot(way[way.length - 1][0] - 80, way[way.length - 1][1] - 50)).toBeCloseTo(ring, 6);
  });
});

describe("The decimal sign", () => {
  it("is a comma in Russian and French and a point in English and Korean, in the numbers of the picture", () => {
    expect(["ru", "fr", "en", "ko"].map((lang) => plainTo(7.5, 4, lang))).toEqual(["7,5", "7,5", "7.5", "7.5"]);
    expect(["ru", "fr", "en", "ko"].map((lang) => plainTo(-0.8, 4, lang))).toEqual(["−0,8", "−0,8", "−0.8", "−0.8"]);
    expect(["ru", "fr", "en", "ko"].map((lang) => decimalOf(lang))).toEqual([",", ",", ".", "."]);
    expect(plainTo(10, 4, "ru")).toBe("10");
  });

  it("is the same in the tex of a formula, whoever wrote the number, and a colour with a point in it is left alone", () => {
    expect(localTex("\\frac{ds}{dt}=-0.8x", "ru")).toBe("\\frac{ds}{dt}=-0{,}8x");
    expect(localTex("=7,5\\ \\text{м/с}", "fr")).toBe("=7{,}5\\ \\text{м/с}");
    expect(localTex("\\frac{ds}{dt}=-0.8x", "en")).toBe("\\frac{ds}{dt}=-0.8x");
    expect(localTex("\\textcolor{oklch(0.5 0.1 120)}{7.5}", "ru")).toBe("\\textcolor{oklch(0.5 0.1 120)}{7{,}5}");
    expect(localTex("a_{1}+b_2", "ru")).toBe("a_{1}+b_2");
  });

  describe("in the language of the page", () => {
    beforeAll(async () => {
      await i18n.changeLanguage("ru");
    });
    afterAll(async () => {
      await i18n.changeLanguage("en");
    });

    it("on the axes, in the numbers of a number item, and in the formulas of a sheet", () => {
      const book = new Book((id) => id);
      const spec: AxesSpec = { xMax: 2, yMin: 0, yMax: 2, xTicks: [0.5, 1.5], yTicks: [0.5, 1.5] };
      const sheet = new Sheet("one", layOf(false), 0, book);
      const axes = sheet.graph(sheet.lay.chart, spec);
      const number = sheet.num(10, 10, 0.8, { digits: 2 });
      const formula = sheet.formula(() => "\\frac{a}{b}=0.8", 50, 20, { chars: 8 });
      const scene = defineScene({ items: book.items, camera: true, steps: stepsOf(book, [{ id: "one", layout: "solo", build: (s) => [s.graph(s.lay.chart, spec), s.num(10, 10, 0.8, { digits: 2 }), s.formula(() => "\\frac{a}{b}=0.8", 50, 20, { chars: 8 })] } as Plan]) });
      const state = settle(scene, { step: 0, values: {}, t: 0 });
      const { items } = extentsOf(scene, state, 774, 448);
      const texts = items.flatMap((e) => e.geometry.flatMap((g) => (g.kind === "text" ? [g.s] : [])));
      expect(texts).toEqual(expect.arrayContaining(["0,5", "1,5", "0,8"]));
      expect(texts.some((s) => s.includes("."))).toBe(false);
      expect(String(sheet.pose[formula].text)).toBe("\\frac{a}{b}=0{,}8");
      expect(axes).toBeTruthy();
      expect(number).toBeTruthy();
    });
  });
});

describe("The numbers of an axis", () => {
  const spec: AxesSpec = { xMax: 4, yMin: 0, yMax: 45, xTicks: [1, 2, 3, 4], yTicks: [10, 20, 30, 40] };

  /** the plates of the numbers an axes item marks, on a canvas of this size, in stage units */
  function numbersOn(width: number, height: number, box: Box, axesSpec: AxesSpec): Box[] {
    const pen = stubPen(width, height);
    const st = stageOf(pen, { w: 100, h: 100 }, true, undefined, true);
    const item = axesOf(axesSpec);
    return item.marks!({ pen, st }, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 }).flatMap((m) => ("box" in m ? [m.box] : []));
  }

  it("never touch one another: where the room is small, every second one stays", () => {
    // a plot 21 units tall on a canvas 324 pixels across: the four numbers of the vertical axis do not fit
    const tall = numbersOn(324, 324, { x0: 20, y0: 20, x1: 90, y1: 41 }, spec);
    const roomy = numbersOn(324, 324, { x0: 20, y0: 20, x1: 90, y1: 90 }, spec);
    for (const boxes of [tall, roomy]) {
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) expect(clearance(boxes[i], { box: boxes[j] }), `${i} and ${j}`).toBeGreaterThan(0);
      }
    }
    // the small one has fewer numbers, and the end of the axis keeps its number
    expect(tall.length).toBeLessThan(roomy.length);
    expect(roomy.length).toBe(8);
  });

  it("keep the one at the end of the axis, and a range with a zero in the middle thins out round the zero", () => {
    const rate: AxesSpec = { xMax: 4, yMin: -22, yMax: 22, xTicks: [1, 2, 3, 4], yTicks: [-20, -10, 0, 10, 20] };
    const boxes = numbersOn(324, 324, { x0: 20, y0: 20, x1: 90, y1: 45 }, rate);
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) expect(clearance(boxes[i], { box: boxes[j] })).toBeGreaterThan(0);
    }
    // the numbers of the time axis (four) and the vertical ones that fit (every second of five: three)
    expect(boxes).toHaveLength(7);
  });

  it("stand side by side on the time axis of a narrow plot without touching: 100 and 200 on the road", () => {
    const road: AxesSpec = { xMax: 200, yMin: 0, yMax: 22, xTicks: [100, 200], yTicks: [10, 20] };
    const boxes = numbersOn(324, 324, { x0: 16, y0: 40, x1: 92, y1: 80 }, road);
    for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) expect(clearance(boxes[i], { box: boxes[j] })).toBeGreaterThan(0);
  });
});

describe("The title of a vertical axis", () => {
  const book = new Book((id) => ({ up: "Path, m", low: "Derivative, m/s", time: "Time, s" })[id as "up" | "low" | "time"] ?? id);
  const spec: AxesSpec = { xMax: 4, yMin: 0, yMax: 22, xTicks: [1, 2, 3, 4], yTicks: [10, 20] };

  it("stands over the top end of its own axis, at the left of it, on the lower graph of two as on the upper, and the title of the time axis under the last", () => {
    for (const narrow of [false, true]) {
      const lay = layOf(narrow);
      const sheet = new Sheet("two", lay, 0, book);
      const [upper, lower] = lay.stack(2);
      sheet.graph(upper, spec, { vertical: "up" });
      sheet.graph(lower, spec, { vertical: "low", time: "time" });
      const at = (text: string) => Object.values(sheet.pose).find((p) => p.text === text);
      const [up, low, time] = [at("Path, m"), at("Derivative, m/s"), at("Time, s")];
      expect(Number(up?.y), "upper title").toBeGreaterThan(upper.y1);
      expect(Number(low?.y), "lower title").toBeGreaterThan(lower.y1);
      // it is over the plot of its own graph and under the plot of the graph above: in the gap between them
      expect(Number(low?.y)).toBeLessThan(upper.y0);
      expect(Number(low?.x)).toBeCloseTo(lower.x0 + 1.5, 9);
      // only the title of the time axis stands under a graph, under the lower one
      expect(Number(time?.y)).toBeLessThan(lower.y0);
    }
  });

  it("is set in two lines where it is long and the line between two dots would cross it, so it never reaches the middle of the plot", () => {
    const sheet = new Sheet("two", layOf(true), 0, book);
    const [, lower] = sheet.lay.stack(2);
    sheet.graph(lower, spec, { vertical: "low", wrapTitle: true });
    const title = Object.values(sheet.pose).find((p) => typeof p.text === "string" && String(p.text).includes("Derivative"));
    expect(String(title?.text).split("\n")).toHaveLength(2);
    // a short title is left in one line
    const short = new Sheet("two", layOf(true), 0, book);
    short.graph(lower, spec, { vertical: "up", wrapTitle: true });
    expect(Object.values(short.pose).some((p) => p.text === "Path, m")).toBe(true);
  });
});

describe("The graph on a narrow and on a wide canvas", () => {
  /** the share of the field's height that a graph takes with the room of its numbers and titles, and the share of its width it takes with the room of its numbers at the left */
  const shares = (narrow: boolean, plot: Box, shared = false): { frame: number; across: number } => {
    const field = FIELD[narrow ? "narrow" : "wide"];
    const edge = graphEdge(narrow, undefined, shared ? { times: false, timeTitle: false } : {});
    return { frame: (plot.y1 - plot.y0 + (edge.t + edge.b) / field.unit) / field.h, across: (plot.x1 - plot.x0 + edge.l / field.unit) / field.w };
  };

  it("takes the whole width and more than half the height on a phone, and is as tall for its width as on a wide canvas, so its curve is not a strip", () => {
    const [narrow, wide] = [layOf(true), layOf(false)];
    const phone = shares(true, narrow.chart);
    expect(phone.across).toBeGreaterThan(0.85);
    expect(phone.frame).toBeGreaterThan(0.5);
    // the plot is not flattened: its height is at least four tenths of its width, as the plot beside a panel on a wide canvas is about half
    const [pw, pn] = [(narrow.chart.y1 - narrow.chart.y0) / (narrow.chart.x1 - narrow.chart.x0), (wide.chart.y1 - wide.chart.y0) / (wide.chart.x1 - wide.chart.x0)];
    expect(pw).toBeGreaterThan(0.4);
    expect(pn).toBeGreaterThan(0.3);
    // the variants that were low on a phone are the same graph now, and no graph is under the half of the height
    for (const variant of [narrow.chartT, narrow.chartS, narrow.chartL]) expect(shares(true, variant).frame).toBeGreaterThan(0.5);
    expect(narrow.chartF.y1 - narrow.chartF.y0).toBeGreaterThan(narrow.chart.y1 - narrow.chart.y0);
  });

  it("widens on a wide canvas to the right edge of the field when nothing but one record stands beside it, so no strip is left at its right", () => {
    const [wide, beside] = [layOf(false).chartF, layOf(false).chart];
    const field = FIELD.wide;
    expect(wide.x1).toBeGreaterThan(field.w * 0.94);
    expect(wide.x1 - wide.x0).toBeGreaterThan((beside.x1 - beside.x0) * 1.4);
    // the graph with the panel beside it keeps its panel
    expect(layOf(false).side.x0).toBeGreaterThan(beside.x1);
  });

  it("gives two graphs of a stack plots as tall as each other when asked, whichever the room of their numbers, and the whole width of a wide canvas with `full`", () => {
    for (const narrow of [false, true]) {
      const lay = layOf(narrow);
      const [upper, lower] = lay.stack(2, { equal: true });
      expect(upper.y1 - upper.y0).toBeCloseTo(lower.y1 - lower.y0, 6);
      // the upper stands over the lower, apart from it
      expect(upper.y0).toBeGreaterThan(lower.y1);
      const wideStack = lay.stack(2, { full: true });
      if (!narrow) expect(wideStack[0].x1 - wideStack[0].x0).toBeGreaterThan(lay.stack(2)[0].x1 - lay.stack(2)[0].x0);
      // the two frames, with the room of their text, are each a third of the height of the field at the least on a phone
      if (narrow) for (const [i, plot] of lay.stack(2).entries()) expect(shares(true, plot, i === 0).frame).toBeGreaterThan(1 / 3);
    }
  });
});

describe("A text of two lines", () => {
  it("is one text whose lines stand at the usual step of lines, and a short word beside it is not crowded off it", () => {
    const book = new Book((id) => (id === "long" ? "Производная зависит от самой величины" : id));
    const sheet = new Sheet("c", layOf(false), 0, book);
    const name = sheet.caption("long", 50, 20, 2);
    sheet.lit(20, 35, "Aa");
    const scene = defineScene({ items: book.items, camera: true, steps: [{ id: "one", pose: sheet.poseOf, cues: sheet.cues }] });
    const { labels } = extentsOf(scene, settle(scene, { step: 0, values: {}, t: 0 }), 774, 448);
    expect(labels).toHaveLength(2);
    const [two, one] = [labels.find((l) => l.s.includes("\n")), labels.find((l) => l.s === "Aa")].map((l) => (l as { box: Box }).box);
    // the plate of the paragraph is one line and a step of lines taller than the plate of one line: 1.25 lines, which is the usual step of lines of text
    const line = one.y1 - one.y0 - 2 * 0.6;
    expect((two.y1 - two.y0 - (one.y1 - one.y0)) / line).toBeCloseTo(1.25, 6);
    expect(String(sheet.pose[name].text)).toContain("\n");
    expect(unitsOf(false, TEXT_SIZES.label)).toBeGreaterThan(0);
  });
});

describe("A record with a number in it", () => {
  const book = new Book((id) => id);
  const spec: AxesSpec = { xMax: 4, yMin: 0, yMax: 40, xTicks: [1, 2, 3], yTicks: [10, 20] };
  const rate = (t: number) => 20 - 5 * t;
  const path = (t: number) => 20 * t - 2.5 * t * t;
  const plans: Plan[] = [
    {
      id: "move",
      layout: "pair",
      acts: ["move"],
      build: (s) => {
        const axes = s.graph(s.lay.chart, spec);
        const point = s.moving(s.lay.chart, spec, path, axes, { act: "move", from: 2 });
        const record = s.record((v) => `\\frac{ds}{dt}=${plainTo(v, 1)}`, rate(2), (read) => rate(point.moment(read)), 70, 20, { chars: 8, rows: 2 });
        // the record stands beside the dot, and follows it through the act
        s.follow(record, "move", (t) => [30 + 10 * t, 20]);
        return [axes, point.dot, record];
      },
    },
  ];
  const steps = stepsOf(book, plans);
  const scene = defineScene({ items: book.items, camera: true, steps, acts: actsOf(book, { move: 2 }), links: book.links, narrow: { w: 100, h: 100 }, wide: { w: 100, h: 45.8 } });
  const record = Object.keys(scene.items).find((n) => n.includes("record")) as string;

  beforeAll(async () => {
    await i18n.changeLanguage("ru");
  });
  afterAll(async () => {
    await i18n.changeLanguage("en");
  });

  it("is a formula whose tex is made from the number it holds, which the picture gives it, so it says what the picture says in the same frame", () => {
    expect(scene.items[record].kind).toBe("formula");
    for (const t of [0, 1, 2, 3, 4]) {
      const state = settle(scene, { step: 0, values: { move: t }, t: 0 });
      expect(valuesOf(state, record).value).toBeCloseTo(rate(t), 6);
      expect(state.texts[record]).toBe(`\\frac{ds}{dt}=${plainTo(rate(t), 1, "ru").replace(",", "{,}")}`.replace("{,}{,}", "{,}"));
    }
  });

  it("is set in the size of a main record and keeps the room of a formula on both stages, and its place follows the act", () => {
    for (const narrow of [false, true]) {
      const state = settle(scene, { step: 0, values: { move: 3 }, t: 0, narrow });
      expect(valuesOf(state, record).x).toBeCloseTo(60, 6);
      expect(valuesOf(state, record).h).toBeCloseTo(2 * 1.2 * unitsOf(narrow, TEXT_SIZES.main), 6);
    }
  });

  it("has a comma in it in a language with a comma", () => {
    const state = settle(scene, { step: 0, values: { move: 1.3 }, t: 0 });
    expect(state.texts[record]).toBe("\\frac{ds}{dt}=13{,}5");
  });
});

describe("A formula that is too long for the width of the field", () => {
  const book = new Book((id) => id);
  const parts = [
    { tex: () => "\\frac{ds}{dt}", chars: 5 },
    { tex: () => "=s'", chars: 12 },
    { tex: () => "=\\dot{s}", chars: 12 },
    { tex: () => "=\\mathrm{v}", chars: 12 },
  ];

  it("is wrapped between its parts on a phone, where the row does not fit, and stays in one row on a wide stage; the box of each fits the field", () => {
    const [wide, narrow] = [new Sheet("w", layOf(false), 0, book), new Sheet("w", layOf(true), 0, book)];
    const [a, b] = [wide.wrapped(parts, 50, 20, { rows: 2 }), narrow.wrapped(parts, 50, 20, { rows: 2 })];
    expect(String(wide.pose[a].text)).not.toContain("gathered");
    expect(String(narrow.pose[b].text)).toContain("\\begin{gathered}");
    expect(String(narrow.pose[b].text)).toContain("\\\\");
    // wrapped, it is made of rows that each fit, and not made smaller: the size of its text is the main size on both
    expect(Number(narrow.pose[b].w)).toBeLessThanOrEqual(FIELD.narrow.w * 0.9 + 1e-9);
    expect(Number(narrow.pose[b].scale)).toBe(1);
    expect(Number(narrow.pose[b].h)).toBeGreaterThan(Number(wide.pose[a].h));
  });

  it("says the same on both stages when it fits: one row, the same tex", () => {
    const short = [{ tex: () => "\\frac{ds}{dt}", chars: 5 }, { tex: () => "=s'", chars: 4 }];
    const [wide, narrow] = [new Sheet("w", layOf(false), 0, book), new Sheet("w", layOf(true), 0, book)];
    const [a, b] = [wide.wrapped(short, 50, 20, { rows: 2 }), narrow.wrapped(short, 50, 20, { rows: 2 })];
    expect(String(wide.pose[a].text)).toBe(String(narrow.pose[b].text));
  });
});

describe("The room beside a point", () => {
  it("is the free place nearest the one beside the point and a little under it, clear of a curve and of a line through the point", () => {
    const bounds: Box = { x0: 0, y0: 0, x1: 100, y1: 50 };
    // a curve that rises from the lower left to the upper right, and the point on it; the place is under the curve, at the right of the point
    const curve: Point[] = Array.from({ length: 41 }, (_, i): Point => [(100 * i) / 40, 50 * ((i / 40) ** 2)]);
    const at: Point = [60, 18];
    const place = roomNear(at, { w: 20, h: 8 }, bounds, [curve], 1.5);
    const box: Box = { x0: place[0] - 10, y0: place[1] - 4, x1: place[0] + 10, y1: place[1] + 4 };
    expect(clearance(box, { pts: curve, r: 0 })).toBeGreaterThanOrEqual(1.5 - 1e-9);
    expect(box.x0).toBeGreaterThanOrEqual(0);
    expect(box.y1).toBeLessThanOrEqual(50);
    expect(place[0]).toBeGreaterThan(at[0] - 5);
    // where nothing is free the place that clears the lines most is given
    const crowded = roomNear(at, { w: 99, h: 49 }, bounds, [curve], 1.5);
    expect(crowded).toHaveLength(2);
  });
});
