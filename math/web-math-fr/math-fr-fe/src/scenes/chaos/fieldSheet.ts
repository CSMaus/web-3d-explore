import { WORDS, word } from "@/scenes/chaos/fieldText";
import { Book } from "@/scenes/stage/sheet";

/**
 * the book of the page: the shared builder of the stage (`src/scenes/stage/sheet.ts`) with the words of this page. the builder, its ready parts, the
 * sizes of text and the colours of the roles are the stage's; this file only gives them this page's book
 */
export const BOOK = new Book((id) => {
  WORDS.add(id);
  return word(id);
});
