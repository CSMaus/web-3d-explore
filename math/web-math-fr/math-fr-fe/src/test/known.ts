import type { Claim } from "@/explain/types";

/** one entry of src/explain/known.json: what was explained, where first, and its gist in each language of the site */
export type KnownEntry = { id: string; page: string; claim: string; gist: Record<string, string> };

/** the claims of each page, from its tasks file */
export type ClaimsOf = Record<string, Pick<Claim, "id" | "known">[]>;

/**
 * every place the registry breaks its rules: ids unique, entries in the order of the pages of the topic,
 * a gist in every language of the site, the page and claim of an entry named in the tasks, and a claim
 * leaning only on entries that stand before it (a claim with no entry of its own yet leans on entries of
 * earlier pages, or of its own page)
 */
export function knownProblems(entries: KnownEntry[], pages: string[], languages: string[], claims: ClaimsOf = {}): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  entries.forEach((entry) => {
    if (seen.has(entry.id)) out.push(`${entry.id}: the id stands twice`);
    seen.add(entry.id);
    if (!pages.includes(entry.page)) out.push(`${entry.id}: the page ${entry.page} is not a page of the topic`);
    if (claims[entry.page] && !claims[entry.page].some((c) => c.id === entry.claim)) out.push(`${entry.id}: no claim ${entry.claim} in the tasks of ${entry.page}`);
    for (const code of languages) if (!entry.gist?.[code]?.trim()) out.push(`${entry.id}: no gist in ${code}`);
  });
  entries.forEach((entry, i) => {
    const before = entries.slice(0, i).map((e) => pages.indexOf(e.page));
    if (before.some((p) => p > pages.indexOf(entry.page))) out.push(`${entry.id}: stands after an entry of a later page`);
  });
  for (const [page, list] of Object.entries(claims)) {
    for (const claim of list) {
      const own = entries.findIndex((e) => e.page === page && e.claim === claim.id);
      for (const name of claim.known) {
        const at = entries.findIndex((e) => e.id === name);
        if (at < 0) out.push(`${page}/${claim.id}: leans on ${name}, which is not in the registry`);
        else if (own >= 0 && at >= own) out.push(`${page}/${claim.id}: leans on ${name}, which does not stand before it`);
        else if (own < 0 && pages.indexOf(entries[at].page) > pages.indexOf(page)) out.push(`${page}/${claim.id}: leans on ${name}, which comes from a later page`);
      }
    }
  }
  return out;
}
