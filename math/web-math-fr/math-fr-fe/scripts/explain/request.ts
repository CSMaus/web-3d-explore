// builds the request to the model: the wording is the same for every task, only the data change

import type { Claim, GlossaryEntry, Lang, LabelTask, PageTask, StepTask } from "../../src/explain/types.ts";
import { DEFAULT_FORM, rulesOf } from "./rules.ts";
import { FORM_WORDS, NAME_WORDS } from "./settings.ts";

export type KnownEntry = { id: string; gist?: string | Partial<Record<Lang, string>> };

const LANGUAGE_NAME: Record<Lang, string> = { ru: "Russian", en: "English", ko: "Korean", fr: "French" };

const READER =
  "Write for a reader who can add, subtract, multiply and divide whole numbers and remembers nothing else of mathematics.";

export type Extras = {
  // defects a reviewer found in the previous text, fed back as extra lines of the request
  defects?: string[];
  // violations the script found in the previous attempt
  violations?: string[];
};

// what a label request also knows: the step where the label first stands, and the labels already approved in the language
export type LabelContext = {
  step?: StepTask;
  approved?: Record<string, string>;
};

const LANGUAGE_NOTE: Partial<Record<Lang, string>> = {
  en: "British spelling (metres, kilometres, travelled).",
  ru: "Natural Russian as a native speaker writes it, no calque. The path of the car is «путь», the speed is «скорость».",
  ko: "Units are written with symbols as Korean textbooks write them (m/s, km/h, m/s², %), never as a phrase with 초당 or 미터/초. The speed is 속도 everywhere. The path of the car is 이동 거리, and 거리 alone is the distance along the road. The result is 도함수 and the action is 미분. A label ends in a noun, not in a verb. Decimal point.",
  fr: "The school vocabulary of France (la pente, la dérivée, la dérivation, la vitesse, la distance parcourue, par rapport au temps). The instrument that shows the speed and the instrument that counts the metres are two things: each keeps one name of its own in every text, and the two names differ. Decimal comma. Natural French, no calque.",
};

function languageNote(lang: Lang): string {
  const note = LANGUAGE_NOTE[lang];
  return note ? `\n${note}` : "";
}

function labelContext(ctx: LabelContext): string {
  const out: string[] = [];
  if (ctx.step)
    out.push(
      `\nThe step where this label first stands: ${ctx.step.id}\nWhat that step conveys:\n${ctx.step.point}\nWords the label may use, and should use when its thing carries that name:\n${list(ctx.step.terms)}\nWords the reader does not know at that step. Do not use them:\n${list(ctx.step.avoid)}`,
    );
  const approved = Object.entries(ctx.approved ?? {}).map(([id, text]) => `${id}: ${text}`);
  if (approved.length > 0)
    out.push(
      `\nLabels already approved in this language for the same thing or the same unit. One thing is called by the same word in every label; use the words and the unit signs of these labels exactly. A word taken from them takes the capital letter or the case that the new text needs:\n${list(approved)}`,
    );
  return out.join("\n");
}

function list(items: string[]): string {
  return items.length > 0 ? items.map((s) => `- ${s}`).join("\n") : "- none";
}

function numbered(items: string[]): string {
  return items.map((s, i) => `${i + 1}. ${s}`).join("\n");
}

export function knownLines(names: string[], registry: KnownEntry[], lang: Lang): string[] {
  return names.map((name) => {
    const entry = registry.find((e) => e.id === name);
    const gist = entry ? (typeof entry.gist === "string" ? entry.gist : entry.gist?.[lang]) : undefined;
    return gist ? `${name}: ${gist}` : name;
  });
}

function tail(extras: Extras): string {
  const out: string[] = [];
  if (extras.defects && extras.defects.length > 0)
    out.push(`\nA reviewer found these defects in the previous text. Fix every one:\n${list(extras.defects)}`);
  if (extras.violations && extras.violations.length > 0)
    out.push(`\nYour previous answer was rejected by the script for these violations. Fix every one:\n${list(extras.violations)}`);
  return out.join("\n");
}

const TERMS_FORMAT = ', "terms": {"<term id>": "<the word as written in the text>"}';

