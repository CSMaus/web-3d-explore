import { textsOf } from "@/explain/texts";
import { language } from "@/lib/lang";

/**
 * every reader-facing word of the page on diffusion-limited aggregation comes from the approved file of the language of the page; a text that is
 * not approved yet shows its id in square brackets
 */
const PAGE = "fractals/dla";
const approved = textsOf(PAGE, language());

/** the approved text of a label, a control or a picture label, or its id in brackets */
export const word = (id: string): string => approved?.labels[id]?.trim() || `[${id}]`;

/** the ids of the words the scene has asked for, filled while the scene is built */
export const WORDS = new Set<string>();
