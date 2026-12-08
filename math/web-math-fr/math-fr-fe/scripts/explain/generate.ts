// one task in one language: request, script check, retry with the violations appended

import type { GlossaryEntry, Lang, StepTask, Tasks } from "../../src/explain/types.ts";
import {
  checkClaim,
  checkLabel,
  checkPage,
  checkStep,
  fixDashes,
  onlyDashes,
  parseAnswer,
  type Answer,
  type ClaimAnswer,
  type Kind,
  type StepAnswer,
  type TextAnswer,
} from "./check.ts";
import {
  PAGE_TASKS,
  REQUEST_VERSION,
  claimRequest,
  labelRequest,
  pageRequest,
  stepRequest,
  type BuiltContext,
  type Extras,
  type KnownEntry,
} from "./request.ts";
import { MAX_ATTEMPTS, PREVIOUS_STEPS } from "./settings.ts";
import { hashOf } from "./store.ts";

export type Job = {
  kind: Kind;
  id: string;
  lang: Lang;
  prompt: (extras: Extras) => string;
  check: (answer: Answer) => string[];
  hash: string;
};

export type LogRecord = {
  time: string;
  kind: Kind;
  id: string;
  lang: Lang;
  attempt: number;
  model: string;
  // "reviewer" is a rejection by a reviewer, written once per id when a rerun carries defects; it is not a request
  outcome: "accepted" | "rejected" | "error" | "reviewer";
  violations: string[];
  raw: string;
  // fingerprint of the data of the task; records written before it existed have none
  taskHash?: string;
};

export type Deps = {
  call: (prompt: string) => Promise<string>;
  log: (record: LogRecord) => void;
  model: string;
  now?: () => string;
};

export type Outcome = { ok: boolean; answer: Answer | null; attempts: number; rejected: number; violations: string[] };

// the first step whose shows names the label id, as "(подпись id)" or in a list "(подписи a, b, id)"
export function firstStepOf(tasks: Tasks, labelId: string): StepTask | undefined {
  const named = new RegExp(`подпис[иь][^)]*(?<![\\w.-])${labelId.replace(/\./g, "\\.")}(?![\\w.-])`);
  return tasks.steps.find((s) => s.shows.some((line) => named.test(line)));
}

const SHOWN_LABELS = /\(подпис[иь]\s+([^)]*)\)/g;
// a label id is lowercase words and digits joined by dots: `odo.name`, `side.after1`
const LABEL_ID = /^[a-z][a-z0-9.]*$/;

// the label ids that the shows of a step name
export function labelIdsIn(shows: string[]): string[] {
  const ids: string[] = [];
  for (const line of shows)
    for (const m of line.matchAll(SHOWN_LABELS))
      for (const token of m[1].split(",").map((s) => s.trim())) if (LABEL_ID.test(token) && !ids.includes(token)) ids.push(token);
  return ids;
}

// the label ids of the step that have no approved text in the language
export function missingLabels(task: StepTask, approved: Record<string, string>): string[] {
  return labelIdsIn(task.shows).filter((id) => approved[id] === undefined);
}

// the step with the approved text of each named label in place of its id, so that the model sees the words on the picture
export function withLabelTexts(task: StepTask, approved: Record<string, string>): StepTask {
  const shows = task.shows.map((line) =>
    line.replace(SHOWN_LABELS, (whole, group: string) => {
      const words = group.split(",").map((s) => s.trim());
      const lead = whole.startsWith("(подписи") ? "подписи" : "подпись";
      return `(${lead} ${words.map((w) => (approved[w] !== undefined && LABEL_ID.test(w) ? `«${approved[w]}»` : w)).join(", ")})`;
    }),
  );
  return { ...task, shows };
}

// the data that a task is made of, for its fingerprint and for the status listing
export function taskDataOf(tasks: Tasks, kind: Kind, id: string): unknown {
  if (kind === "page") {
    const t = tasks.page.find((s) => s.id === id);
    return t ? { ...t, task: PAGE_TASKS[t.id] } : undefined;
  }
  if (kind === "step") {
    const t = tasks.steps.find((s) => s.id === id);
    return t ? { ...t, requestVersion: REQUEST_VERSION } : undefined;
  }
  if (kind === "label") return tasks.labels.find((s) => s.id === id);
  const c = tasks.claims.find((s) => s.id === id);
  return c ? { ...c, requestVersion: REQUEST_VERSION } : undefined;
}

// the steps before a step (or up to and including the step of a claim), with the approved squeeze lines among them
export function builtContext(tasks: Tasks, stepId: string, inclusive: boolean, approvedSteps: Record<string, { lines: string[] }>): BuiltContext {
  const at = tasks.steps.findIndex((s) => s.id === stepId);
  const earlier = at < 0 ? [] : tasks.steps.slice(0, inclusive ? at + 1 : at);
  const squeeze = earlier.some((s) => s.id === "squeeze") ? (approvedSteps.squeeze?.lines ?? []) : [];
  const previous = earlier
    .slice(-PREVIOUS_STEPS)
    .filter((s) => approvedSteps[s.id] !== undefined)
    .map((s) => ({ id: s.id, lines: approvedSteps[s.id].lines }));
  return { earlier, squeeze, previous };
}

