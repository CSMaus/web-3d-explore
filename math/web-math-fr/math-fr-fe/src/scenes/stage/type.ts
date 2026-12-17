import type { Stage } from "@/scenes/kit";

/** the kinds of text on a picture */
export type Role = "label" | "number" | "main" | "head" | "reading";

// the size of each kind of text in screen pixels: on a wide canvas, then on a narrow one; a reading (the dial's, the odometer's) is a number and a half
const PIXELS: Record<Role, { wide: number; narrow: number }> = {
  label: { wide: 13, narrow: 13 },
  number: { wide: 13, narrow: 13 },
  main: { wide: 20, narrow: 18 },
  head: { wide: 13, narrow: 13 },
  reading: { wide: 20, narrow: 20 },
};
// the size of a line of calculation, a formula smaller than the main record, in pixels on both widths
export const CALC_PIXELS = 14;
// no text on a picture is smaller than this in pixels
export const LEAST_PIXELS = 13;

/** the size of a kind of text in screen pixels on this stage */
export const pixelsOf = (st: Stage, role: Role): number => Math.max(LEAST_PIXELS, st.narrow ? PIXELS[role].narrow : PIXELS[role].wide);

// the size of every kind of text in stage units on a stage without a camera
const PLAIN_UNITS = 2.2;

/** the size of a kind of text in stage units: with a camera, the pixels it is set in on this stage, whatever the unit; without one, the same size for every kind */
export const sizeOf = (st: Stage, role: Role): number => (st.camera ? pixelsOf(st, role) / st.unit : PLAIN_UNITS);
