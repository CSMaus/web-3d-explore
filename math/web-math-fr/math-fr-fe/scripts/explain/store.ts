// what is kept: approved texts (in git), candidates and the request log (outside git)

import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { ApprovedTexts, Claim, GlossaryEntry, Lang } from "../../src/explain/types.ts";
import type { Answer, ClaimAnswer, Kind, StepAnswer, TextAnswer } from "./check.ts";
import type { LogRecord } from "./generate.ts";

const ROOT = `${import.meta.dirname}/../../`;
const LOG_DIR = `${ROOT}scripts/explain/log/`;
const CAND_DIR = `${LOG_DIR}candidates/`;

export type Candidate = { kind: Kind; id: string; lang: Lang; answer: Answer; attempts: number; taskHash?: string };

const slug = (page: string) => page.replace("/", "-");

export const approvedPath = (page: string, lang: Lang) => `${ROOT}src/explain/${page}.${lang}.json`;
export const tasksPath = (page: string) => `${ROOT}src/explain/${page}.tasks.ts`;
export const knownPath = () => `${ROOT}src/explain/known.json`;
export const glossaryPath = () => `${ROOT}src/explain/glossary.json`;
const logPath =(page: string) => `${LOG_DIR}${slug(page)}.jsonl`;
const candPath = (page: string, lang: Lang, kind: Kind, id: string) => `${CAND_DIR}${slug(page)}.${lang}.${kind}.${id}.json`;

export function emptyApproved(): ApprovedTexts {
  return { page: { title: "", question: "", leads: "", where: "" }, steps: {}, labels: {}, explanations: {} };
}

export function readApproved(page: string, lang: Lang): ApprovedTexts {
  const p = approvedPath(page, lang);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as ApprovedTexts) : emptyApproved();
}

export function isApproved(a: ApprovedTexts, kind: Kind, id: string): boolean {
  if (kind === "page") return (a.page as Record<string, string>)[id] !== undefined && (a.page as Record<string, string>)[id] !== "";
  if (kind === "step") return a.steps[id] !== undefined;
  if (kind === "label") return a.labels[id] !== undefined;
  return a.explanations[id] !== undefined;
}

// pure: the approved file with one text added
export function withApproved(a: ApprovedTexts, kind: Kind, id: string, answer: Answer, claim?: Claim): ApprovedTexts {
  const next: ApprovedTexts = structuredClone(a);
  if (kind === "page") (next.page as Record<string, string>)[id] = (answer as TextAnswer).text;
  else if (kind === "label") next.labels[id] = (answer as TextAnswer).text;
  else if (kind === "step") next.steps[id] = { lines: (answer as StepAnswer).lines };
  else {
    if (!claim) throw new Error("a claim is needed to approve an explanation");
    next.explanations[id] = {
      step: claim.step,
      label: (answer as ClaimAnswer).button,
      lines: (answer as ClaimAnswer).lines.map((l) => ({ kind: l.kind, text: l.text })),
    };
  }
  return next;
}

// the ids of the steps of the page in the order of the code, given by the tasks file when it is loaded: the approved files keep their steps in this order
let stepOrder: string[] = [];
export function setStepOrder(ids: string[]): void {
  stepOrder = ids;
}

/** the approved file with its steps in the order of the code; a step the code does not name stands last, in the order it had */
export function inCodeOrder(a: ApprovedTexts, order: string[]): ApprovedTexts {
  const rank = (id: string): number => (order.includes(id) ? order.indexOf(id) : order.length);
  const steps = Object.fromEntries(Object.entries(a.steps).sort(([x], [y]) => rank(x) - rank(y)));
  return { ...a, steps };
}

export function writeApproved(page: string, lang: Lang, a: ApprovedTexts): void {
  const p = approvedPath(page, lang);
  mkdirSync(p.slice(0, p.lastIndexOf("/")), { recursive: true });
  writeFileSync(p, JSON.stringify(inCodeOrder(a, stepOrder), null, 2) + "\n");
}

