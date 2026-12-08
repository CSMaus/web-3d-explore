// rule 7 of the pipeline: a word of the topic glossary is written in the form recorded for it.
// the form is never typed by hand: the first approved text that reports a term fixes it (withForms).
// pure functions, no input or output

import type { GlossaryEntry, Lang, Terms } from "../../src/explain/types.ts";

// words are compared by their beginning: an ending of up to ENDING letters may differ (case, number),
// the first MIN_STEM letters may not
const MIN_STEM = 4;
const SHORT_STEM = 3;
const ENDING = 4;

export function hasWord(text: string, word: string, lang: Lang): boolean {
  const lower = text.toLowerCase();
  if (lang === "ko") return lower.includes(word);
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(lower);
}

export function sameForm(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  const n = Math.min(x.length, y.length);
  let common = 0;
  while (common < n && x[common] === y[common]) common++;
  // two short words of one length may differ in the last letter only (путь, пути), but never below SHORT_STEM letters
  const swapped = n <= MIN_STEM && x.length === y.length;
  const need = swapped ? Math.max(n - 1, Math.min(n, SHORT_STEM)) : Math.min(MIN_STEM, n);
  return common >= need && x.length - common <= ENDING && y.length - common <= ENDING;
}

const wordsOf = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

// whether the text holds the word, or one word of its form, with another ending: one word or a run of words
export function namesForm(text: string, form: string, lang: Lang): boolean {
  if (lang === "ko") return text.toLowerCase().includes(form.trim().toLowerCase());
  const own = wordsOf(form);
  const all = wordsOf(text);
  for (let i = 0; own.length > 0 && i + own.length <= all.length; i++) if (own.every((w, k) => sameForm(all[i + k], w))) return true;
  return false;
}

// the notions a task is tied to, read from the text and not from the report: a recorded form must stand in the text; where
// the language has no form yet, the text must report the notion so that the first approved text fixes its word
export function tiedViolations(ids: string[] | undefined, text: string, lang: Lang, glossary: GlossaryEntry[], terms?: Terms): string[] {
  const out: string[] = [];
  for (const id of ids ?? []) {
    const entry = glossary.find((g) => g.id === id);
    if (!entry) {
      out.push(`glossary: the task names "${id}", which is not a term of the glossary`);
      continue;
    }
    const recorded = entry.form[lang];
    if (recorded && !namesForm(text, recorded, lang)) out.push(`glossary: the text must name "${id}" with the word "${recorded}" (an ending may change)`);
    if (!recorded && terms?.[id] === undefined) out.push(`glossary: the text must name "${id}" and report it in "terms" with the word as written`);
  }
  return out;
}

// the reported words of one text against the glossary: known id, word present in the text, recorded form kept
export function termViolations(terms: Terms | undefined, text: string, lang: Lang, glossary: GlossaryEntry[]): string[] {
  const out: string[] = [];
  for (const [id, form] of Object.entries(terms ?? {})) {
    const entry = glossary.find((g) => g.id === id);
    if (!entry) {
      out.push(`terms: "${id}" is not a term of the glossary`);
      continue;
    }
    if (form.trim() === "" || !hasWord(text, form.trim().toLowerCase(), lang)) {
      out.push(`terms: the word "${form}" reported for "${id}" does not stand in the text`);
      continue;
    }
    const recorded = entry.form[lang];
    if (recorded && !sameForm(form, recorded)) out.push(`terms: "${id}" is written "${form}", but its form in ${lang} is "${recorded}"; use that word`);
  }
  return out;
}

// pure: the glossary with the forms of the reported terms filled in where the language has none yet
export function withForms(glossary: GlossaryEntry[], lang: Lang, terms: Terms | undefined): GlossaryEntry[] {
  const found = Object.entries(terms ?? {});
  if (found.length === 0) return glossary;
  const next = glossary.map((entry) => {
    const form = found.find(([id]) => id === entry.id)?.[1]?.trim().toLowerCase();
    return form && !entry.form[lang] ? { ...entry, form: { ...entry.form, [lang]: form } } : entry;
  });
  return next.some((entry, i) => entry !== glossary[i]) ? next : glossary;
}
