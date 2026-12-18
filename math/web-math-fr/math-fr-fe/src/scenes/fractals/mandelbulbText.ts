import { textsOf } from "@/explain/texts";
import { language } from "@/lib/lang";

/**
 * every reader-facing word of the page on the three-dimensional set comes from the approved file of the language of the page; a text that is
 * not approved yet shows its id in square brackets
 */
const PAGE = "fractals/mandelbulb";
const approved = textsOf(PAGE, language());

/** the approved text of a label, a control or a picture label, or its id in brackets */
export const word = (id: string): string => approved?.labels[id]?.trim() || `[${id}]`;

/** the same text with the places `{{name}}` in it filled from `values` */
export const wordWith = (id: string, values: Record<string, string | number>): string =>
  word(id).replace(/\{\{(\w+)\}\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));

/** the approved text of a line of the page: title, question, leads or where */
export const pageWord = (key: "title" | "question" | "leads" | "where"): string => approved?.page[key]?.trim() || `[${key}]`;

/** the ids of the words the scene has asked for, filled while the scene is built */
export const WORDS = new Set<string>();
