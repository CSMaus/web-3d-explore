import { word } from "@/scenes/chaos/lorenzText";
import { Book } from "@/scenes/stage/sheet";

/** the items, links and acts of the page, filled while its sheets are built */
export const BOOK = new Book((id) => word(id));

/** the ids of words that a custom item writes by itself: the book is told, so the check of the keys holds the approved files to them */
export const uses = (...ids: string[]): void => {
  for (const id of ids) BOOK.words.add(id);
};
