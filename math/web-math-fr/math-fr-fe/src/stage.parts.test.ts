import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { stageOf } from "@/scenes/kit";
import { arrowOf } from "@/scenes/stage/arrow";
import { beamOf, lensBox } from "@/scenes/stage/lens";
import { counterOf, gridOf, cellsOf, MOST_CELLS } from "@/scenes/stage/cells";
import type { Hit } from "@/scenes/stage/cells";
import { GRAB_PX, dragOf, grabRadius, nearest, reaches } from "@/scenes/stage/drag";
import { drawScene } from "@/scenes/stage/draw";
import { defineScene, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { TEXT_SIZES, unitPx, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { fitFigure, fixedOf, heightOf, lineMark, nameGap, widthOf } from "@/scenes/stage/measure";
import { numberLine } from "@/scenes/stage/numberLine";
import { axesOf, crossOf } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { fixedTo } from "@/scenes/stage/plain";
import { axesOfPlane, fitRatio, planeEdge } from "@/scenes/stage/planeAxes";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { clearance, spaceAt } from "@/scenes/stage/place";
import type { Mover } from "@/scenes/stage/drag";
import type { Lens } from "@/scenes/stage/lens";
import { canvasSurface, rasterOf } from "@/scenes/stage/raster";
import type { Surface } from "@/scenes/stage/raster";
import { freeSpot } from "@/scenes/stage/spot";
import { Book, Sheet, actsOf, layOf, stepsOf } from "@/scenes/stage/sheet";
import type { Box, Plan } from "@/scenes/stage/sheet";
import { layoutProblems, stubPen } from "@/test/stageCheck";

/**
 * the parts of the shared builder that several chapters of the fractals topic name: a plane with axes and a unit mark, a point dragged without landing on it, the frame of
 * magnification, a grid of cells, a layer for a heavy picture, a segment and an arrow with `off`, and the free place for a label. each is held by a test of the engine
 */
const PLANE: PlaneSpec = { xMin: -2, xMax: 2, yMin: -1.5, yMax: 1.5 };
const WORDS: Record<string, string> = { right: "Right", up: "Up", note: "Note" };
const wordOf = (id: string) => WORDS[id] ?? `[${id}]`;
const NARROW = { w: 100, h: 100 };
const WIDE = { w: 100, h: 45.8 };

/** a stage as the page gives it on a canvas of this size */
function stageAt(narrow: boolean) {
  const pen = stubPen(narrow ? 272 : 774, narrow ? 272 : 448);
  return { pen, st: stageOf(pen, narrow ? NARROW : WIDE, narrow, undefined, true) };
}

// the box of the enlargement: the upper half of the side box, so the beams to it run level with the plane and not under it, where the name of the horizontal axis stands
const upperHalf = (side: Box): Box => ({ ...side, y0: (side.y0 + side.y1) / 2 });

describe("The plane with axes", () => {
  const book = new Book(wordOf);
  const planes: Record<string, Plane> = {};
  const movers: Record<string, Mover> = {};
  const lenses: Record<string, Lens> = {};
  const plan: Plan = {
    id: "plane",
    layout: "pair",
    acts: ["re", "im", "lx", "ly", "lw"],
    build: (s) => {
      const key = s.narrow ? "narrow" : "wide";
      // the plane stands in the chart box less the room its names take, as a chapter lays it out
      const [edge, chart] = [planeEdge(s.narrow), s.lay.chart];
      const room = { x0: chart.x0 + unitsOf(s.narrow, edge.l), x1: chart.x1 - unitsOf(s.narrow, edge.r), y0: chart.y0 + unitsOf(s.narrow, edge.b), y1: chart.y1 - unitsOf(s.narrow, edge.t) };
      planes[key] = s.plane(room, PLANE, { right: "right", up: "up" });
      movers[key] = s.mover(planes[key], PLANE, [-1, -0.9], { x: "re", y: "im" });
      // the enlargement stands in the upper half of the side box, so its beams run level with the plane and not under it, where the name of the horizontal axis stands
      lenses[key] = s.lens(planes[key], PLANE, { x: -1, y: 0, w: 1 }, { to: upperHalf(s.lay.side), acts: { x: "lx", y: "ly", w: "lw" } });
      return [planes[key].axes, movers[key].dot];
    },
  };
  const steps = stepsOf(book, [plan]);
  const scene = defineScene({ items: book.items, narrow: NARROW, wide: WIDE, camera: true, steps, acts: actsOf(book, { re: -1, im: -0.9, lx: -1, ly: 0, lw: 1 }), links: book.links });
  const at = (values: Record<string, number>) => settle(scene, { step: 0, values, t: 0 });

  it("fits the plane into its box with one length of unit on both axes, on both stages", () => {
    for (const key of ["wide", "narrow"]) {
      const b = planes[key].box;
      expect((b.x1 - b.x0) / (b.y1 - b.y0)).toBeCloseTo((PLANE.xMax - PLANE.xMin) / (PLANE.yMax - PLANE.yMin), 9);
    }
    const inside = fitRatio({ x0: 0, y0: 0, x1: 100, y1: 10 }, 2);
    expect([inside.x1 - inside.x0, inside.y1 - inside.y0, (inside.x0 + inside.x1) / 2]).toEqual([20, 10, 50]);
  });

  it("marks the unit on each axis with a tick and the number of the unit", () => {
    const spec = axesOfPlane(PLANE);
    expect(spec.xTicks).toEqual([1]);
    expect(spec.yTicks).toEqual([1]);
    expect(axesOfPlane(PLANE)).toBe(spec);
    const { pen, st } = stageAt(false);
    const written: string[] = [];
    pen.ctx.fillText = (s: string) => void written.push(s);
    const def = book.items[planes.wide.axes];
    if (def.kind !== "custom") throw new Error("the axes are a custom item");
    def.draw({ pen, st }, valuesOf(at({}), planes.wide.axes));
    expect(written).toEqual(["1", "1"]);
  });

  it("names the axes with the words of the page outside the plane: the horizontal under its right end, the vertical over the plane and left of the top end of its axis", () => {
    const state = at({});
    const labels = Object.keys(book.items).filter((n) => book.items[n].kind === "label");
    const textOf = (n: string) => String((steps[0].pose as Record<string, Record<string, unknown>>)[n]?.text);
    expect(labels.map(textOf).sort()).toEqual(["Right", "Up"]);
    const [box, right] = [planes.wide.box, labels.find((n) => textOf(n) === "Right") as string];
    // it ends at the right end of the plane and stands under the plane, so neither a layer drawn in the plane nor a point put on it is covered
    expect(valuesOf(state, right).x).toBeCloseTo(box.x1, 9);
    expect(valuesOf(state, right).y).toBeLessThan(box.y0);
    const up = labels.find((n) => textOf(n) === "Up") as string;
    expect(valuesOf(state, up).y).toBeGreaterThan(box.y1);
    expect(valuesOf(state, up).x).toBeLessThan(planes.wide.toStage([0, 0])[0]);
    expect([...book.words].sort()).toEqual(["right", "up"]);
  });

  it("keeps the room the names take round a plane, on both stages: the edge is a line of label and a clear space above and under, a little at the sides", () => {
    for (const narrow of [false, true]) {
      const edge = planeEdge(narrow);
      expect(edge.t).toBe(edge.b);
      expect(edge.t).toBeGreaterThan(TEXT_SIZES.label);
      expect(edge.l).toBeLessThan(edge.t);
    }
  });

  it("turns a stage point into a pair of numbers and back, and holds a point that leaves the plane at its edge", () => {
    const p = planes.wide;
    const back = p.toNumbers(p.toStage([1.25, -0.5]));
    expect(back[0]).toBeCloseTo(1.25, 9);
    expect(back[1]).toBeCloseTo(-0.5, 9);
    expect(p.toNumbers([1e6, -1e6])).toEqual([2, -1.5]);
    expect(p.toNumbers([1e6, 0], false)[0]).toBeGreaterThan(2);
  });

  it("refuses a plane that does not hold the origin", () => {
    expect(() => axesOfPlane({ xMin: 1, xMax: 3, yMin: -1, yMax: 1 })).toThrow(/origin/);
  });

  it("puts nothing on another thing in the settled picture on both stages", () => {
    // on a phone the enlargement stands under the plane and its beams cross the room under it, where the name of the horizontal axis stands: a page with a lens on a phone
    // keeps that name off the plane (`hide`) and is checked on its own; this plane with a lens is held to no other line
    const lensBeam = (line: string): boolean => line.includes("w390") && line.includes('label "Right" covers plane_u_lens');
    expect(layoutProblems(scene).filter((line) => line.includes("settled") && !lensBeam(line))).toEqual([]);
  });

  it("declares what every item of it draws: the axes, the ring of a point and the frame of magnification each give marks", () => {
    const state = at({});
    const { pen, st } = stageAt(false);
    const customs = Object.keys(book.items).filter((n) => book.items[n].kind === "custom");
    expect(customs.length).toBeGreaterThanOrEqual(3);
    for (const name of customs) {
      const def = book.items[name];
      if (def.kind !== "custom") continue;
      expect(def.marks?.({ pen, st }, valuesOf(state, name)).length ?? 0, name).toBeGreaterThan(0);
    }
    // the ring declares its circle, round the point and as wide as the reach
    const ring = valuesOf(state, movers.wide.ring);
    const def = book.items[movers.wide.ring];
    if (def.kind !== "custom") throw new Error("the ring is a custom item");
    const mark = def.marks?.({ pen, st }, ring)[0];
    if (!mark || !("pts" in mark)) throw new Error("the ring declares a line");
    for (const [x, y] of mark.pts) expect(Math.hypot(x - ring.x, y - ring.y)).toBeCloseTo(GRAB_PX / st.unit, 9);
  });

  describe("the point a finger drags", () => {
    it("stands where the acts say, the ring with it, and is held to the plane", () => {
      for (const key of ["wide"] as const) {
        const m = movers[key];
        const state = at({ re: 1, im: -0.5 });
        const [x, y] = m.at([1, -0.5]);
        expect(valuesOf(state, m.dot).x).toBeCloseTo(x, 9);
        expect(valuesOf(state, m.dot).y).toBeCloseTo(y, 9);
        expect(valuesOf(state, m.ring).x).toBeCloseTo(x, 9);
        const out = valuesOf(at({ re: 9, im: -9 }), m.dot);
        expect(out.x).toBeCloseTo(planes[key].box.x1, 9);
        expect(out.y).toBeCloseTo(planes[key].box.y0, 9);
      }
    });

    it("takes a pointer that comes down near it, not on it, and keeps the distance the pointer had, so the point does not jump", () => {
      const r = grabRadius(false);
      expect(r).toBeCloseTo(unitsOf(false, GRAB_PX), 9);
      // the reach is far wider than the dot (5 pixels) and no wider than a fingertip
      expect(GRAB_PX).toBeGreaterThan(10 * 1);
      const drag = dragOf(r);
      const point: Point = [30, 20];
      expect(drag.press(point, [30 + r * 0.8, 20])).toBe(true);
      expect(drag.held).toBe(true);
      const moved = drag.move([40, 25]);
      expect(moved?.[0]).toBeCloseTo(40 - r * 0.8, 9);
      expect(moved?.[1]).toBeCloseTo(25, 9);
      drag.release();
      expect(drag.held).toBe(false);
      expect(drag.move([1, 1])).toBeNull();
    });

    it("leaves a pointer that comes down out of reach alone, and takes the nearest of two points", () => {
      const r = grabRadius(true);
      const drag = dragOf(r);
      expect(drag.press([30, 20], [30 + 2 * r, 20])).toBe(false);
      expect(drag.held).toBe(false);
      expect(reaches([30, 20], [30, 20 + r], r)).toBe(true);
      expect(nearest([[10, 10], [14, 10]], [13, 10], 5)).toBe(1);
      expect(nearest([[10, 10], [14, 10]], [60, 60], 5)).toBe(-1);
      // a point taken wherever the pointer comes down stands under it
      const anywhere = dragOf(r, true);
      expect(anywhere.press([30, 20], [80, 80])).toBe(true);
      expect(anywhere.move([81, 82])).toEqual([81, 82]);
    });

    it("has a reach of the same number of pixels on both stages", () => {
      for (const narrow of [false, true]) expect(grabRadius(narrow) * unitPx(narrow)).toBeCloseTo(GRAB_PX, 9);
    });
  });

  describe("the frame of magnification", () => {
    const to = upperHalf(layOf(false).side);
    it("stands where the acts say, keeps the shape of the box of the enlargement, and is read back from the picture", () => {
      const lens = lenses.wide;
      const state = at({ lx: 0.5, ly: -0.25, lw: 1.5 });
      const own = valuesOf(state, lens.frame);
      const [cx, cy] = planes.wide.toStage([0.5, -0.25]);
      expect(own.cx).toBeCloseTo(cx, 9);
      expect(own.cy).toBeCloseTo(cy, 9);
      const sx = (planes.wide.box.x1 - planes.wide.box.x0) / (PLANE.xMax - PLANE.xMin);
      expect(own.hw).toBeCloseTo((1.5 / 2) * sx, 9);
      const box = lensBox(own.cx, own.cy, own.hw, own.aspect);
      expect((box.y1 - box.y0) / (box.x1 - box.x0)).toBeCloseTo((to.y1 - to.y0) / (to.x1 - to.x0), 9);
      const seen = lens.view(readOf(scene, state));
      expect(seen.x).toBeCloseTo(0.5, 9);
      expect(seen.y).toBeCloseTo(-0.25, 9);
      expect(seen.w).toBeCloseTo(1.5, 9);
    });

    it("carries the box of the enlargement and draws the frame, the enlargement and two lines between them", () => {
      const state = at({});
      const lens = lenses.wide;
      const own = valuesOf(state, lens.frame);
      expect([own.tx0, own.ty0, own.tx1, own.ty1]).toEqual([to.x0, to.y0, to.x1, to.y1]);
      const { pen, st } = stageAt(false);
      const lines: number[] = [];
      pen.line = (pts: [number, number][]) => void lines.push(pts.length);
      const def = book.items[lens.frame];
      if (def.kind !== "custom") throw new Error("the frame is a custom item");
      def.draw({ pen, st }, own);
      // two frames of five points and two lines of two
      expect(lines.sort()).toEqual([2, 2, 5, 5]);
    });

    it("is read on each stage from the frame and the plane of that stage: one link serves both, so the narrow canvas gives the numbers the reader set", () => {
      const values = { lx: 0.5, ly: -0.25, lw: 1.5 };
      for (const narrow of [false, true]) {
        const state = settle(scene, { step: 0, values, t: 0, narrow });
        const seen = lenses.wide.view(readOf(scene, state));
        expect(seen.x).toBeCloseTo(0.5, 9);
        expect(seen.y).toBeCloseTo(-0.25, 9);
        expect(seen.w).toBeCloseTo(1.5, 9);
      }
      // the frame on the phone is not where it is on the wide stage, so a read of the wide frame would not give these numbers
      const [w, n] = [valuesOf(settle(scene, { step: 0, values, t: 0 }), lenses.wide.frame), valuesOf(settle(scene, { step: 0, values, t: 0, narrow: true }), lenses.wide.frame)];
      expect(n.cx).not.toBeCloseTo(w.cx, 3);
      expect(lenses.narrow.frame).toBe(lenses.wide.frame);
    });

    it("joins the edges of the two frames by the lines that do not cross", () => {
      const beam = beamOf({ x0: 0, y0: 0, x1: 2, y1: 2 }, { x0: 10, y0: 0, x1: 16, y1: 6 });
      expect(beam).toHaveLength(2);
      expect(beam.map(([a]) => a)).toEqual([[0, 2], [2, 0]]);
      expect(beam.map(([, b]) => b)).toEqual([[10, 6], [16, 0]]);
      expect(beamOf({ x0: 0, y0: 0, x1: 2, y1: 2 }, { x0: 0, y0: 0, x1: 2, y1: 2 })).toEqual([]);
    });
  });
});

describe("The grid of cells", () => {
  const RANGE: PlaneSpec = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
  // the cells the diagonal of the square passes through
  const diagonal: Hit = (x0, y0, x1, y1) => x0 < y1 && y0 < x1;

  it("counts the cells that hold the figure at each side: a line has as many as the cells on a side, so its dimension is one", () => {
    const counter = counterOf(RANGE, diagonal);
    expect(counter.count(1 / 4)).toBe(4);
    expect(counter.count(1 / 8)).toBe(8);
    expect(counter.count(1 / 16)).toBe(16);
    expect(counter.cells(1 / 4)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it("works out the cells of a side once and keeps them", () => {
    let calls = 0;
    const counter = counterOf(RANGE, (...box) => {
      calls += 1;
      return diagonal(...box);
    });
    counter.count(1 / 4);
    counter.count(1 / 4);
    counter.cells(1 / 4);
    expect(calls).toBe(16);
    expect(counter.worked()).toBe(1);
  });

  it("has no grid for a side that is no side or makes more cells than can be seen", () => {
    expect(gridOf(RANGE, 0)).toBeNull();
    expect(gridOf(RANGE, -1)).toBeNull();
    expect(gridOf(RANGE, 1 / 1000)).toBeNull();
    expect(gridOf(RANGE, 1 / 4)).toEqual({ cols: 4, rows: 4 });
    expect(gridOf(RANGE, 1 / Math.sqrt(MOST_CELLS))).not.toBeNull();
    expect(counterOf(RANGE, diagonal).count(1 / 1000)).toBe(0);
  });

  const book = new Book(wordOf);
  const counter = counterOf(RANGE, diagonal);
  const sides = [1 / 2, 1 / 4, 1 / 8];
  const made: { grid: string; count: (size: number) => number }[] = [];
  const plan: Plan = {
    id: "boxes",
    layout: "solo",
    acts: ["side"],
    build: (s) => {
      const cells = s.cells(s.lay.chart, RANGE, counter, 1 / 2, { act: "side", sizes: sides });
      made.push(cells);
      const shown = s.num(s.lay.side.x0, s.lay.side.y1, 0, { solo: true, whole: true });
      s.link(shown, "value", (read) => cells.count(read.value(cells.grid, "size")));
      return [cells.grid, shown];
    },
  };
  const steps = stepsOf(book, [plan]);
  const scene = defineScene({ items: book.items, narrow: NARROW, wide: WIDE, camera: true, steps, acts: actsOf(book, { side: 1 / 2 }), links: book.links });

  it("sets its side by an act and gives the counter its number from the picture", () => {
    for (const side of sides) {
      const state = settle(scene, { step: 0, values: { side }, t: 0 });
      expect(valuesOf(state, made[0].grid).size).toBeCloseTo(side, 9);
      const shown = Object.keys(book.items).find((n) => book.items[n].kind === "number") as string;
      expect(valuesOf(state, shown).value).toBe(1 / side);
    }
    // the wide and the narrow sheet name the same grid
    expect(made[0].grid).toBe(made[1].grid);
  });

  it("asks for the cells of its sides ahead of the reader, one step before", () => {
    const fresh = counterOf(RANGE, diagonal);
    const own = new Book(wordOf);
    const ahead = stepsOf(own, [{ id: "a", layout: "solo", build: (s) => [s.cells(s.lay.chart, RANGE, fresh, 1 / 2, { sizes: sides }).grid] }]);
    expect(fresh.worked()).toBe(0);
    for (const need of ahead[0].needs ?? []) need();
    expect(fresh.worked()).toBe(sides.length);
  });

  it("declares the whole plane it occupies, so the lines and cells inside it are not nobody's to the check of layout", () => {
    const { pen, st } = stageAt(false);
    const def = cellsOf(RANGE, counterOf(RANGE, diagonal), () => "#00f", () => "#888");
    const marks = def.marks?.({ pen, st }, { x0: 10, y0: 10, x1: 50, y1: 30, size: 1 / 4 });
    expect(marks).toEqual([{ box: { x0: 10, y0: 10, x1: 50, y1: 30 } }]);
    // a label over a line inside the grid is told it stands on the grid
    expect(clearance({ x0: 28, y0: 19, x1: 32, y1: 21 }, (marks ?? [])[0])).toBeLessThan(0);
    // a side that makes no grid declares nothing
    expect(def.marks?.({ pen, st }, { x0: 10, y0: 10, x1: 50, y1: 30, size: 0 })).toEqual([]);
  });

  it("draws the cells that hold the figure filled, and the lines of the grid", () => {
    const { pen, st } = stageAt(false);
    const [filled, lines] = [[] as number[], [] as number[]];
    pen.ctx.fillRect = (...box: number[]) => void filled.push(box.length);
    pen.line = (pts: [number, number][]) => void lines.push(pts.length);
    const def = cellsOf(RANGE, counterOf(RANGE, diagonal), () => "#00f", () => "#888");
    def.draw({ pen, st }, { x0: 10, y0: 10, x1: 50, y1: 30, size: 1 / 4 });
    expect(filled).toHaveLength(4);
    // five lines each way
    expect(lines).toHaveLength(10);
  });
});

describe("The layer for a heavy picture", () => {
  function surfaces() {
    const made: { puts: number }[] = [];
    const make = (): Surface => {
      const own = { puts: 0 };
      made.push(own);
      return { put: () => void (own.puts += 1), image: {} as CanvasImageSource };
    };
    return { made, make };
  }

  it("works the heavy part out once and colours it once, however many frames it is drawn in", () => {
    const { made, make } = surfaces();
    let worked = 0;
    const raster = rasterOf({
      cols: 4,
      rows: 2,
      compute: () => {
        worked += 1;
        return [1, 2, 3];
      },
      colour: (data, cells) => cells.fill(data[0]),
      surface: make,
    });
    const { pen, st } = stageAt(false);
    const drawn: number[] = [];
    pen.ctx.drawImage = (_image: unknown, ...box: number[]) => void drawn.push(box.length);
    for (let frame = 0; frame < 30; frame += 1) (raster.item.draw as (ctx: unknown, p: Record<string, number>) => void)({ pen, st }, { x0: 10, y0: 10, x1: 50, y1: 30 });
    expect(drawn).toHaveLength(30);
    expect(worked).toBe(1);
    expect(raster.stats()).toEqual({ computed: 1, coloured: 1, drawn: 30 });
    expect(made).toHaveLength(1);
    expect(made[0].puts).toBe(1);
  });

  it("colours the bitmap again when the colours it depends on change, and does not work the heavy part out again", () => {
    const { make } = surfaces();
    let theme = "light";
    const raster = rasterOf({ cols: 2, rows: 2, compute: () => 7, colour: (n, cells) => cells.fill(n), stamp: () => theme, surface: make });
    const { pen, st } = stageAt(false);
    const draw = () => (raster.item.draw as (ctx: unknown, p: Record<string, number>) => void)({ pen, st }, { x0: 0, y0: 0, x1: 10, y1: 10 });
    draw();
    draw();
    theme = "dark";
    draw();
    draw();
    expect(raster.stats()).toMatchObject({ computed: 1, coloured: 2, drawn: 4 });
  });

  it("works where the browser has no canvas to draw on (jsdom has no ImageData and no 2d context): it keeps its data and draws nothing", () => {
    expect(typeof ImageData).toBe("undefined");
    const raster = rasterOf({ cols: 2, rows: 2, compute: () => 5, colour: () => {} });
    const { pen, st } = stageAt(false);
    const drawn: number[] = [];
    pen.ctx.drawImage = () => void drawn.push(1);
    const draw = raster.item.draw as (ctx: unknown, p: Record<string, number>) => void;
    expect(() => draw({ pen, st }, { x0: 0, y0: 0, x1: 10, y1: 10 })).not.toThrow();
    expect(raster.data()).toBe(5);
    expect(raster.stats()).toEqual({ computed: 1, coloured: 0, drawn: 0 });
    expect(drawn).toEqual([]);
    expect(canvasSurface(2, 2)).toBeNull();
  });

  it("declares its frame, a line a tie may cross, and not its area", () => {
    const { make } = surfaces();
    const raster = rasterOf({ cols: 2, rows: 2, compute: () => 1, colour: () => {}, surface: make });
    const { pen, st } = stageAt(false);
    const marks = raster.item.marks?.({ pen, st }, { x0: 10, y0: 10, x1: 50, y1: 30 });
    expect(marks).toHaveLength(1);
    expect(marks?.[0]).toMatchObject({ through: true, pts: [[10, 10], [50, 10], [50, 30], [10, 30], [10, 10]] });
  });

  it("leaves a context that cannot draw an image alone", () => {
    const { make } = surfaces();
    const raster = rasterOf({ cols: 2, rows: 2, compute: () => 1, colour: () => {}, surface: make });
    const { pen, st } = stageAt(false);
    (pen.ctx as unknown as Record<string, unknown>).drawImage = undefined;
    expect(() => (raster.item.draw as (ctx: unknown, p: Record<string, number>) => void)({ pen, st }, { x0: 0, y0: 0, x1: 10, y1: 10 })).not.toThrow();
  });

  it("is prepared ahead of the reader, one step before the one that shows it", () => {
    const { make } = surfaces();
    let worked = 0;
    const raster = rasterOf({ cols: 2, rows: 2, compute: () => (worked += 1), colour: () => {}, surface: make });
    const book = new Book(wordOf);
    const steps = stepsOf(book, [
      { id: "first", layout: "solo", build: (s) => [s.dot(10, 10)] },
      { id: "second", layout: "solo", build: (s) => [s.layer(s.lay.chart, raster)] },
    ]);
    expect(steps[0].needs ?? []).toHaveLength(0);
    expect(steps[1].needs).toHaveLength(1);
    expect(worked).toBe(0);
    steps[1].needs?.[0]();
    expect(worked).toBe(1);
  });

  it("is drawn under every item of the scene, though it is named after them", () => {
    const { make } = surfaces();
    const raster = rasterOf({ cols: 2, rows: 2, compute: () => 1, colour: () => {}, surface: make });
    const book = new Book(wordOf);
    const steps = stepsOf(book, [{ id: "set", layout: "solo", build: (s) => [s.seg(10, 10, 30, 10), s.layer(s.lay.chart, raster)] }]);
    const scene = defineScene({ items: book.items, narrow: NARROW, wide: WIDE, camera: true, steps, links: book.links });
    const order: string[] = [];
    const pen = stubPen(774, 448);
    pen.line = () => void order.push("line");
    pen.ctx.drawImage = () => void order.push("image");
    drawScene(pen, scene, settle(scene, { step: 0, values: {}, t: 0 }));
    expect(order.indexOf("image")).toBeGreaterThanOrEqual(0);
    expect(order.indexOf("image")).toBeLessThan(order.indexOf("line"));
  });

  it("is shared by the steps that name it, so it stays where the next step has it too", () => {
    const { make } = surfaces();
    const raster = rasterOf({ cols: 2, rows: 2, compute: () => 1, colour: () => {}, surface: make });
    const book = new Book(wordOf);
    const steps = stepsOf(book, [
      { id: "a", layout: "solo", build: (s) => [s.layer(s.lay.chart, raster)] },
      { id: "b", layout: "solo", build: (s) => [s.layer(s.lay.chart, raster)] },
    ]);
    expect(Object.keys(steps[0].pose)).toEqual(Object.keys(steps[1].pose));
    expect(steps[0].cues ?? []).toEqual([]);
  });
});

describe("The segment and the arrow", () => {
  const book = new Book(wordOf);
  const parts: Record<string, string[]> = {};
  const steps = stepsOf(book, [
    {
      id: "lines",
      layout: "solo",
      build: (s) => {
        const names = [s.seg(10, 10, 30, 10), s.seg(10, 12, 30, 12, { off: true }), s.arrow(10, 20, 30, 20), s.arrow(10, 22, 30, 22, { off: true }), s.arrow(10, 24, 30, 24, { hide: true })];
        parts[s.narrow ? "narrow" : "wide"] = names;
        return names.slice(0, 1);
      },
    },
  ]);
  const cuesOf = (name: string) => (steps[0].cues ?? []).filter((c) => c.item === name);

  it("brings a segment in with a cue, and leaves one with `off` at no opacity for an act or a link to bring in", () => {
    const [shown, off] = parts.wide;
    expect(cuesOf(shown).map((c) => c.prop)).toEqual(["alpha"]);
    expect(steps[0].pose[off]).toMatchObject({ alpha: 0 });
    expect(cuesOf(off)).toEqual([]);
  });

  it("makes an arrow an item of the engine, that comes in like a dot, and with `off` stays out", () => {
    const [, , arrow, off] = parts.wide;
    expect(book.items[arrow].kind).toBe("custom");
    expect(steps[0].pose[arrow]).toMatchObject({ x0: 10, y0: 20, x1: 30, y1: 20, alpha: 0 });
    expect(cuesOf(arrow).map((c) => c.prop)).toEqual(["alpha"]);
    expect(cuesOf(off)).toEqual([]);
  });

  it("leaves an arrow out on a phone with `hide`, and names the same items on both stages", () => {
    const hidden = parts.wide[4];
    expect(steps[0].narrow?.[hidden]).toEqual({ alpha: 0 });
    expect(parts.narrow).toEqual(parts.wide);
  });

  it("draws a line and a head at its end", () => {
    const { pen, st } = stageAt(false);
    const lines: number[] = [];
    pen.line = (pts: [number, number][]) => void lines.push(pts.length);
    arrowOf(() => "#000", 1).draw({ pen, st }, { x0: 10, y0: 10, x1: 30, y1: 10 });
    expect(lines).toEqual([2, 2, 2]);
  });
});

describe("The free place for a label", () => {
  const size = { w: 12, h: 2 };
  const bounds = { x0: 0, y0: 0, x1: 100, y1: 45 };
  const around = (c: Point, s = size) => ({ x0: c[0] - s.w / 2, y0: c[1] - s.h / 2, x1: c[0] + s.w / 2, y1: c[1] + s.h / 2 });

  it("takes the place nearest the point that keeps the clear space from every mark and stays in the room", () => {
    const marks = [{ pts: [[50, 20]] as Point[], r: 1 }, { pts: [[40, 22], [70, 22]] as Point[], r: 0.3 }, { box: { x0: 52, y0: 10, x1: 80, y1: 14 } }];
    const c = freeSpot([50, 20], size, bounds, marks, 1);
    for (const m of marks) expect(clearance(around(c), m)).toBeGreaterThanOrEqual(1 - 1e-9);
    expect(c[0] - size.w / 2).toBeGreaterThanOrEqual(0);
    expect(Math.hypot(c[0] - 50, c[1] - 20)).toBeLessThan(15);
  });

  it("stays in the room when the point is at its edge, and gives the place that keeps most of the clear space when none keeps it all", () => {
    const edge = freeSpot([99, 44], size, bounds, [], 1);
    expect(edge[0] + size.w / 2).toBeLessThanOrEqual(100);
    expect(edge[1] + size.h / 2).toBeLessThanOrEqual(45);
    const crowded = [{ box: { x0: 0, y0: 0, x1: 100, y1: 45 } }];
    expect(freeSpot([50, 20], size, bounds, crowded, 1)).toHaveLength(2);
  });

  for (const narrow of [false, true]) {
    const lay = layOf(narrow);
    const make = () => new Sheet("room", lay, 0, new Book(wordOf));

    it(`asks the sheet for a place that clears what the step has put down, on the ${narrow ? "narrow" : "wide"} stage`, () => {
      const s = make();
      const [cx, cy] = [(lay.full.x0 + lay.full.x1) / 2, (lay.full.y0 + lay.full.y1) / 2];
      s.dot(cx, cy);
      s.seg(cx - 20, cy - 1, cx + 20, cy - 1);
      s.lit(cx + 4, cy + 3, "text");
      const c = s.room("Note", [cx, cy]);
      const h = unitsOf(narrow, TEXT_SIZES.label);
      const box = around(c, { w: 4 * 0.6 * h, h });
      for (const m of s.standing()) expect(clearance(box, m)).toBeGreaterThanOrEqual(spaceAt(unitPx(narrow)).gap - 1e-9);
      expect(c[0]).toBeGreaterThan(lay.full.x0);
      expect(c[0]).toBeLessThan(lay.full.x1);
    });

    it(`puts the text of a word of the page at the free place and keeps two such labels apart, on the ${narrow ? "narrow" : "wide"} stage`, () => {
      const s = make();
      const [cx, cy] = [(lay.full.x0 + lay.full.x1) / 2, (lay.full.y0 + lay.full.y1) / 2];
      const first = s.free("note", [cx, cy]);
      const second = s.free("right", [cx, cy]);
      expect(s.pose[first].text).toBe("Note");
      expect(s.pose[second].text).toBe("Right");
      expect(s.book.words.has("note")).toBe(true);
      expect([...s.words].sort()).toEqual(["note", "right"]);
      const [a, b] = [s.pose[first], s.pose[second]];
      const h = unitsOf(narrow, TEXT_SIZES.label);
      const apart = Math.max(Math.abs(Number(a.x) - Number(b.x)) - (4 + 5) * 0.3 * h, Math.abs(Number(a.y) - Number(b.y)) - h);
      expect(apart).toBeGreaterThan(0);
    });
  }

  it("does not count an item left out on a phone as one that stands there", () => {
    const s = new Sheet("room", layOf(true), 0, new Book(wordOf));
    s.dot(50, 50, { hide: true });
    s.dot(60, 50);
    expect(s.standing()).toHaveLength(1);
  });
});

describe("The small measures every chapter takes", () => {
  const [wide, narrow] = [new Sheet("m", layOf(false), 0, new Book(wordOf)), new Sheet("m", layOf(true), 0, new Book(wordOf))];

  it("measures a text on the stage of the sheet: its height by kind, its width by its glyphs, the gap to the thing it names in pixels", () => {
    for (const s of [wide, narrow]) {
      expect(heightOf(s, "number")).toBeCloseTo(unitsOf(s.narrow, TEXT_SIZES.number), 9);
      expect(widthOf(s, "abcd", "label")).toBeCloseTo(4 * 0.6 * heightOf(s, "label"), 9);
      expect(nameGap(s) * unitPx(s.narrow)).toBeCloseTo(10, 9);
    }
    // a phone's text is as many pixels as a wide stage's, so it is taller in stage units
    expect(heightOf(narrow, "main")).toBeGreaterThan(heightOf(wide, "main"));
  });

  it("writes a number with a fixed count of digits in the decimal sign of the language of the page", () => {
    expect(fixedOf(2)(6)).toMatch(/^6[.,]00$/);
    expect(fixedTo(6, 2, "ru")).toBe("6,00");
    expect(fixedTo(6, 2, "fr")).toBe("6,00");
    expect(fixedTo(6, 2, "en")).toBe("6.00");
    expect(fixedTo(-0.5, 1, "ko")).toBe("−0.5");
    expect(fixedTo(2.005, 0, "en")).toBe("2");
  });

  it("sets the number of a sheet with `fixed` digits, zeros kept, and with `digits` as the most", () => {
    const s = new Sheet("fixed", layOf(false), 0, new Book(wordOf));
    const [fixed, most] = [s.num(10, 10, 6, { fixed: 2 }), s.num(20, 10, 6, { digits: 2 })];
    const [a, b] = [s.book.items[fixed], s.book.items[most]];
    if (a.kind !== "number" || b.kind !== "number") throw new Error("a number is a number item");
    expect(a.format(6)).toBe(fixedTo(6, 2));
    expect(a.format(6)).toMatch(/^6[.,]00$/);
    expect(b.format(6)).toBe("6");
    expect(fixed).not.toBe(most);
  });

  it("fits a figure of a shape into an area, as large as it can be and centred", () => {
    const area = { x0: 0, y0: 0, x1: 100, y1: 40 };
    const tall = fitFigure(area, 2);
    expect([tall.y1 - tall.y0, tall.x1 - tall.x0, (tall.x0 + tall.x1) / 2]).toEqual([40, 20, 50]);
    const flat = fitFigure(area, 0.1);
    expect([flat.x1 - flat.x0, flat.y1 - flat.y0, (flat.y0 + flat.y1) / 2]).toEqual([100, 10, 20]);
  });

  it("declares a long line by at least half its points and by the last", () => {
    const line = Array.from({ length: 5001 }, (_, i): Point => [i, 0]);
    const { st } = stageAt(false);
    const marked = lineMark(line, st, 2);
    if (!("pts" in marked)) throw new Error("a line is declared by points");
    expect(marked.pts.length * 2).toBeGreaterThanOrEqual(line.length);
    expect(marked.pts.at(-1)).toEqual([5000, 0]);
    expect(lineMark(line.slice(0, 100), st, 2)).toMatchObject({ pts: line.slice(0, 100) });
  });
});

describe("The axes of a graph that does not start at zero", () => {
  const drawn = (spec: AxesSpec) => {
    const { pen, st } = stageAt(false);
    const box = { x0: 20, y0: 10, x1: 80, y1: 40 };
    // the lines the axes declare, in stage units: the two axes first, then their ticks
    const lines = (axesOf(spec).marks?.({ pen, st }, box) ?? []).flatMap((m) => ("pts" in m ? [m.pts] : []));
    return { lines, box, st };
  };
  const inside = (lines: Point[][], box: { x0: number; y0: number; x1: number; y1: number }) =>
    lines.every((pts) => pts.every(([x, y]) => x >= box.x0 - 2 && x <= box.x1 + 1e-9 && y >= box.y0 - 1.5 && y <= box.y1 + 1e-9));

  it("crosses at zero where the range holds it, and at the nearest end of the range where it does not", () => {
    expect(crossOf({ xMax: 4, yMin: -2, yMax: 6 })).toEqual([0, 0]);
    expect(crossOf({ xMin: 3, xMax: 9, yMin: 1, yMax: 2 })).toEqual([3, 1]);
    expect(crossOf({ xMin: -9, xMax: -3, yMin: -2, yMax: -1 })).toEqual([-3, -1]);
    expect(crossOf({ xMin: 3, xMax: 9, yMin: 1, yMax: 2, crossX: 5, crossY: 1.5 })).toEqual([5, 1.5]);
  });

  it("draws the axes of a range from 3 to 9 and from 1 to 2 inside the box, the vertical one at the low end of the first", () => {
    const { lines, box } = drawn({ xMin: 3, xMax: 9, yMin: 1, yMax: 2, xTicks: [3, 6, 9], yTicks: [1, 1.5, 2] });
    expect(inside(lines, box)).toBe(true);
    expect(lines[0]).toEqual([[20, 10], [80, 10]]);
    expect(lines[1]).toEqual([[20, 10], [20, 40]]);
  });

  it("keeps the axes of a graph that starts at zero where they were", () => {
    const { lines } = drawn({ xMax: 4, yMin: 0, yMax: 16, xTicks: [1], yTicks: [4] });
    expect(lines[0]).toEqual([[20, 10], [80, 10]]);
    expect(lines[1]).toEqual([[20, 10], [20, 40]]);
  });

  it("gives a line of numbers that needs no graph, from its first number to its last, with a tick and a number at each", () => {
    const book = new Book(wordOf);
    const s = new Sheet("line", layOf(false), 0, book);
    const line = numberLine(s, 3, 9, 20, 80, 20, [3, 6, 9], { ink: [6], named: "note" });
    expect([line.at(3), line.at(9), line.at(6)]).toEqual([20, 80, 50]);
    expect(Object.keys(s.pose).filter((n) => book.items[n].kind === "number")).toHaveLength(3);
    expect(book.words.has("note")).toBe(true);
    expect(s.pose[line.axis]).toMatchObject({ x0: 20, x1: 80, y0: 20, y1: 20 });
  });
});

describe("The shared code names no sentence of a chapter", () => {
  it("holds no Cyrillic text outside its comments", () => {
    const dir = path.resolve(process.cwd(), "src/scenes/stage");
    const files = [...readdirSync(dir), ...readdirSync(path.join(dir, "kinds")).map((f) => `kinds/${f}`)].filter((f) => f.endsWith(".ts"));
    const code = (file: string) =>
      readFileSync(path.join(dir, file), "utf8")
        .split("\n")
        .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line));
    expect(files.length).toBeGreaterThan(30);
    for (const file of files) expect(code(file).filter((line) => /[А-Яа-яЁё]/.test(line))).toEqual([]);
  });
});
