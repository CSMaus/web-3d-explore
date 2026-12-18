import { IFS_PRESETS } from "@/systems/ifs";
import { rngFrom } from "@/systems/scaling";
import { COASTS_SEED, KOCH_BOX_LEVEL, boxDimensionOf, modelCoastOf } from "@/systems/dimension";
import { dustIntervals, kochPoints, sieveTriangles } from "@/systems/similar";
import type { Point } from "@/systems/similar";

/**
 * the figures the boxes of the chapter on dimension are counted on, and the cells they occupy at each side of a cell. a figure is a cloud of points in the unit of its own span
 * (its longer side is 1, its lower left corner is the origin), the same cloud `boxDim` of `src/systems/ifs.ts` counts the dimension of: there is no second count of the dimension.
 * the cells the figure occupies are the cells `boxDim` puts its points in (the point at the far edge stays in the last cell, which is the one cell where this differs from it)
 */

export type BoxId = "koch" | "sieve" | "dust" | "coast" | "fern";

export type BoxFigure = { id: BoxId; pts: Point[]; width: number; height: number };

/** how many cells lie across the span of a figure in the first grid and in the finest one: the cuts `boxDim` counts by are 8 to 128 */
export const BOX_FIRST = 8;
export const BOX_LAST = 128;
/** the times the cells are halved from the first grid to the finest: the most the button of the page can be pressed */
export const BOX_HALVINGS = Math.log2(BOX_LAST / BOX_FIRST);
/** the seed of the model coast the boxes of the chapter are counted on (not the seed of the coast of the first chapter): chosen so the count of boxes grows 2.3 to 2.5 times at every halving of the box from 8 across to 128, and the dimension by the boxes is 1.25 */
export const BOX_COAST_SEED = 394;
/** a grid is drawn only to the cell side where the cells are about a pixel wide, and a figure on a line has one row of cells */
const LEAST_HEIGHT = 1 / BOX_LAST;
const SAME = 1e-9;

/** the side of a cell after this many halvings, in the unit of the span of a figure */
export const sideAt = (halvings: number): number => 1 / (BOX_FIRST * 2 ** Math.round(halvings));

/** a cloud of points moved to the origin and scaled to a span of 1 */
function fitted(id: BoxId, raw: readonly Point[]): BoxFigure {
  const [x0, y0] = [Math.min(...raw.map((p) => p[0])), Math.min(...raw.map((p) => p[1]))];
  const span = Math.max(Math.max(...raw.map((p) => p[0])) - x0, Math.max(...raw.map((p) => p[1])) - y0);
  const pts = raw.map(([x, y]): Point => [(x - x0) / span, (y - y0) / span]);
  return { id, pts, width: Math.max(...pts.map((p) => p[0])), height: Math.max(LEAST_HEIGHT, ...pts.map((p) => p[1])) };
}

// the Sierpinski triangle: the corners and the middles of the sides of the triangles of the eighth step, which are smaller than the finest cell
const SIEVE_STEP = 8;
// the Cantor dust: the ends of the pieces of the eighth step
const DUST_STEP = 8;
// the fern: the points the four maps of the preset draw, from a fixed seed, so the picture is the same at every opening
const FERN_POINTS = 40000;
const FERN_SKIP = 20;
const FERN_SEED = 7;

function sievePoints(): Point[] {
  return sieveTriangles(SIEVE_STEP).flatMap(([a, b, c]): Point[] => [a, b, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]]);
}

function fernPoints(): Point[] {
  const maps = IFS_PRESETS["Barnsley fern"];
  const random = rngFrom(FERN_SEED);
  const total = maps.reduce((sum, m) => sum + m.p, 0);
  const out: Point[] = [];
  let [x, y] = [0, 0];
  for (let i = 0; i < FERN_POINTS + FERN_SKIP; i += 1) {
    let pick = random() * total;
    const map = maps.find((m) => (pick -= m.p) <= 0) ?? maps[maps.length - 1];
    [x, y] = [map.a * x + map.b * y + map.e, map.c * x + map.d * y + map.f];
    if (i >= FERN_SKIP) out.push([x, y]);
  }
  return out;
}

const made = new Map<string, BoxFigure>();

/** the figure of this id; the model coast is of the given dimension, from the given seed of its walk */
export function figureOf(id: BoxId, coastDimension = 1.25, seed: number = COASTS_SEED): BoxFigure {
  const key = id === "coast" ? `coast/${coastDimension}/${seed}` : id;
  const known = made.get(key);
  if (known) return known;
  const raw = id === "koch" ? kochPoints(KOCH_BOX_LEVEL) : id === "sieve" ? sievePoints() : id === "dust" ? dustIntervals(DUST_STEP).flatMap(([a, b]): Point[] => [[a, 0], [b, 0]]) : id === "fern" ? fernPoints() : modelCoastOf(coastDimension, seed).pts;
  const figure = fitted(id, raw);
  made.set(key, figure);
  return figure;
}

/** the dimension of a figure by its boxes: `boxDim`, the same count the pages of the iterated maps use */
export const boxesDimensionOf = (figure: BoxFigure): number | null => boxDimensionOf(figure.pts);

/** the columns and rows of the grid of this cell side over a figure */
export const gridSize = (figure: BoxFigure, size: number): { cols: number; rows: number } => ({ cols: Math.ceil(figure.width / size - SAME), rows: Math.ceil(figure.height / size - SAME) });

const keyOf = (i: number, j: number): number => i * 65536 + j;

const kept = new Map<BoxFigure, Map<string, Set<number>>>();

/** the cells of this side that hold a point of the figure, each as one number, kept once worked out */
export function occupiedOf(figure: BoxFigure, size: number): Set<number> {
  const own = kept.get(figure) ?? new Map<string, Set<number>>();
  kept.set(figure, own);
  const id = size.toPrecision(9);
  const known = own.get(id);
  if (known) return known;
  const { cols, rows } = gridSize(figure, size);
  const cells = new Set<number>();
  for (const [x, y] of figure.pts) cells.add(keyOf(Math.min(cols - 1, Math.floor(x / size + SAME)), Math.min(rows - 1, Math.floor(y / size + SAME))));
  own.set(id, cells);
  return cells;
}

/** how many cells of this side hold a point of the figure */
export const cellsHeld = (figure: BoxFigure, size: number): number => occupiedOf(figure, size).size;

/** whether the cell with these corners holds a point of the figure: the rule a grid of cells is given */
export const holds = (figure: BoxFigure) => (x0: number, y0: number, x1: number): boolean => {
  const size = x1 - x0;
  return occupiedOf(figure, size).has(keyOf(Math.round(x0 / size), Math.round(y0 / size)));
};

/** how many times as many cells hold the figure when the cells are halved from this side */
export const grewBy = (figure: BoxFigure, size: number): number => cellsHeld(figure, size / 2) / cellsHeld(figure, size);
