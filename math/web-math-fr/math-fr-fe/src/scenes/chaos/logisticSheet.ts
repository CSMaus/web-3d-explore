import { WORDS, word } from "@/scenes/chaos/logisticText";
import { Book } from "@/scenes/stage/sheet";

/** the items, links and acts of the page, filled while its sheets are built; the words are those of this page's approved file */
export const BOOK = new Book((id) => {
  WORDS.add(id);
  return word(id);
});
