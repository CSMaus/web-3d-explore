// the script check of section 7 of the pipeline: pure functions, no input or output.
// every function returns a list of violations; an empty list means the answer passes.

import type { Claim, GlossaryEntry, LabelTask, PageTask, StepTask, Lang, Terms } from "../../src/explain/types.ts";
import { hasWord, termViolations, tiedViolations } from "./glossary.ts";
import { DEFAULT_FORM } from "./rules.ts";
import { FORM_WORDS, FREE_NUMBERS, NAME_WORDS, NO_UNIT, SIGN_CHARS } from "./settings.ts";

export type Kind = "page" | "step" | "label" | "claim";

// `terms` is the glossary words the text reports having used; it is not part of the approved text
export type StepAnswer = { lines: string[]; terms?: Terms };
export type TextAnswer = { text: string; terms?: Terms };
export type ClaimAnswer = { button: string; lines: { kind: "say" | "calc"; text: string; covers: string | null }[]; terms?: Terms };
export type Answer = StepAnswer | TextAnswer | ClaimAnswer;

export type Parsed<T> = { ok: true; answer: T } | { ok: false; violations: string[] };

const FORBIDDEN: Record<Lang, string[]> = {
  en: ["obvious", "obviously", "simply", "easy", "easily", "trivial", "as is known", "it is easy to see", "clearly"],
  ru: ["очевидно", "просто", "легко", "как известно", "нетрудно видеть"],
  fr: ["évident", "évidemment", "simplement", "facile", "facilement", "comme on sait", "il est facile de voir"],
  ko: ["당연히", "간단히", "쉽게", "자명", "알다시피", "누구나 알"],
};

// words that address the reader or speak as "we"
const ADDRESS: Record<Lang, string[]> = {
  en: ["you", "your", "yours", "yourself", "we", "our", "ours", "let's"],
  ru: ["вы", "вам", "вас", "ваш", "ваши", "мы", "нам", "нас", "наш", "наши"],
  fr: ["tu", "toi", "vous", "votre", "vos", "nous", "notre", "nos"],
  ko: ["당신", "여러분", "우리", "너는", "네가"],
};

const DASH_CHARS = [0x2012, 0x2013, 0x2014, 0x2015].map((c) => String.fromCharCode(c)).join("");
const LONG_DASHES = new RegExp(`[${DASH_CHARS}]`);
const LONG_DASHES_ALL = new RegExp(`[${DASH_CHARS}]`, "g");
const DASH_VIOLATION = "long dash; only the short hyphen is allowed";

// whether the only defects of an answer are long dashes
export function onlyDashes(violations: string[]): boolean {
  return violations.length > 0 && violations.every((v) => v.endsWith(DASH_VIOLATION));
}

// the answer with every long dash a short hyphen; the names of calculation lines ("covers") are left alone
export function fixDashes<T>(v: T): T {
  if (typeof v === "string") return v.replace(LONG_DASHES_ALL, "-") as T;
  if (Array.isArray(v)) return v.map(fixDashes) as T;
  if (isObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "covers" ? x : fixDashes(x)])) as T;
  return v;
}
const BRACKETS = /[()（）]/;

// the record of a function: a letter and at once one letter or one number in round brackets, as in s(t), h(x), s(2).
// a Korean text may attach the letter to the word before it
const RECORD = "\\p{L}\\((?:\\p{L}|\\d+(?:[.,]\\d+)?)\\)";
const RECORD_ALONE = new RegExp(`(?<![\\p{L}\\p{N}])${RECORD}`, "gu");
const RECORD_ATTACHED = new RegExp(RECORD, "gu");

export function withoutRecords(text: string, lang: Lang): string {
  return text.replace(lang === "ko" ? RECORD_ATTACHED : RECORD_ALONE, "");
}

export function wordsOf(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 0);
}

// numbers as plain values: "72 000" is 72000, "17,5" is 17.5, a minus sign is ignored.
// \s covers the no-break and thin spaces that a thousands group may use
export function numbersIn(text: string): string[] {
  const joined = text
    .replace(/\s/g, " ")
    .replace(/(?<![\d.,])(\d{1,3})((?: \d{3})+)(?!\d)/g, (_all, head: string, rest: string) => head + rest.replace(/ /g, ""));
  const found = joined.match(/\d+(?:[.,]\d+)?/g) ?? [];
  return found.map((n) => String(Number(n.replace(",", "."))));
}

