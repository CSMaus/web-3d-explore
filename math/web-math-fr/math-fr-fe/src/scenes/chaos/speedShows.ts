import { HALVE_MOST, scene } from "@/scenes/chaos/speed";
import { askedTexts, idsOfText } from "@/scenes/chaos/speedText";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { fieldSizes } from "@/scenes/stage/field";
import type { State } from "@/scenes/stage/types";
import { extentsOf } from "@/test/stageField";
import { CHAPTER_IDS, GAP_ORDERS, SIDE_BEFORE } from "@/systems/derivative";
import type { ChapterId } from "@/systems/derivative";

/**
 * what the picture of each step shows, read from the scene: the settled picture of the step, the labels with their ids, the
 * formulas and the numbers it shows, in words for the model that writes the texts. nothing here is typed by hand, so it cannot
 * go stale; the explain script reads it each time it builds a request. plain functions of the scene, run under the test
 * runner, which gives the scene its canvas and its table of letter widths
 */
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
// an item is shown when it is drawn at this opacity or more
const SHOWN = 0.5;

// the controls under the text of a step, which the page and not the scene draws: the ids of their words
export const CONTROLS: Partial<Record<ChapterId, string[]>> = {
  squeeze: ["gap.slider", "side.after", "side.before"],
  back: ["halve.button"],
};

// the values of the acts of a step that change what its picture shows, besides the starting values: the gap of the squeeze, the pieces of the back
const VARIANTS: Partial<Record<ChapterId, Record<string, number>[]>> = {
  squeeze: [{ gap: GAP_ORDERS.max, side: SIDE_BEFORE }],
  back: Array.from({ length: HALVE_MOST }, (_, k) => ({ halve: k + 1 })),
};

const MINUS = /[-−]/g;
const SPACES = /\s+/g;

/** a text of the picture and the tex of a formula written alike, so they can be compared: colour commands, braces and spaces dropped, the tex words for the signs turned into the signs, every minus the same */
export const flat = (text: string): string =>
  text
    .replace(/\\textcolor\{[^}]*\}/g, "")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\[,;:! ]|~/g, " ")
    .replace(/[{}]/g, "")
    .replace(MINUS, "−")
    .replace(SPACES, "");

/** a formula as a line of signs, with its spaces kept */
const readable = (tex: string): string =>
  tex
    .replace(/\\textcolor\{[^}]*\}/g, "")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\[,;:! ]|~/g, " ")
    .replace(/[{}]/g, "")
    .replace(SPACES, " ")
    .trim();

/** the settled picture of a step with the starting values of its acts, and the values given over them */
export const stateOf = (id: ChapterId, values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });

// the canvases of the page: the phone is the first, the wide screen the last
const CANVASES = fieldSizes();
export const canvasOf = (narrow: boolean) => CANVASES[narrow ? 0 : CANVASES.length - 1];

/** the items of a state with what each really draws, as the page draws it on the canvas of this width */
export const drawnOf = (s: State, narrow: boolean) => {
  const { w, h } = canvasOf(narrow);
  return extentsOf(scene, s, w, h).items.filter((e) => e.alpha >= SHOWN);
};

const shown = (s: State, name: string) => readOf(scene, s).alpha(name) >= SHOWN;

/** the words an item of its own writes: the texts it draws, whole or broken into lines, that are a text some word was asked for, such as the names of an axis, the heads and the side of a table, the answer row */
const drawnWords = (lines: string[], known: string[]): string[] =>
  known.filter((text) => {
    const parts = text.trim();
    if (!parts) return false;
    for (let i = 0; i < lines.length; i += 1) {
      let joined = "";
      for (let j = i; j < lines.length; j += 1) {
        joined = joined ? `${joined} ${lines[j]}` : lines[j];
        if (joined === parts) return true;
        if (joined.length >= parts.length) break;
      }
    }
    return false;
  });

/** the texts of the labels a state shows, as they stand on the picture: the approved text of a word or its id in brackets, the label items first and then every word an item draws itself, on the canvas of this width */
export const shownWords = (s: State, narrow = false): string[] => {
  const labels = Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(s, name) && s.texts[name].trim() ? [s.texts[name]] : []));
  const drawn = drawnOf(s, narrow);
  const known = askedTexts();
  return [...labels, ...drawn.flatMap((e) => (e.kind === "custom" ? drawnWords(e.geometry.flatMap((g) => (g.kind === "text" && g.s.trim() ? [g.s.trim()] : [])), known) : []))];
};

/** the formulas a state shows, as their tex */
const shownFormulas = (s: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(s, name) ? [s.texts[name]] : []));

/** what a state writes with numbers: the numbers of the number items and every text an item of its own draws (the dials, the number line) */
const shownFigures = (s: State, narrow: boolean): string[] => [
  ...Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(s, name) ? [def.format(valuesOf(s, name).value)] : [])),
  ...drawnOf(s, narrow).flatMap((e) => (e.kind === "custom" ? e.geometry.flatMap((g) => (g.kind === "text" && g.s.trim() ? [g.s.trim()] : [])) : [])),
];

/** the texts of the shown items of a state, as they stand on the picture: labels, numbers, the tex of formulas, and every text an item of its own draws, all through `flat` */
export const shownTexts = (s: State, narrow = false): string[] => [...shownWords(s, narrow), ...shownFormulas(s), ...shownFigures(s, narrow)].map(flat);

/** the ids of the words that texts of the picture stand for */
export const wordIds = (texts: string[]): string[] => [...new Set(texts.flatMap(idsOfText))].sort();

const unique = (items: string[]): string[] => [...new Set(items.filter((item) => item.trim()))];
const naming = (lead: string, ids: string[]): string[] => (ids.length ? [`${lead} (подписи ${ids.join(", ")})`] : []);
const listing = (lead: string, items: string[]): string[] => (items.length ? [`${lead}: ${items.join("; ")}`] : []);

/** the lines of what a step shows: its labels by id, the controls under its text, its formulas and its numbers, over the starting values of its acts and each variant of them */
export function showsOf(): Record<ChapterId, string[]> {
  const out = {} as Record<ChapterId, string[]>;
  for (const id of CHAPTER_IDS) {
    const states = [stateOf(id), ...(VARIANTS[id] ?? []).map((values) => stateOf(id, values))];
    const words = unique(states.flatMap((s) => shownWords(s)));
    out[id] = [
      ...naming("надписи на картинке", [...new Set(words.flatMap(idsOfText))]),
      ...naming("элементы управления под текстом шага", CONTROLS[id] ?? []),
      ...listing("формулы на картинке", unique(states.flatMap(shownFormulas).map(readable))),
      ...listing("числа и записи, которые предметы рисуют сами", unique(states.flatMap((s) => shownFigures(s, false)))),
    ];
  }
  return out;
}