// the glossary of the topic: a term with a recorded word is written with that word; a term without one is reported
export function glossaryBlock(glossary: GlossaryEntry[], lang: Lang, tied: string[] = []): string {
  if (glossary.length === 0) return "";
  const rows = glossary.map((g) => `${g.id}: ${g.form[lang] ? `write "${g.form[lang]}"` : "no word fixed yet"}`);
  const must = tied.length > 0 ? `\nThis text must name these notions of the glossary, each with the word given for it (an ending may change), and report each in "terms":\n${list(tied)}` : "";
  return `\nThe glossary of the topic. When the text names one of these notions, it uses exactly the word given here (an ending may change with the grammar; a name, a label or a title writes it in the nominative singular), never another word for it. For a notion with no word fixed yet, the text uses the ordinary school word of the language. Report in "terms" every notion of the glossary that the text names, with the word as written in the text; use {} when it names none:\n${list(rows)}${must}`;
}

const FORMAT_LINES = `Answer with JSON only:\n{"button": "<at most ${NAME_WORDS.button} words>", "lines": [{"kind": "say" or "calc", "text": "...", "covers": "<name from the needs list, or null>"}]${TERMS_FORMAT}}`;
const BUTTON_TASK =
  `The "button" is the label of the button that opens this explanation. At most ${NAME_WORDS.button} words, in the language of the explanation. It says what the explanation is about, as a name of the thing explained, not a question and not a command. It follows the same rules as the explanation, and it uses no number that is not in the statement.`;
const FORMAT_STEP = `Answer with JSON only:\n{"lines": ["<one sentence>", "..."]${TERMS_FORMAT}}`;
const FORMAT_TEXT = `Answer with JSON only:\n{"text": "..."${TERMS_FORMAT}}`;

// bump when the wording of a step or claim request changes without a change of the task data:
// the version is part of the fingerprint, so such a task starts its rounds afresh
export const REQUEST_VERSION = 8;

// the steps that stand before a text, with the approved lines of the step squeeze in the language, if any,
// and the approved texts of the steps just before it
export type BuiltContext = { earlier?: StepTask[]; squeeze?: string[]; previous?: { id: string; lines: string[] }[] };

function previousBlock(ctx: BuiltContext): string {
  const rows = (ctx.previous ?? []).map((p) => `${p.id}: ${p.lines.join(" ")}`);
  if (rows.length === 0) return "";
  return `\nThe approved texts of the steps just before. This text continues them: the story stays connected and a word keeps its meaning from step to step:\n${list(rows)}`;
}

// what the earlier steps of the page already explained, in order: each step with its own terms and the glossary notions tied to it
export function builtRows(earlier: StepTask[], lang: Lang, glossary: GlossaryEntry[] = []): string[] {
  return earlier
    .filter((s) => s.terms.length > 0 || (s.glossary ?? []).length > 0)
    .map((s) => {
      const notions = (s.glossary ?? []).map((id) => {
        const word = glossary.find((g) => g.id === id)?.form[lang];
        return word ? `${id} (${word})` : id;
      });
      return `${s.id}: ${[...s.terms, ...notions].join("; ")}`;
    });
}

function builtBlock(ctx: BuiltContext, lang: Lang, glossary: GlossaryEntry[] = []): string {
  const rows = builtRows(ctx.earlier ?? [], lang, glossary);
  if (rows.length === 0) return previousBlock(ctx);
  const head = `\nThese words are already built by earlier steps, in order, each under the step that explained it. The reader knows them: use them freely and never explain them again. This step explains only its own new words. Use each only in the meaning its step gave it. Where the idea of coming near a number without reaching it is meant, say it as "as near as one likes" in the wording of ${LANGUAGE_NAME[lang]} that the step squeeze uses, never as "closer and closer":\n${list(rows)}`;
  const squeeze = ctx.squeeze ?? [];
  const prev = previousBlock(ctx);
  if (squeeze.length === 0) return `${head}${prev}`;
  return `${head}\nThe approved lines of the step squeeze in ${LANGUAGE_NAME[lang]}, the source of that wording:\n${list(squeeze)}${prev}`;
}

