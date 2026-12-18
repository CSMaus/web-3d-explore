import { WORDS, word } from "@/scenes/fractals/dlaText";
import { Book } from "@/scenes/stage/sheet";

/**
 * the book of the page on diffusion-limited aggregation: the shared builder of the stage (`src/scenes/stage/sheet.ts`) with the words of this page. the builder, its
 * ready parts, the sizes of text and the colours of the roles are the stage's; this file only gives them this page's words
 */
export type { Base, Box, Lay, Plan, Sheet } from "@/scenes/stage/sheet";
export type { Tone } from "@/scenes/stage/roles";

/** the items, links and acts of the page, filled while its sheets are built */
export const BOOK = new Book((id) => {
  WORDS.add(id);
  return word(id);
});
