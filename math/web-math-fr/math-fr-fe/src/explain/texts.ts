import { language } from "@/lib/lang";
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
