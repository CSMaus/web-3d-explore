import { textsOf } from "@/explain/texts";
import { language } from "@/lib/lang";
import { Book } from "@/scenes/stage/sheet";

/**
 * the book of the page on Julia sets: the shared builder of the stage (`src/scenes/stage/sheet.ts`) with the words of this page. every reader-facing word comes from
 * the approved file of the language of the page; a text that is not approved yet shows its id in square brackets
 */
export type { Base, Box, Lay, Plan, Sheet } from "@/scenes/stage/sheet";
export type { Tone } from "@/scenes/stage/roles";

const PAGE = "fractals/julia";
const approved = textsOf(PAGE, language());

/** the approved text of a label, a control or a picture label, or its id in brackets */
export const word = (id: string): string => approved?.labels[id]?.trim() || `[${id}]`;

/** the approved text of a line of the page: title, question, leads or where */
export const pageWord = (key: "title" | "question" | "leads" | "where"): string => approved?.page[key]?.trim() || `[${key}]`;

/** the ids of the words the scene has asked for, filled while the scene is built */
export const WORDS = new Set<string>();

/** the items, links and acts of the page, filled while its sheets are built */
export const BOOK = new Book((id) => {
  WORDS.add(id);
  return word(id);
});
