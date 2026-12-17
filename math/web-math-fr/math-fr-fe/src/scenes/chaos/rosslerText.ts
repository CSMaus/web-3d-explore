import { textsOf } from "@/explain/texts";
import { language } from "@/lib/lang";
import { plain } from "@/scenes/stage/plain";

/**
 * every reader-facing word of the page comes from the approved file of the language of the page; a text that is
 * not approved yet shows its id in square brackets
 */
const PAGE = "chaos/rossler";
const approved = textsOf(PAGE, language());

/** the approved text of a label or a control, or its id in brackets */
export const word = (id: string): string => approved?.labels[id]?.trim() || `[${id}]`;

/** the approved text of a line of the page: title, question, leads or where */
export const pageWord = (key: "title" | "question" | "leads" | "where"): string => approved?.page[key]?.trim() || `[${key}]`;

/** the ids of the words the scene has asked for, filled while the scene is built */
export const WORDS = new Set<string>();

/** the name of a setting with its number, as the picture and the controls write it: c = 2,5 */
export const settingText = (c: number): string => `c = ${plain(c)}`;