// the page writes 17,5 in ru and fr and 17.5 in en and ko; the minus sign is U+2212
export function numberFormatViolations(text: string, lang: Lang, where: string): string[] {
  const out: string[] = [];
  const wrong = lang === "ru" || lang === "fr" ? /\d\.\d/ : /\d,\d/;
  const own = lang === "ru" || lang === "fr" ? "a comma" : "a dot";
  if (wrong.test(text)) out.push(`${where}: a decimal must be written with ${own}`);
  return out;
}

// rule 13, long dashes, brackets and address of the reader, for one text
export function styleViolations(text: string, lang: Lang, where: string): string[] {
  const out: string[] = [...numberFormatViolations(text, lang, where)];
  for (const w of FORBIDDEN[lang]) if (hasWord(text, w, lang)) out.push(`${where}: forbidden word "${w}"`);
  for (const w of ADDRESS[lang]) if (hasWord(text, w, lang)) out.push(`${where}: addresses the reader or says "we": "${w}"`);
  if (LONG_DASHES.test(text)) out.push(`${where}: ${DASH_VIOLATION}`);
  if (BRACKETS.test(withoutRecords(text, lang))) out.push(`${where}: brackets are not allowed, except the argument of a function written right after its letter, as in s(t)`);
  return out;
}

function strangeNumbers(texts: string[], allowed: string[], where: string): string[] {
  const ok = new Set(allowed.flatMap(numbersIn));
  const out: string[] = [];
  for (const t of texts)
    for (const n of numbersIn(t)) if (!ok.has(n)) out.push(`${where}: number ${n} is not in the task: "${t}"`);
  return [...new Set(out)];
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

// the only change the script makes to an answer: a minus sign written as an ASCII hyphen becomes U+2212
export function fixMinus(text: string): string {
  return text.replace(/(?<![\p{L}\p{N}])-(?=\d)/gu, "−").replace(/(?<=\d) - (?=\d)/g, " − ");
}

function fixMinusIn(v: unknown): unknown {
  if (typeof v === "string") return fixMinus(v);
  if (Array.isArray(v)) return v.map(fixMinusIn);
  if (isObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "covers" ? x : fixMinusIn(x)]));
  return v;
}

// "terms" is optional: an object of glossary id to the word written in the text
function parseTerms(raw: unknown): { ok: true; terms: Terms } | { ok: false; violations: string[] } {
  if (raw === undefined || raw === null) return { ok: true, terms: {} };
  if (!isObject(raw) || !Object.values(raw).every((v) => typeof v === "string"))
    return { ok: false, violations: ['"terms" must be an object of glossary id to the word as written'] };
  return { ok: true, terms: raw as Terms };
}

// an empty report is left out of the answer
const reported = (terms: Terms): { terms?: Terms } => (Object.keys(terms).length > 0 ? { terms } : {});

// rule 1: the answer parses as JSON of the given shape
export function parseAnswer(kind: Kind, raw: string): Parsed<Answer> {
  let data: unknown;
  try {
    data = fixMinusIn(JSON.parse(raw));
  } catch {
    return { ok: false, violations: ["the answer is not valid JSON"] };
  }
  if (!isObject(data)) return { ok: false, violations: ["the answer is not a JSON object"] };
  const terms = parseTerms(data.terms);
  if (!terms.ok) return terms;
  if (kind === "label" || kind === "page") {
    if (typeof data.text !== "string" || data.text.trim() === "")
      return { ok: false, violations: ['the answer must be {"text": "..."} with a non-empty string'] };
    return { ok: true, answer: { text: data.text.trim(), ...reported(terms.terms) } };
  }
  const lines = data.lines;
  if (!Array.isArray(lines) || lines.length === 0)
    return { ok: false, violations: ['the answer must hold a non-empty "lines" array'] };
  if (kind === "step") {
    if (!lines.every((l) => typeof l === "string" && l.trim() !== ""))
      return { ok: false, violations: ['"lines" must be an array of non-empty strings'] };
    return { ok: true, answer: { lines: (lines as string[]).map((l) => l.trim()), ...reported(terms.terms) } };
  }
  if (typeof data.button !== "string" || data.button.trim() === "")
    return { ok: false, violations: ['the answer must hold a non-empty "button" string'] };
  const out: ClaimAnswer["lines"] = [];
  for (const l of lines) {
    if (!isObject(l) || (l.kind !== "say" && l.kind !== "calc") || typeof l.text !== "string" || l.text.trim() === "")
      return { ok: false, violations: ['every line must be {"kind": "say" or "calc", "text": "...", "covers": name or null}'] };
    const covers = l.covers;
    if (covers !== null && covers !== undefined && typeof covers !== "string")
      return { ok: false, violations: ['"covers" must be a string or null'] };
    out.push({ kind: l.kind, text: l.text.trim(), covers: typeof covers === "string" && covers !== "" ? covers : null });
  }
  return { ok: true, answer: { button: data.button.trim(), lines: out, ...reported(terms.terms) } };
}