export function readGlossary(): GlossaryEntry[] {
  return existsSync(glossaryPath()) ? (JSON.parse(readFileSync(glossaryPath(), "utf8")) as GlossaryEntry[]) : [];
}

// one entry to a line, as the file is kept
export function glossaryText(glossary: GlossaryEntry[]): string {
  const formOf = (g: GlossaryEntry) => {
    const each = Object.entries(g.form).map(([code, word]) => `${JSON.stringify(code)}: ${JSON.stringify(word)}`);
    return each.length > 0 ? `{ ${each.join(", ")} }` : "{}";
  };
  return `[\n${glossary.map((g) => `  { "id": ${JSON.stringify(g.id)}, "form": ${formOf(g)} }`).join(",\n")}\n]\n`;
}

export function writeGlossary(glossary: GlossaryEntry[]): void {
  writeFileSync(glossaryPath(), glossaryText(glossary));
}

export function appendLog(page: string, record: LogRecord): void {
  mkdirSync(LOG_DIR, { recursive: true });
  appendFileSync(logPath(page), JSON.stringify(record) + "\n");
}

export function readLog(page: string): LogRecord[] {
  const p = logPath(page);
  if (!existsSync(p)) return [];
  return readFileSync(p, "utf8")
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => JSON.parse(l) as LogRecord);
}

export function writeCandidate(page: string, c: Candidate): void {
  mkdirSync(CAND_DIR, { recursive: true });
  writeFileSync(candPath(page, c.lang, c.kind, c.id), JSON.stringify(c, null, 2) + "\n");
}

export function readCandidate(page: string, lang: Lang, kind: Kind, id: string): Candidate | null {
  const p = candPath(page, lang, kind, id);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as Candidate) : null;
}

// pure: counts for the status listing and the orchestrator's report
export function countsOf(log: LogRecord[], kind: Kind, id: string, lang: Lang) {
  const mine = log.filter((r) => r.kind === kind && r.id === id && r.lang === lang);
  return {
    attempts: mine.filter((r) => r.outcome !== "reviewer").length,
    rejected: mine.filter((r) => r.outcome === "rejected").length,
    reviewerRejected: mine.filter((r) => r.outcome === "reviewer").length,
  };
}

// a short fingerprint of the data of a task
export function hashOf(value: unknown): string {
  return createHash("sha1").update(JSON.stringify(value)).digest("hex").slice(0, 10);
}

// the version of a task: records of the first kind (no fingerprint, written before fingerprints) are version 1;
// each change of the fingerprint from one record to the next is a new version; data that changed after the last record is one more
export function versionOf(log: LogRecord[], kind: Kind, id: string, lang: Lang, currentHash: string): number {
  const mine = log.filter((r) => r.kind === kind && r.id === id && r.lang === lang && r.outcome !== "reviewer");
  let version = 1;
  let last: string | null = null;
  for (const r of mine) {
    const h = r.taskHash ?? "";
    if (last !== null && h !== last) version++;
    last = h;
  }
  // a fingerprint of the old kind says nothing about the current data, so only a real fingerprint can differ from it
  if (last !== null && last !== "" && last !== currentHash) version++;
  return version;
}

// whether the data of a task differ from those of its last request: its approved text was written for other data. a text with no
// request in the log, or whose last request has no fingerprint, says nothing about it
export function dataChanged(log: LogRecord[], kind: Kind, id: string, lang: Lang, currentHash: string): boolean {
  const mine = log.filter((r) => r.kind === kind && r.id === id && r.lang === lang && r.outcome !== "reviewer");
  const last = mine.length > 0 ? mine[mine.length - 1].taskHash : undefined;
  return last !== undefined && last !== "" && last !== currentHash;
}

export function totalsOf(log: LogRecord[]) {
  return {
    requests: log.filter((r) => r.outcome !== "reviewer").length,
    rejected: log.filter((r) => r.outcome === "rejected").length,
    reviewerRejected: log.filter((r) => r.outcome === "reviewer").length,
    errors: log.filter((r) => r.outcome === "error").length,
  };
}
