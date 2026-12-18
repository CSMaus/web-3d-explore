import { describe, expect, it } from "vitest";
import { readingOrder } from "@/lib/lang";
import { PAGES, STORIES } from "@/storylines/list";

/**
 * the rules every story text keeps, checked on the English wording (the keys) and on the Russian
 * translation: 6 to 20 steps, no brackets and no long dash. the Fourier story keeps at most two
 * sentences a step, short sentences and at most one number written in digits in a sentence; the
 * probability stories keep at most four sentences a step and the chaos stories at most five, each
 * at most 26 words a sentence, with numbers in digits allowed.
 */
type Step = { id: string; say: string; fade: Record<string, number>; set: Record<string, number | string>; top: string | null; act: string | null };

const storylines = import.meta.glob<{ STEPS: Step[]; LANGUAGES?: string[] }>("./storylines/*/*.ts", { eager: true });
const russian = import.meta.glob<{ default: Record<string, string> }>("./locales/ru/text/story*.json", { eager: true });
const ru: Record<string, string> = Object.assign({}, ...readingOrder(Object.entries(russian)).map(([, m]) => m.default));

// a page with approved texts has them in its approved files, in each language, and not in the locale files: its step texts and its Russian texts are read from there
const approvedRu = import.meta.glob<{ default: { steps: Record<string, { lines: string[] }> } }>("./explain/*/*.ru.json", { eager: true });
const approvedOf = (path: string) => approvedRu[`./explain/${path.replace("./storylines/", "").replace(".ts", "")}.ru.json`]?.default;

const sentences = (text: string) => text.trim().split(/(?<=[.?!])\s+/).filter(Boolean);
const words = (sentence: string) => sentence.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));

type Limits = { sentences: number; en: number; ru: number; digits: boolean };

const SERIES: Limits = { sentences: 2, en: 14, ru: 12, digits: false };
const PROBABILITY: Limits = { sentences: 4, en: 26, ru: 26, digits: true };
// the chaos stories of pack 4 may run to five sentences a step
const CHAOS: Limits = { sentences: 5, en: 26, ru: 26, digits: true };
// the fractals chapters of pack 8 are written to the same measure as the chaos chapters
const FRACTALS: Limits = CHAOS;
const limitsOf = (path: string): Limits =>
  path.startsWith("./storylines/chaos/") ? CHAOS : path.startsWith("./storylines/fractals/") ? FRACTALS : path.startsWith("./storylines/probability/") ? PROBABILITY : SERIES;

function check(where: string, text: string, most: number, limits: Limits): string[] {
  const out: string[] = [];
  if (/[\u2013\u2014]/.test(text)) out.push(`${where}: a long dash`);
  if (/[()]/.test(text)) out.push(`${where}: a bracket`);
  const parts = sentences(text);
  if (parts.length > limits.sentences) out.push(`${where}: ${parts.length} sentences`);
  for (const s of parts) {
    if (words(s).length > most) out.push(`${where}: ${words(s).length} words in "${s}"`);
    if (!limits.digits && (s.match(/\d+/g) ?? []).length > 1) out.push(`${where}: two numbers in "${s}"`);
  }
  return out;
}

describe("The story texts", () => {
  it("every story of the pack is there, whole", () => {
    const found = Object.fromEntries(Object.entries(storylines).map(([path, mod]) => [path.replace("./storylines/", "").replace(".ts", ""), mod.STEPS.length]));
    expect(found).toEqual(STORIES);
    expect(Object.keys(found).sort()).toEqual([...PAGES].sort());
    // a page with approved texts is a chapter of its own length: its steps are those of its approved file
    for (const [key, count] of Object.entries(found)) {
      const own = approvedOf(`./storylines/${key}.ts`);
      if (own) expect(Object.keys(own.steps).length, `${key}: steps of the approved file`).toBe(count);
      else expect(count >= 6 && count <= 20, `${key}: ${count} steps`).toBe(true);
    }
  });

  it("every step is complete: an id of its own, a sentence, the picture's values, and a Russian text", () => {
    for (const [path, mod] of Object.entries(storylines)) {
      const ids = mod.STEPS.map((s) => s.id);
      expect(new Set(ids).size, path).toBe(ids.length);
      const fadeKeys = Object.keys(mod.STEPS[0].fade).sort();
      const setKeys = Object.keys(mod.STEPS[0].set).sort();
      for (const s of mod.STEPS) {
        expect((approvedOf(path)?.steps[s.id]?.lines.join(" ") ?? s.say).length, `${path} ${s.id}`).toBeGreaterThan(5);
        expect(Object.keys(s.fade).sort(), `${path} ${s.id}`).toEqual(fadeKeys);
        expect(Object.keys(s.set).sort(), `${path} ${s.id}`).toEqual(setKeys);
        for (const v of Object.values(s.fade)) expect(v >= 0 && v <= 1, `${path} ${s.id}`).toBe(true);
        expect(approvedOf(path)?.steps[s.id]?.lines.length ?? ru[s.say], `${path} ${s.id}: no Russian text`).toBeTruthy();
      }
    }
  });

  it("the English and the Russian texts keep the rules", () => {
    const problems: string[] = [];
    for (const [path, mod] of Object.entries(storylines)) {
      const limits = limitsOf(path);
      // a story that names the languages its texts are written for (a chapter rebuilt, its translations not yet made) is held to the English wording only when English is one
      const english = !mod.LANGUAGES || mod.LANGUAGES.includes("en");
      for (const s of mod.STEPS) {
        if (english) problems.push(...check(`${path} ${s.id} en`, s.say, limits.en, limits));
        problems.push(...check(`${path} ${s.id} ru`, approvedOf(path)?.steps[s.id]?.lines.join(" ") ?? ru[s.say] ?? "", limits.ru, limits));
      }
    }
    expect(problems).toEqual([]);
  });
});