export function claimRequest(claim: Claim, registry: KnownEntry[], lang: Lang, extras: Extras = {}, ctx: BuiltContext = {}, glossary: GlossaryEntry[] = []): string {
  return [
    READER,
    `Language of the explanation: ${LANGUAGE_NAME[lang]}.${languageNote(lang)}`,
    `\nThe statement to explain, and to end on:\n${claim.claim}`,
    `\nThe calculation, already done. Use every line, in this order, character for character,\neach on its own line with kind "calc". Use no other number and no other calculation:\n${claim.chain.join("\n")}`,
    `\nExplain these on the way, each exactly once, in the order that the calculation needs them. Put the name in "covers" of the one line that explains it:\n${list(claim.needs)}`,
    `\nThe reader already knows these. Name them freely; do not explain them again:\n${list(knownLines(claim.known, registry, lang))}`,
    builtBlock(ctx, lang, glossary),
    `\nStart from this everyday thing:\n${claim.anchor}`,
    glossaryBlock(glossary, lang),
    `\nRules:\n${numbered(rulesOf("claim"))}`,
    `\n${BUTTON_TASK}`,
    `\n${FORMAT_LINES}`,
    tail(extras),
  ].join("\n");
}

export function stepRequest(task: StepTask, registry: KnownEntry[], lang: Lang, extras: Extras = {}, ctx: BuiltContext = {}, glossary: GlossaryEntry[] = []): string {
  return [
    READER,
    `Language of the text: ${LANGUAGE_NAME[lang]}. The text goes under a picture and is always visible.${languageNote(lang)}`,
    `\nWhat the step must convey (facts, not wording):\n${task.point}`,
    `\nWhat the picture shows, with exact labels and numbers:\n${list(task.shows)}`,
    `\nThe calculation lines that stand on the picture. Do not put them in the text:\n${list(task.chain)}`,
    `\nWords this step introduces for the first time:\n${list(task.terms)}`,
    `\nThe reader already knows these. Name them freely; do not explain them again:\n${list(knownLines(task.known, registry, lang))}`,
    `\nWords the reader does not know yet. Do not use them:\n${list(task.avoid)}`,
    builtBlock(ctx, lang, glossary),
    `\nSteps that come before this one, on which it rests:\n${list(task.built)}`,
    glossaryBlock(glossary, lang, task.glossary),
    `\nRules:\n${numbered(rulesOf("step"))}`,
    `\n${FORMAT_STEP}`,
    tail(extras),
  ].join("\n");
}

export function labelRequest(task: LabelTask, lang: Lang, extras: Extras = {}, ctx: LabelContext = {}, glossary: GlossaryEntry[] = []): string {
  const form = task.form ?? DEFAULT_FORM;
  return [
    READER,
    `Language of the label: ${LANGUAGE_NAME[lang]}. The label is a text on a picture: a sign of a unit, the name of an axis, of a column, of a thing or of a control. It is a name, not an explanation.${languageNote(lang)}`,
    `\nThe form of the label: ${form}`,
    `\nWhat the label stands for (a fact, not wording):\n${task.control}`,
    `\nUnit:\n${task.unit}`,
    `\nValues the label may mention:\n${task.bounds}`,
    labelContext(ctx),
    glossaryBlock(glossary, lang, task.glossary),
    `\nRules:\n${numbered(rulesOf("label", form))}`,
    `\n${FORMAT_TEXT}`,
    tail(extras),
  ].join("\n");
}

// the task text of each line of the page; the line "where" has none beyond its facts
export const PAGE_TASKS: Record<PageTask["id"], string> = {
  title:
    `The title of the page: the name of the concept that the chapter builds. A name, not a sentence, in one to ${FORM_WORDS.name} words. It is a name and explains nothing. Only words of the language of this request; no word of another language.`,
  question: "The question that the page answers, asked to the reader before anything is built. It defines nothing and explains nothing.",
  leads: "One plain sentence that names where the page leads: the notion that the page builds and the action that finds it. It names them and defines nothing; the steps define.",
  where: "",
};

export function pageRequest(task: PageTask, lang: Lang, extras: Extras = {}, glossary: GlossaryEntry[] = []): string {
  const own = PAGE_TASKS[task.id];
  return [
    READER,
    `Language of the text: ${LANGUAGE_NAME[lang]}. The text is the "${task.id}" line of the page.${languageNote(lang)}`,
    own ? `\nThe task of this line:\n${own}` : "",
    `\nWhat the line must convey (facts, not wording):\n${task.point}`,
    glossaryBlock(glossary, lang),
    `\nRules:\n${numbered(rulesOf("page", task.id === "title" ? "name" : undefined))}`,
    `\n${FORMAT_TEXT}`,
    tail(extras),
  ].join("\n");
}