export function checkStep(answer: StepAnswer, task: StepTask, lang: Lang, glossary: GlossaryEntry[] = []): string[] {
  const out: string[] = [...termViolations(answer.terms, answer.lines.join(" "), lang, glossary), ...tiedViolations(task.glossary, answer.lines.join(" "), lang, glossary, answer.terms)];
  answer.lines.forEach((l, i) => {
    if (task.chain.includes(l)) out.push(`line ${i + 1}: a calculation line; calculations stand on the picture, not in the text`);
    out.push(...styleViolations(l, lang, `line ${i + 1}`));
  });
  out.push(...strangeNumbers(answer.lines, [task.point, ...task.shows, ...task.chain, ...FREE_NUMBERS], "step text"));
  for (const w of task.avoid) {
    if (answer.lines.some((l) => hasWord(l, w.toLowerCase(), lang))) out.push(`step text uses the word "${w}", which the reader must not meet yet`);
  }
  return out;
}

// words that name the carrier of a quantity instead of the quantity
const CARRIER: Record<Lang, string[]> = {
  en: ["axis", "axes", "line", "column", "row"],
  ru: ["ось", "оси", "линия", "линии", "столбец", "столбца", "строка", "строки"],
  fr: ["axe", "axes", "ligne", "colonne"],
  ko: [],
};

const PLACE = /\{\{\w+\}\}/g;

// a word of the text with the marks around it taken off
const bare = (w: string) => w.replace(/^[,.:;]+|[,.:;]+$/g, "");

const NUMBER = /^\d+(?:[.,]\d+)?$/;
const SIGN = /^(?:\p{L}{1,3}|[\p{L}²³]+\/[\p{L}²³]+)$/u;

// the words of a label as the cap counts them: a number with its unit sign is one word, a one-letter preposition or article is none
export function countWords(words: string[]): number {
  let n = 0;
  for (let i = 0; i < words.length; i++) {
    if ([...words[i]].length === 1 && /\p{L}/u.test(words[i])) continue;
    if (NUMBER.test(words[i]) && i + 1 < words.length && SIGN.test(words[i + 1])) i++;
    n++;
  }
  return n;
}

// the check of the form of a label: the cap of words and what the form holds or leaves out
export function formViolations(text: string, task: Pick<LabelTask, "form" | "control" | "unit">, lang: Lang, where: string): string[] {
  const form = task.form ?? DEFAULT_FORM;
  const words = wordsOf(text).map(bare).filter((w) => w !== "");
  const out: string[] = [];
  const cap = (n: number, what: string) => {
    const count = countWords(words);
    if (count > n) out.push(`${where} has ${count} words, ${what} at most ${n}`);
  };
  if (form === "unit") {
    cap(FORM_WORDS.unit, "a unit sign is one sign:");
    if (words.some((w) => [...w].length > SIGN_CHARS)) out.push(`${where} is not a short unit sign, at most ${SIGN_CHARS} characters`);
  }
  if (form === "axis" || form === "head") {
    const unit = task.unit.trim() !== NO_UNIT;
    cap(FORM_WORDS[form] + (unit ? 1 : 0), "the name of the quantity and its unit sign:");
    words.forEach((w, i) => {
      const last = i === words.length - 1;
      if ([...w].length === 1 && /\p{L}/u.test(w) && !(last && unit)) out.push(`${where} holds the letter "${w}"; the name has no letter of the quantity`);
    });
    for (const w of CARRIER[lang]) if (hasWord(text, w, lang)) out.push(`${where} holds the word "${w}"; a name of a quantity has no word like axis, line, column or row`);
  }
  if (form === "name") cap(FORM_WORDS.name, "a name:");
  if (form === "side") cap(FORM_WORDS.side, "a side:");
  if (form === "control") cap(FORM_WORDS.control, "a control:");
  if (form === "line") {
    const want: string[] = task.control.match(PLACE) ?? [];
    const have: string[] = text.match(PLACE) ?? [];
    for (const p of new Set([...want, ...have])) {
      const n = have.filter((h) => h === p).length;
      const needed = want.includes(p) ? 1 : 0;
      if (n !== needed) out.push(`${where} holds the place ${p} ${n} times, it must hold it ${needed}`);
    }
  }
  return out;
}

