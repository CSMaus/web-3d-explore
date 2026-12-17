import { WORDS, word } from "@/scenes/chaos/rosslerText";
import { Book } from "@/scenes/stage/sheet";

/**
 * the book of this page: the shared builder of the stage (`src/scenes/stage/sheet.ts`) with the words of this page. the builder, its ready
 * parts, the sizes of text and the colours of the roles are the stage's; this file only gives them the words of the page
 */
export const BOOK = new Book((id) => {
  WORDS.add(id);
  return word(id);
});
