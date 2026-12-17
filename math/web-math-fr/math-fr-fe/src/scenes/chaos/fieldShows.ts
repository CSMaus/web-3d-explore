import { scene } from "@/scenes/chaos/field";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { fieldSizes } from "@/scenes/stage/field";
import type { State } from "@/scenes/stage/types";
import { extentsOf } from "@/test/stageField";
import { CHAPTER_IDS } from "@/systems/equation";
import type { ChapterId } from "@/systems/equation";

/**
 * what the picture of each step shows, read from the scene: the settled picture of the step, the labels, the formulas and the numbers it shows. nothing here
 * is typed by hand, so it cannot go stale; the test of the numbers of the page reads the picture through these functions, which run under the test runner,
 * which gives the scene its canvas and its table of letter widths
 */
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
// an item is shown when it is drawn at this opacity or more
const SHOWN = 0.5;

const MINUS = /[-−]/g;
const SPACES = /\s+/g;

/** a text of the picture and the tex of a formula written alike, so they can be compared: colour commands, braces and spaces dropped, the tex words for the signs turned into the signs, every minus the same */
export const flat = (text: string): string =>
  text
    .replace(/\\textcolor\{[^}]*\}/g, "")
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "·")
    .replace(/\\[,;:! ]|~/g, " ")
    .replace(/[{}]/g, "")
    .replace(MINUS, "−")
    .replace(SPACES, "");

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

/** the texts of the labels a state shows, as they stand on the picture: the approved text of a word or its id in brackets */
export const shownWords = (s: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(s, name) && s.texts[name].trim() ? [s.texts[name]] : []));

/** the formulas a state shows, as their tex */
const shownFormulas = (s: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(s, name) ? [s.texts[name]] : []));

/** what a state writes with numbers: the numbers of the number items, and every text an item of its own draws (a struck number) */
const shownFigures = (s: State, narrow: boolean): string[] => [
  ...Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(s, name) ? [def.format(valuesOf(s, name).value)] : [])),
  ...drawnOf(s, narrow).flatMap((e) => (e.kind === "custom" ? e.geometry.flatMap((g) => (g.kind === "text" && g.s.trim() ? [g.s.trim()] : [])) : [])),
];

/** the texts of the shown items of a state, as they stand on the picture: labels, numbers and the tex of formulas, all through `flat` */
export const shownTexts = (s: State, narrow = false): string[] => [...shownWords(s), ...shownFormulas(s), ...shownFigures(s, narrow)].map(flat);