// --ids a,b,c
export function idList(flag: string): string[] {
  return flag.split(",").map((s) => s.trim()).filter((s) => s !== "");
}

// the defects file: { "<id>": ["defect line", ...] }
export function parseDefects(text: string): Record<string, string[]> {
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new Error("the defects file must be an object of id to a list of lines");
  const out: Record<string, string[]> = {};
  for (const [id, lines] of Object.entries(raw)) {
    if (!Array.isArray(lines) || lines.some((l) => typeof l !== "string")) throw new Error(`defects of "${id}" must be a list of strings`);
    out[id] = lines as string[];
  }
  return out;
}

export function jobOf(
  tasks: Tasks,
  kind: Kind,
  id: string,
  lang: Lang,
  registry: KnownEntry[],
  approvedLabels: Record<string, string> = {},
  approvedSteps: Record<string, { lines: string[] }> = {},
  glossary: GlossaryEntry[] = [],
): Job {
  const hash = hashOf(taskDataOf(tasks, kind, id));
  if (kind === "step") {
    const t = tasks.steps.find((s) => s.id === id);
    if (!t) throw new Error(`no step task "${id}"`);
    const shown = withLabelTexts(t, approvedLabels);
    return {
      kind,
      id,
      lang,
      hash,
      prompt: (e) => stepRequest(shown, registry, lang, e, builtContext(tasks, id, false, approvedSteps), glossary),
      check: (a) => checkStep(a as StepAnswer, shown, lang, glossary),
    };
  }
  if (kind === "label") {
    const t = tasks.labels.find((s) => s.id === id);
    if (!t) throw new Error(`no label task "${id}"`);
    const agreed = (t.agree ?? []).filter((k) => k !== id && approvedLabels[k] !== undefined);
    const others = Object.fromEntries(agreed.map((k) => [k, approvedLabels[k]]));
    const units = agreed.filter((k) => tasks.labels.find((l) => l.id === k)?.form === "unit").map((k) => approvedLabels[k]);
    const ctx = { step: firstStepOf(tasks, id), approved: others };
    return { kind, id, lang, hash, prompt: (e) => labelRequest(t, lang, e, ctx, glossary), check: (a) => checkLabel(a as TextAnswer, t, lang, glossary, units) };
  }
  if (kind === "page") {
    const t = tasks.page.find((s) => s.id === id);
    if (!t) throw new Error(`no page task "${id}"`);
    return { kind, id, lang, hash, prompt: (e) => pageRequest(t, lang, e, glossary), check: (a) => checkPage(a as TextAnswer, t, lang, glossary) };
  }
  const c = tasks.claims.find((s) => s.id === id);
  if (!c) throw new Error(`no claim "${id}"`);
  const shows = tasks.steps.find((s) => s.id === c.step)?.shows ?? [];
  return {
    kind,
    id,
    lang,
    hash,
    prompt: (e) => claimRequest(c, registry, lang, e, builtContext(tasks, c.step, true, approvedSteps), glossary),
    check: (a) => checkClaim(a as ClaimAnswer, c, lang, shows, glossary),
  };
}

export async function runJob(job: Job, deps: Deps, defects: string[] = []): Promise<Outcome> {
  const now = deps.now ?? (() => new Date().toISOString());
  let violations: string[] = [];
  let rejected = 0;
  let answer: Answer | null = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const prompt = job.prompt({ defects, violations });
    let raw = "";
    let found: string[];
    let parsed: Answer | null = null;
    try {
      raw = await deps.call(prompt);
      const p = parseAnswer(job.kind, raw);
      if (p.ok) {
        parsed = p.answer;
        found = job.check(p.answer);
        if (onlyDashes(found)) {
          const fixed = fixDashes(p.answer);
          const again = job.check(fixed);
          if (again.length === 0) {
            parsed = fixed;
            found = again;
          }
        }
      } else found = p.violations;
    } catch (e) {
      deps.log({ time: now(), kind: job.kind, id: job.id, lang: job.lang, attempt, model: deps.model, outcome: "error", violations: [String(e)], raw, taskHash: job.hash });
      throw e;
    }
    const ok = found.length === 0;
    deps.log({ time: now(), kind: job.kind, id: job.id, lang: job.lang, attempt, model: deps.model, outcome: ok ? "accepted" : "rejected", violations: found, raw, taskHash: job.hash });
    if (ok) return { ok: true, answer: parsed, attempts: attempt, rejected, violations: [] };
    rejected++;
    violations = found;
    answer = parsed;
  }
  return { ok: false, answer, attempts: MAX_ATTEMPTS, rejected, violations };
}
