import type { ApprovedTexts } from "@/explain/types";

/** the four languages of the site, each with its approved file when the page has one */
export const APPROVED_LANGUAGES = ["ru", "en", "ko", "fr"];
export type Approved = Record<string, Partial<ApprovedTexts> | undefined>;

/** whether the page has an approved file in any language: then its texts are those of the files, not the table's */
export function hasApproved(files: Approved): boolean {
  return APPROVED_LANGUAGES.some((code) => files[code]);
}

/**
 * every place the code differs from the approved files: the ids of the steps of the scene and of the code in the
 * same order, no step in a file that the code does not have, the steps of a file in the order of the code, no
 * explanation under a step the code does not have, and a text for each line of the page that a file holds.
 * `languages` are the ones the files are held to: a page that was rebuilt is held to the language it was written in until its translations are made
 */
export function approvedTextProblems(files: Approved, code: string[], scene: string[], languages: string[] = APPROVED_LANGUAGES): string[] {
  const out: string[] = [];
  if (code.join() !== scene.join()) out.push(`steps: the code has ${code.join(",")} and the scene has ${scene.join(",")}`);
  for (const lang of languages) {
    const file = files[lang];
    if (!file) continue;
    for (const key of ["title", "question", "leads", "where"] as const) {
      if (file.page && !file.page[key]?.trim()) out.push(`${lang}: page ${key} is empty`);
    }
    const ids = Object.keys(file.steps ?? {});
    for (const id of ids) if (!code.includes(id)) out.push(`${lang}: step ${id} is in the file and not in the code`);
    const order = ids.filter((id) => code.includes(id));
    if (order.join() !== code.filter((id) => order.includes(id)).join()) out.push(`${lang}: the steps of the file are not in the order of the code`);
    for (const [id, each] of Object.entries(file.explanations ?? {})) {
      if (!code.includes(each.step)) out.push(`${lang}: explanation ${id} stands under step ${each.step}, which the code does not have`);
    }
  }
  return out;
}

/** every step and every label with no approved text in some language of the site (or of `languages`) */
export function approvedKeyProblems(files: Approved, code: string[], labels: string[], languages: string[] = APPROVED_LANGUAGES): string[] {
  const out: string[] = [];
  for (const lang of languages) {
    const file = files[lang];
    if (!file) {
      out.push(`${lang}: no approved file`);
      continue;
    }
    for (const id of code) if (!file.steps?.[id]?.lines?.some((line) => line.trim())) out.push(`${lang}: no approved text for step ${id}`);
    for (const id of labels) if (!file.labels?.[id]?.trim()) out.push(`${lang}: no approved text for label ${id}`);
  }
  return out;
}
