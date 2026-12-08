// the rules of section 5 of the pipeline, as sent to the model; the same rules drive check.ts

import type { LabelForm } from "../../src/explain/types.ts";
import { FORM_WORDS } from "./settings.ts";

export const CHAIN_RULES = [
  "Start with what the reader can see or do themselves: a step, counting aloud, a clock hand.",
  "Each sentence adds exactly one new thing: one fact, one word or one step of the calculation.",
  "Each sentence rests only on what was said above, on the reader's basic knowledge and on the registry.",
  "No number appears ready-made. A number is either given as data in the statement or comes from a line of the calculation.",
  "A calculation line stands alone, apart from the words, and repeats its line of the calculation sign for sign.",
  "Before each calculation line, say in words what is counted and why. After it, say in words what came out and what it means.",
  "End with the statement itself, now derived.",
];

const WRITTEN_NUMBER_RULE = "A number written in a way the reader may not have seen is read in words.";

export const WORD_RULES = [
  "A new word is first explained in ordinary words, then named. After that it is used only in that meaning.",
  "A prefix, an abbreviation and a sign are explained when first met.",
  "A sign the reader does not know is read in words when first met and given its full definition.",
  WRITTEN_NUMBER_RULE,
  "A big number is tied to a small one.",
  'The words "obviously", "simply", "easily", "as is known", "it is easy to see" and their equivalents in the language are forbidden.',
  "A comparison is allowed only with a thing that does the same as the thing explained. No decorative images.",
];

// rules of a step and of a claim in place of the general rule about written numbers
export const NUMBER_READING_RULES = [
  "A number written with a decimal separator is read in words only in the step whose introduced words (terms) bring that notation. In every other step numbers stand in digits only and are not read in words. A notation with letters or signs is read in words only in the step whose introduced words (terms) bring it.",
  "A point of the picture is called by what it marks, for example the point of moment 2. It is never called the first point or the second point, unless the words of a label in the shown list call it so.",
];

export const STEP_PICTURE_RULES = [
  'The text never says "the picture", "the figure", "in the drawing" or their equivalents in the language of the request, and does not retell what is seen. It may name a thing of the shown list (the graph, the table, the speedometer) by the words of its label.',
  "The text carries the meaning of the point to its end. It does not list every number that stands on the picture in a table or a calculation line.",
];

// the one use of round brackets that a text may have; the script check and the critic hold the same line
export const BRACKET_RULE =
  "No brackets, except the argument of a function written right after its letter: a letter and at once one letter or one number in round brackets, as in s(t), h(x) or s(2). Such a record is never a defect.";

function wordRulesOf(): string[] {
  return [...WORD_RULES.filter((r) => r !== WRITTEN_NUMBER_RULE), ...NUMBER_READING_RULES];
}

export function sentenceRules(kind: "step" | "label" | "claim" | "page"): string[] {
  const shared = [
    "The length follows from the content. The thought is carried to its end: what it is, what it depends on and what follows. No filler words, repeats or introductions. A heavy sentence is rebuilt or split in two, never cut short.",
    "Numbers are written in digits.",
    "The voice is impersonal: no address to the reader and no \"we\". Commands are allowed only where the reader can do the action.",
    `Only the short hyphen. No long dash. ${BRACKET_RULE}`,
  ];
  if (kind === "claim")
    return [
      ...shared,
      "The explanation does not name a picture, a step, a page or a site.",
    ];
  if (kind === "step")
    return [
      "The text names only the things listed as shown. A thing that is not shown does not appear.",
      "The text holds no calculation lines: they stand on the picture.",
      ...shared,
    ];
  return shared;
}

export const DEFAULT_FORM: LabelForm = "control";

const SIGN_RULE = "The unit sign is the accepted short sign of the language, as a school textbook writes it for metres, seconds, metres per second, kilometres per hour and metres per second squared.";

// the form of a label: what the text is. the same lines drive the request, the check and the critic
export const FORM_RULES: Record<LabelForm, string[]> = {
  unit: [
    "The label is the accepted short sign of the unit in the language, as written on a road sign or on a dial, and nothing else.",
    "It is one sign: no word, no number, no explanation.",
    SIGN_RULE,
  ],
  axis: [
    `The label is the name of the quantity in one to ${FORM_WORDS.axis} words, then the sign of its unit when a unit is given.`,
    'It holds no letter that stands for the quantity and no word such as "axis", "line" or "column".',
    SIGN_RULE,
  ],
  head: [
    `The label is the name of the quantity in one to ${FORM_WORDS.head} words, then the sign of its unit when a unit is given.`,
    'It holds no letter that stands for the quantity and no word such as "row", "line" or "column".',
    SIGN_RULE,
  ],
  name: [
    `The label is the accepted name of the thing in one to ${FORM_WORDS.name} words.`,
    "An instrument, a line, a place or an action is called by its accepted name. A car told from the other car is called by what differs.",
  ],
  side: [`The label says which intervals the table holds, in at most ${FORM_WORDS.side} words.`],
  note: ["The label is the meaning of the notation in one phrase, as long as the meaning needs. It states the meaning and does not repeat the task."],
  control: [`The label says what the control is or what pressing it does, in at most ${FORM_WORDS.control} words.`],
  line: [
    "The label is a full sentence or a caption, with no cap on the words.",
    "A place written like {{t}} stands in the text exactly as written, once.",
  ],
};

// a label is judged by its form; it never explains a term, the steps do
const LABEL_RULES = [
  "The label names the right thing.",
  "It uses the accepted term of the language, the one word that the texts of the chapter use for that thing.",
  "It is the shortest form that is still clear. It explains no term.",
  "Numbers are written in digits.",
  "The voice is impersonal: no address to the reader and no \"we\".",
  `Only the short hyphen. No long dash. ${BRACKET_RULE}`,
];

export function labelRules(form: LabelForm): string[] {
  return [...FORM_RULES[form], ...LABEL_RULES];
}

export function rulesOf(kind: "step" | "label" | "claim" | "page", form?: LabelForm): string[] {
  if (kind === "claim") return [...CHAIN_RULES, ...wordRulesOf(), ...sentenceRules("claim")];
  if (kind === "step") return [...CHAIN_RULES.slice(0, 3), ...wordRulesOf(), ...STEP_PICTURE_RULES, ...sentenceRules("step")];
  if (kind === "label" || form) return labelRules(form ?? DEFAULT_FORM);
  return [...WORD_RULES, ...sentenceRules(kind)];
}
