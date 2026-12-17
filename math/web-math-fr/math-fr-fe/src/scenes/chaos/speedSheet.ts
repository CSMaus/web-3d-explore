import { WORDS, word } from "@/scenes/chaos/speedText";
import { Book, Sheet as StageSheet } from "@/scenes/stage/sheet";
import type { Lay } from "@/scenes/stage/sheet";

/**
 * the sheet of a step of this page is the shared one of the stage (`src/scenes/stage/sheet.ts`) with the words of this page: the builder, its
 * ready parts, the sizes of text and the colours of the roles are the stage's, and this file only gives them this page's book
 */
export type { Base, Box, Lay } from "@/scenes/stage/sheet";
export type { Tone } from "@/scenes/stage/roles";

/** the items, links and acts of the page, filled while its sheets are built */
export const BOOK = new Book((id) => {
  WORDS.add(id);
  return word(id);
});
export const ITEMS = BOOK.items;
export const LINKS = BOOK.links;
export const ACTS = BOOK.acts;

export class Sheet extends StageSheet {
  constructor(id: string, lay: Lay, parity: number) {
    super(id, lay, parity, BOOK);
  }
}
