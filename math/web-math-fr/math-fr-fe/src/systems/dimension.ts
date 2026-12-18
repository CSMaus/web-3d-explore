import { boxDim } from "@/systems/ifs";
import { COAST_SEED, COPIES, kochPoints, modelCoastLine } from "@/systems/similar";
import type { Coast as SimilarCoast, Point } from "@/systems/similar";

/**
 * the numbers of the chapter on dimension (chapter 2 of the fractals topic): the copies an enlargement of a segment, a square and a cube is made of, the power that
 * fits a number of copies, the dimension of the three figures of chapter 1 from their copies, the model coasts of different roughness, and the dimension of a figure
 * from its boxes. every number a picture shows is worked out here, and `src/story.fractals.dimension.numbers.test.ts` holds them to the table of the chapter.
 * the boxes are counted by `boxDim` of `src/systems/ifs.ts` only: there is no second count
 */

// --- the copies of an enlargement ---

/** the dimensions of the segment, the square and the cube, and the enlargements the chapter tries */
export const SHAPE_DIMS = [1, 2, 3] as const;
export const ZOOMS = [2, 3, 4] as const;

/** how many copies of the figure an enlargement of it by `zoom` is made of, when the figure has this dimension */
export const copiesOf = (zoom: number, dimension: number): number => zoom ** dimension;

/** the copies of the segment, the square and the cube in an enlargement */
export const shapeCopies = (zoom: number): number[] => SHAPE_DIMS.map((d) => copiesOf(zoom, d));

/** the power of the enlargement that gives a number of copies: log of the copies over log of the enlargement */
export const dimensionOf = (copies: number, zoom: number): number => Math.log(copies) / Math.log(zoom);

// --- the power of the Koch curve, found by trying ---

/** the enlargement and the copies of the Koch curve, and the value the power D of `3 ^ D` is tried against */
export const KOCH_ZOOM = COPIES.koch.ratio;
export const KOCH_COPIES = COPIES.koch.copies;
/** the powers the slider of step 8 takes: from 1 to 2 in hundredths */
export const TRY_FROM = 1;
export const TRY_TO = 2;
export const TRY_STEP = 0.01;
/** the number the enlargement 3 gives at the power D */
export const tryValue = (power: number): number => KOCH_ZOOM ** power;
/** how far from the goal a value may be and still be drawn as reached: the one hundredth step of the slider moves it by more than a hundredth of the goal */
export const TRY_REACHED = 0.02;

/** the dimensions of the three figures of chapter 1 from their copies */
export const FIGURE_DIMS = {
  koch: dimensionOf(COPIES.koch.copies, COPIES.koch.ratio),
  sieve: dimensionOf(COPIES.sieve.copies, COPIES.sieve.ratio),
  dust: dimensionOf(COPIES.dust.copies, COPIES.dust.ratio),
} as const;

// --- the model coast ---

/** the dimensions of the three real coasts the chapter names: South Africa and Britain by Richardson, Norway by Feder */
export const REAL_COASTS = [
  { id: "za", dimension: 1.02, source: "Richardson" },
  { id: "gb", dimension: 1.25, source: "Richardson" },
  { id: "no", dimension: 1.52, source: "Feder" },
] as const;

/** the seed all the model coasts of the chapter are drawn from: the same walk, rougher with the dimension, so the coast of dimension 1.25 is the coast of chapter 1 */
export const COASTS_SEED = COAST_SEED;

export type Coast = SimilarCoast;

/** the model coast of a given dimension: a line without crossings, made in `src/systems/similar.ts` where the coast of chapter 1 is made, once for a dimension and a seed */
export const modelCoastOf = (dimension: number, seed: number = COASTS_SEED): Coast => modelCoastLine(dimension, seed);

/** the model coast of one of the three real coasts */
export const coastOfReal = (id: (typeof REAL_COASTS)[number]["id"]): Coast => modelCoastOf(REAL_COASTS.find((c) => c.id === id)?.dimension ?? 1);

// --- the dimension of a figure from its boxes ---

/** the dimension of a line of points, by the boxes `boxDim` counts: the slope of the log of the boxes it touches against the log of their side */
export function boxDimensionOf(pts: readonly Point[]): number | null {
  const [xs, ys] = [Float64Array.from(pts, (p) => p[0]), Float64Array.from(pts, (p) => p[1])];
  return boxDim(xs, ys, pts.length);
}

/** the factor the number of boxes a figure touches grows by when the boxes are halved: two to the power of its dimension */
export const growthOf = (dimension: number): number => 2 ** dimension;

/** the steps of the Koch curve the boxes of the chapter are counted on: fine enough for a box of a hundred and twentieth of its width */
export const KOCH_BOX_LEVEL = 7;
export const kochBoxDimension = (): number | null => boxDimensionOf(kochPoints(KOCH_BOX_LEVEL));
