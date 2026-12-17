import { textsOf } from "@/explain/texts";
import { language } from "@/lib/lang";

/**
 * every reader-facing word of the page comes from the approved file of the language of the page; a text that is
 * not approved yet shows its task id in square brackets
 */
const PAGE = "chaos/speed";
const approved = textsOf(PAGE, language());

// the ids a word was asked for, by the text it came back as, so a text on the picture can be named by its id
const ASKED = new Map<string, string[]>();
const BRACKETED = /^\[(.+)\]$/;

/** the approved text of a label, a control or a picture label, or its id in brackets */
export const word = (id: string): string => {
  const text = approved?.labels[id]?.trim() || `[${id}]`;
  const known = ASKED.get(text) ?? [];
  if (!known.includes(id)) ASKED.set(text, [...known, id]);
  return text;
};

/** the ids of the words that came back as this text: the id itself for a text not approved yet, and every id that shares an approved text */
export const idsOfText = (text: string): string[] => ASKED.get(text) ?? (BRACKETED.exec(text) ? [(BRACKETED.exec(text) as RegExpExecArray)[1]] : []);

/** every text a word was asked for so far, as it stands on the picture: for a reading of what the items of the picture write by themselves */
export const askedTexts = (): string[] => [...ASKED.keys()];

/** the same text with the places `{{name}}` in it filled from `values` */
export const wordWith = (id: string, values: Record<string, string | number>): string =>
  word(id).replace(/\{\{(\w+)\}\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));

/** the approved text of a line of the page: title, question, leads or where */
export const pageWord = (key: "title" | "question" | "leads" | "where"): string => approved?.page[key]?.trim() || `[${key}]`;

/** the ids of the words the scene has asked for, filled while the scene is built */
export const WORDS = new Set<string>();
