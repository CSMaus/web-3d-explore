// the critic of section 8: a second request to the same model with another task.
// pure functions: the request text and the reading of the verdict

import type { LabelForm, Lang } from "../../src/explain/types.ts";
import type { Kind } from "./check.ts";
import { FORM_RULES } from "./rules.ts";

export type Gap = { term: string; claim: string };
export type Verdict = { pass: boolean; defects: string[]; gaps: Gap[] };

type Parsed = { ok: true; verdict: Verdict } | { ok: false; violations: string[] };

const LANGUAGE_NAME: Record<Lang, string> = { ru: "Russian", en: "English", ko: "Korean", fr: "French" };

const READER =
  "Read the text below as a reader who can add, subtract, multiply and divide whole numbers and remembers nothing else of mathematics. Judge whether that reader understands it.";

const CHECKS = [
  "Each line is understood, given that the lines above it and the two steps before were read.",
  "No word is used before it is explained. A word, sign or notation named in the task as already explained by the earlier steps, or as known to the reader, counts as explained: it is never a defect and never a gap, however long ago it was explained.",
  "The thought is carried to its end; nothing is cut off.",
  "There are no filler words and no repeats.",
  "What is said does not contradict the calculation or the point of the task.",
  "The text names only things from the shown list.",
  `The record of a function, a letter and at once one letter or one number in round brackets, as in s(t), h(x) or s(2), is allowed and is never a defect.`,
  "The facts of the task are not disputed: the text is checked against them. A text is not asked for more than its point states: no further cases, conditions or examples.",
];

const FORM_READER =
  "Read the text below as a label on a picture. It is judged by its form only, the form given in the task. A label is a name, not an explanation.";

const FORM_CHECKS = [
  "The label names the right thing, as the task states it.",
  "It uses the accepted term: the same word that the glossary and the steps use for that thing.",
  "It is the shortest form that is still clear.",
  "The unit sign, when the form has one, is the accepted sign of the language.",
  "It keeps its form: it has what the form holds and leaves out what the form leaves out.",
  "It never has to explain a term: the step texts explain the terms. Do not ask a label or a title for an explanation, a definition or more words.",
  "The record of a function, a letter and at once one letter or one number in round brackets, as in s(t), h(x) or s(2), is allowed and is never a defect.",
  "The facts of the task are not disputed: the text is checked against them.",
];

const GAPS_CHECK =
  "Gaps, for a step text only: a gap is a word or a number that the reader cannot reach from the text, the picture and the list of what the earlier steps already explained; a thing on that list is not a gap. For each gap give the word or number in \"term\" and, in \"claim\", one sentence in the language of the text that states what the reader needs to be told about it.";

const FORMAT =
  'Answer with JSON only:\n{"verdict": "PASS" or "FAIL", "defects": [{"line": <line number>, "defect": "<what is wrong and why>"}], "gaps": [{"term": "...", "claim": "..."}]}\nThe verdict is PASS only when "defects" is empty. "gaps" may hold entries with either verdict, and is empty for a text that is not a step text.';

// `form` is given for a label and for a page title: the text is then judged by its form only
export function criticRequest(kind: Kind, lang: Lang, task: string, lines: string[], form?: LabelForm): string {
  const checks = form ? [...FORM_RULES[form], ...FORM_CHECKS] : kind === "step" ? [...CHECKS, GAPS_CHECK] : CHECKS;
  return [
    form ? FORM_READER : READER,
    `Language of the text: ${LANGUAGE_NAME[lang]}.`,
    `\nThe task the text was written for:\n${task}`,
    `\nThe text, line by line:\n${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}`,
    `\n${form ? `The form of the text: ${form}\n` : ""}Judge it on these points:\n${checks.map((c, i) => `${i + 1}. ${c}`).join("\n")}`,
    `\n${FORMAT}`,
  ].join("\n");
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function parseVerdict(kind: Kind, raw: string): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, violations: ["the verdict is not valid JSON"] };
  }
  if (!isObject(data) || (data.verdict !== "PASS" && data.verdict !== "FAIL"))
    return { ok: false, violations: ['the verdict must be {"verdict": "PASS" or "FAIL", ...}'] };
  const rawDefects = data.defects === undefined ? [] : data.defects;
  if (!Array.isArray(rawDefects)) return { ok: false, violations: ['"defects" must be a list'] };
  const defects: string[] = [];
  for (const d of rawDefects) {
    if (!isObject(d) || typeof d.defect !== "string" || d.defect.trim() === "" || typeof d.line !== "number")
      return { ok: false, violations: ['every defect must be {"line": number, "defect": "..."}'] };
    defects.push(`line ${d.line}: ${d.defect.trim()}`);
  }
  if (data.verdict === "PASS" && defects.length > 0) return { ok: false, violations: ["the verdict PASS holds defects"] };
  if (data.verdict === "FAIL" && defects.length === 0) return { ok: false, violations: ["the verdict FAIL names no defect"] };
  const rawGaps = data.gaps === undefined ? [] : data.gaps;
  if (!Array.isArray(rawGaps)) return { ok: false, violations: ['"gaps" must be a list'] };
  const gaps: Gap[] = [];
  for (const g of rawGaps) {
    if (!isObject(g) || typeof g.term !== "string" || g.term.trim() === "" || typeof g.claim !== "string" || g.claim.trim() === "")
      return { ok: false, violations: ['every gap must be {"term": "...", "claim": "..."}'] };
    gaps.push({ term: g.term.trim(), claim: g.claim.trim() });
  }
  return { ok: true, verdict: { pass: data.verdict === "PASS", defects, gaps: kind === "step" ? gaps : [] } };
}
