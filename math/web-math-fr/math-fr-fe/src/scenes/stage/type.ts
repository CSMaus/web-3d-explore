import type { Stage } from "@/scenes/kit";

/** the kinds of text on a picture */
export type Role = "label" | "number" | "main" | "head" | "reading";

// the size of each kind of text in screen pixels, the same on a wide canvas and on a narrow one (the agreement of pack 7: label 16, number 18, main record 28, a reading of an instrument 28)
export const TEXT_PIXELS = { label: 16, number: 18, main: 28, head: 16, reading: 28 } as const satisfies Record<Role, number>;
const PIXELS: Record<Role, { wide: number; narrow: number }> = {
  label: { wide: TEXT_PIXELS.label, narrow: TEXT_PIXELS.label },
  number: { wide: TEXT_PIXELS.number, narrow: TEXT_PIXELS.number },
  main: { wide: TEXT_PIXELS.main, narrow: TEXT_PIXELS.main },
  head: { wide: TEXT_PIXELS.head, narrow: TEXT_PIXELS.head },
  reading: { wide: TEXT_PIXELS.reading, narrow: TEXT_PIXELS.reading },
};
// the sizes before pack 7, which a scene keeps only by naming `oldType` until its page is rebuilt on the sizes above
const OLD_PIXELS: Record<Role, { wide: number; narrow: number }> = {
  label: { wide: 13, narrow: 13 },
  number: { wide: 13, narrow: 13 },
  main: { wide: 20, narrow: 18 },
  head: { wide: 13, narrow: 13 },
  reading: { wide: 20, narrow: 20 },
};
// the size of a line of calculation, a formula smaller than the main record, in pixels on both widths
export const CALC_PIXELS = 14;
// no text on a picture is smaller than this in pixels
export const LEAST_PIXELS = 14;
export const OLD_LEAST_PIXELS = 13;

/** the size of a kind of text in screen pixels on this stage */
export const pixelsOf = (st: Stage, role: Role): number => {
  const [table, least] = st.oldType ? [OLD_PIXELS, OLD_LEAST_PIXELS] : [PIXELS, LEAST_PIXELS];
  return Math.max(least, st.narrow ? table[role].narrow : table[role].wide);
};

// the size of every kind of text in stage units on a stage without a camera
const PLAIN_UNITS = 2.2;

/** the size of a kind of text in stage units: with a camera, the pixels it is set in on this stage, whatever the unit; without one, the same size for every kind */
export const sizeOf = (st: Stage, role: Role): number => (st.camera ? pixelsOf(st, role) / st.unit : PLAIN_UNITS);
