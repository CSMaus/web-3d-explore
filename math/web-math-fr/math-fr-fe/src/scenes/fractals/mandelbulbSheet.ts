import { WORDS, word } from "@/scenes/fractals/mandelbulbText";
import { Book } from "@/scenes/stage/sheet";

/**
 * the book of the page on the three-dimensional set: the shared builder of the stage (`src/scenes/stage/sheet.ts`) with the words of this page. the second half of the
 * chapter (`mandelbulbB.ts`) names its steps on this same book, so the two halves are one scene
 */
export type { Base, Box, Lay, Plan, Sheet } from "@/scenes/stage/sheet";
export type { Tone } from "@/scenes/stage/roles";

/** the items, links and acts of the page, filled while its sheets are built */
export const BOOK = new Book((id) => {
  WORDS.add(id);
  return word(id);
});