// the unit signs that the label must carry exactly as already approved
function signViolations(text: string, units: string[]): string[] {
  const words = wordsOf(text).map(bare);
  return units.filter((u) => !words.includes(u.trim())).map((u) => `the unit sign "${u}" is already approved and must stand in the label as written`);
}

export function checkLabel(answer: TextAnswer, task: LabelTask, lang: Lang, glossary: GlossaryEntry[] = [], units: string[] = []): string[] {
  const out: string[] = [...termViolations(answer.terms, answer.text, lang, glossary), ...tiedViolations(task.glossary, answer.text, lang, glossary, answer.terms)];
  out.push(...formViolations(answer.text, task, lang, "label"));
  out.push(...signViolations(answer.text, units));
  out.push(...styleViolations(answer.text, lang, "label"));
  out.push(...strangeNumbers([answer.text], [task.control, task.unit, task.bounds], "label"));
  return out;
}

export function checkPage(answer: TextAnswer, task: PageTask, lang: Lang, glossary: GlossaryEntry[] = []): string[] {
  const out: string[] = [...termViolations(answer.terms, answer.text, lang, glossary)];
  if (task.id === "title") out.push(...formViolations(answer.text, { form: "name", control: "", unit: NO_UNIT }, lang, "title"));
  out.push(...styleViolations(answer.text, lang, task.id));
  out.push(...strangeNumbers([answer.text], [task.point], task.id));
  return out;
}

export function checkClaim(answer: ClaimAnswer, claim: Claim, lang: Lang, shows: string[] = [], glossary: GlossaryEntry[] = []): string[] {
  const out: string[] = [...termViolations(answer.terms, [answer.button, ...answer.lines.map((l) => l.text)].join(" "), lang, glossary)];
  const calc = answer.lines.filter((l) => l.kind === "calc").map((l) => l.text);
  const say = answer.lines.filter((l) => l.kind === "say");
  // rule 2: calculation lines equal the chain, all, in order
  if (calc.length !== claim.chain.length || calc.some((c, i) => c !== claim.chain[i]))
    out.push(`calculation lines must equal the chain, character for character, all, in order. Chain: ${JSON.stringify(claim.chain)}. Got: ${JSON.stringify(calc)}`);
  // the button: at most 3 words, the style rules, numbers only from the claim and the chain
  const buttonWords = wordsOf(answer.button).length;
  if (buttonWords > NAME_WORDS.button) out.push(`button has ${buttonWords} words, at most ${NAME_WORDS.button}`);
  out.push(...styleViolations(answer.button, lang, "button"));
  out.push(...strangeNumbers([answer.button], [claim.claim, ...claim.chain], "button"));
  // rule 3: numbers of say lines
  out.push(...strangeNumbers(say.map((l) => l.text), [claim.claim, ...claim.chain, ...shows], "say line"));
  // rule 4: every need covered by exactly one line
  for (const need of claim.needs) {
    const n = answer.lines.filter((l) => l.covers === need).length;
    if (n !== 1) out.push(`the need "${need}" is covered by ${n} lines, it must be exactly one`);
  }
  for (const l of answer.lines)
    if (l.covers !== null && !claim.needs.includes(l.covers)) out.push(`"covers" names "${l.covers}", which is not in the needs list`);
  // rule 5: style
  say.forEach((l, i) => out.push(...styleViolations(l.text, lang, `say line ${i + 1}`)));
  // rule 7: the last say line holds the numbers of the claim
  const last = say[say.length - 1];
  if (!last) out.push("there is no say line");
  else {
    const have = new Set(numbersIn(last.text));
    const missing = [...new Set(numbersIn(claim.claim))].filter((n) => !have.has(n));
    if (missing.length > 0) out.push(`the last say line must hold the numbers of the claim; missing: ${missing.join(", ")}`);
  }
  return out;
}
