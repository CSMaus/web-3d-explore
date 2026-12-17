import { language } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";
import type { ApprovedTexts, ExplainLine } from "./types";

/**
 * the approved texts of a page: src/explain/<topic>/<page>.<lang>.json, written by the explain scripts and
 * approved. an entry that is not there is not approved, and the page falls back to what it had before
 */
const files = import.meta.glob<{ default: Partial<ApprovedTexts> }>("./*/*.json", { eager: true });

export type Explanation = { id: string; label: string; lines: ExplainLine[] };

/** the approved file of a page in a language, or null when the page has none in it */
export function textsOf(page: string, lang: string): ApprovedTexts | null {
  const file = files[`./${page}.${lang}.json`]?.default;
  if (!file) return null;
  return { page: { title: "", question: "", leads: "", where: "", ...file.page }, steps: file.steps ?? {}, labels: file.labels ?? {}, explanations: file.explanations ?? {} };
}

/** the topic and page the browser stands on, as topic/page, or "" outside a page of the site */
export function pageOfLocation(path: string): string {
  const found = /^\/topics\/([\w-]+)\/play\/([\w-]+)\/?$/.exec(path);
  return found ? `${found[1]}/${found[2]}` : "";
}

/** the page of the current location with its approved texts in the reader's language */
export function textsHere(): ApprovedTexts | null {
  const page = pageOfLocation(window.location.pathname);
  return page ? textsOf(page, language()) : null;
}

/** a line of a page (title, question, leads or where) in the reader's language, or its id in square brackets until approved */
export function pageText(page: string, key: keyof ApprovedTexts["page"]): string {
  return textsOf(page, language())?.page[key]?.trim() || `[${key}]`;
}

/** the approved text of a step as one paragraph, or null when the step has none */
export function stepText(texts: ApprovedTexts | null, stepId: string): string | null {
  const lines = texts?.steps[stepId]?.lines;
  return lines?.length ? lines.join(" ") : null;
}

/** the approved title of a page in the reader's language, or the fallback until the page has one */
export function pageTitle(page: string, fallback: string): string {
  return textsOf(page, language())?.page.title.trim() || fallback;
}

/**
 * the steps of a page's story from the ids of its steps: each step says its approved text (the lines of the step in the file of the page, joined),
 * or its id in square brackets until it has one. `make` gives what is left of a step: the fade, the set, the top and the act
 */
export function storyOf<F extends Record<string, number>, S extends Record<string, number | string>, T extends string = never, A extends string = never>(
  page: string,
  ids: readonly string[],
  make: (id: string, index: number) => Pick<StoryStep<F, S, T, A>, "fade" | "set" | "top" | "act">,
): StoryStep<F, S, T, A>[] {
  const texts = textsOf(page, language());
  return ids.map((id, index) => ({ id, say: stepText(texts, id) ?? `[${id}]`, ...make(id, index) }));
}

/** the approved label of a control, or null */
export function labelText(texts: ApprovedTexts | null, labelId: string): string | null {
  return texts?.labels[labelId]?.trim() || null;
}

/** the approved explanations that stand under a step, in the order of the file */
export function explanationsOf(texts: ApprovedTexts | null, stepId: string): Explanation[] {
  if (!texts) return [];
  return Object.entries(texts.explanations)
    .filter(([, each]) => each.step === stepId && each.label.trim() && each.lines.length)
    .map(([id, each]) => ({ id, label: each.label, lines: each.lines }));
}
