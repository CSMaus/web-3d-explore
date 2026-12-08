// the whole loop for named texts in one language: write, script check, critic, rewrite with the defects,
// gaps of a step turned into explanation claims, approved text written, summary table.
// the model call is a dependency, so the loop runs without a network in tests

import type { ApprovedTexts, Claim, GlossaryEntry, LabelForm, Lang, StepTask, Tasks } from "../../src/explain/types.ts";
import type { Answer, ClaimAnswer, Kind, StepAnswer, TextAnswer } from "./check.ts";
import { numbersIn } from "./check.ts";
import { criticRequest, parseVerdict, type Gap, type Verdict } from "./critic.ts";
import { builtContext, jobOf, missingLabels, runJob, type Deps } from "./generate.ts";
import { withForms } from "./glossary.ts";
import { PAGE_TASKS, builtRows, type KnownEntry } from "./request.ts";
import { DEFAULT_FORM } from "./rules.ts";
import { MAX_ATTEMPTS, MAX_ROUNDS } from "./settings.ts";
import { hashOf, isApproved, withApproved } from "./store.ts";

export type Status = "approved" | "last" | "failed" | "skipped";

export type Row = { kind: Kind; id: string; lang: Lang; status: Status; rounds: number; requests: number; defects: string[] };

const KIND_ORDER: Kind[] = ["page", "label", "step", "claim"];

const TITLE_FORM: LabelForm = "name";

export function linesOf(kind: Kind, answer: Answer): string[] {
  if (kind === "step") return (answer as StepAnswer).lines;
  if (kind === "claim") return (answer as ClaimAnswer).lines.map((l) => (l.kind === "calc" ? `[calculation] ${l.text}` : l.text));
  return [(answer as TextAnswer).text];
}

function bulleted(items: string[]): string {
  return items.length > 0 ? items.map((s) => `- ${s}`).join("\n") : "- none";
}

// the task of a text as the critic reads it
export function taskText(tasks: Tasks, kind: Kind, id: string, approvedSteps: Record<string, { lines: string[] }>, labels: Record<string, string> = {}, glossary: GlossaryEntry[] = [], lang: Lang = "ru"): string {
  if (kind === "step") {
    const t = tasks.steps.find((s) => s.id === id);
    if (!t) throw new Error(`no step task "${id}"`);
    const ctx = builtContext(tasks, id, false, approvedSteps);
    const before = ctx.previous ?? [];
    return [
      `Point:\n${t.point}`,
      `Already explained by the earlier steps of the page, in order (the reader knows these: a text may use them freely and is never asked to explain them):\n${bulleted(builtRows(ctx.earlier ?? [], lang, glossary))}`,
      `Shown:\n${bulleted(t.shows)}`,
      `Calculation lines on the picture:\n${bulleted(t.chain)}`,
      `Words introduced here:\n${bulleted(t.terms)}`,
      `Known to the reader:\n${bulleted(t.known)}`,
      `Words the reader must not meet yet:\n${bulleted(t.avoid)}`,
      `The two steps before:\n${bulleted(before.map((p) => `${p.id}: ${p.lines.join(" ")}`))}`,
    ].join("\n");
  }
  if (kind === "label") {
    const t = tasks.labels.find((s) => s.id === id);
    if (!t) throw new Error(`no label task "${id}"`);
    const agreed = (t.agree ?? []).filter((k) => labels[k] !== undefined).map((k) => `${k}: ${labels[k]}`);
    const fixed = (t.glossary ?? []).flatMap((g) => {
      const word = glossary.find((e) => e.id === g)?.form[lang];
      return word ? [`${g}: ${word}`] : [];
    });
    return [
      `Form:\n${t.form ?? DEFAULT_FORM}`,
      `What the label stands for:\n${t.control}`,
      `Unit:\n${t.unit}`,
      `Values it may mention:\n${t.bounds}`,
      `Approved for the same thing or the same unit:\n${bulleted(agreed)}`,
      `Words fixed by the glossary for the notions of this label; the accepted term is this word, and the label is held to it (an ending may change):\n${bulleted(fixed)}`,
    ].join("\n");
  }
  if (kind === "page") {
    const t = tasks.page.find((s) => s.id === id);
    if (!t) throw new Error(`no page task "${id}"`);
    return `The line "${t.id}" of the page. ${PAGE_TASKS[t.id]}\n${t.id === "title" ? `Form:\n${TITLE_FORM}\n` : ""}Point:\n${t.point}`;
  }
  const c = tasks.claims.find((s) => s.id === id);
  if (!c) throw new Error(`no claim "${id}"`);
  const before = builtContext(tasks, c.step, true, approvedSteps).previous ?? [];
  return [
    `Statement to explain and end on:\n${c.claim}`,
    `Calculation lines:\n${bulleted(c.chain)}`,
    `Things to explain on the way:\n${bulleted(c.needs)}`,
    `Known to the reader:\n${bulleted(c.known)}`,
    `Everyday thing to start from:\n${c.anchor}`,
    `The steps before:\n${bulleted(before.map((p) => `${p.id}: ${p.lines.join(" ")}`))}`,
  ].join("\n");
}

// an explanation claim made from a gap of a step: the step's own fields, the chain lines that the claim names
export function gapClaim(step: StepTask, gap: Gap): Claim {
  const own = new Set(numbersIn(gap.claim));
  const chain = step.chain.filter((line) => numbersIn(line).every((n) => own.has(n)));
  return { id: `${step.id}-${hashOf(gap.term).slice(0, 6)}`, step: step.id, claim: gap.claim, chain, needs: [gap.term], known: step.known, anchor: step.point };
}

// the form a text is judged by: a label has its own, a page title is a name, the other texts have none
export function formOf(tasks: Tasks, kind: Kind, id: string): LabelForm | undefined {
  if (kind === "label") return tasks.labels.find((l) => l.id === id)?.form ?? DEFAULT_FORM;
  return kind === "page" && id === "title" ? TITLE_FORM : undefined;
}

async function judge(kind: Kind, lang: Lang, task: string, lines: string[], deps: Deps, form?: LabelForm): Promise<Verdict> {
  let violations: string[] = [];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const note = violations.length > 0 ? `\nThe previous verdict was rejected for these reasons. Fix every one:\n${bulleted(violations)}` : "";
    const parsed = parseVerdict(kind, await deps.call(criticRequest(kind, lang, task, lines, form) + note));
    if (parsed.ok) return parsed.verdict;
    violations = parsed.violations;
  }
  throw new Error(`the critic gave no valid verdict in ${MAX_ATTEMPTS} attempts: ${violations.join("; ")}`);
}

type Result = { row: Row; answer: Answer | null; gaps: Gap[] };

// one text in one language, at most MAX_ROUNDS rounds of writing and critique
export async function runText(
  tasks: Tasks,
  kind: Kind,
  id: string,
  lang: Lang,
  registry: KnownEntry[],
  approved: ApprovedTexts,
  deps: Deps,
  glossary: GlossaryEntry[] = [],
): Promise<Result> {
  const row: Row = { kind, id, lang, status: "failed", rounds: 0, requests: 0, defects: [] };
  const task = taskText(tasks, kind, id, approved.steps, approved.labels, glossary, lang);
  const form = formOf(tasks, kind, id);
  let defects: string[] = [];
  let last: Answer | null = null;
  let gaps: Gap[] = [];
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const job = jobOf(tasks, kind, id, lang, registry, approved.labels, approved.steps, glossary);
    const out = await runJob(job, deps, defects);
    row.rounds = round;
    row.requests += out.attempts;
    if (!out.ok || !out.answer) {
      row.defects = out.violations;
      return { row, answer: last, gaps };
    }
    const verdict = await judge(kind, lang, task, linesOf(kind, out.answer), deps, form);
    row.requests++;
    last = out.answer;
    gaps = verdict.gaps;
    if (verdict.pass) {
      row.status = "approved";
      row.defects = [];
      return { row, answer: last, gaps };
    }
    defects = verdict.defects;
    row.defects = defects;
    deps.log({ time: new Date().toISOString(), kind, id, lang, attempt: 0, model: deps.model, outcome: "reviewer", violations: defects, raw: "", taskHash: job.hash });
  }
  row.status = last ? "last" : "failed";
  return { row, answer: last, gaps };
}

export type Plan = {
  tasks: Tasks;
  lang: Lang;
  kinds: Kind[];
  // null runs every text of the kinds; otherwise only these ids
  ids: string[] | null;
  registry: KnownEntry[];
  approved: ApprovedTexts;
  deps: Deps;
  save: (approved: ApprovedTexts) => void;
  // the topic glossary; the form of a term is filled from the first approved text that reports it, and saved at once
  glossary?: GlossaryEntry[];
  saveGlossary?: (glossary: GlossaryEntry[]) => void;
  say?: (line: string) => void;
};

function idsOf(tasks: Tasks, kind: Kind): string[] {
  if (kind === "page") return tasks.page.map((t) => t.id);
  if (kind === "step") return tasks.steps.map((t) => t.id);
  if (kind === "label") return tasks.labels.map((t) => t.id);
  return tasks.claims.map((t) => t.id);
}

// the named texts of one language, in the order labels, steps, claims; each approved text is saved at once
export async function runLang(plan: Plan): Promise<Row[]> {
  const rows: Row[] = [];
  let approved = plan.approved;
  let glossary = plan.glossary ?? [];
  const say = plan.say ?? (() => undefined);
  const take = async (tasks: Tasks, kind: Kind, id: string): Promise<Result> => {
    const result = await runText(tasks, kind, id, plan.lang, plan.registry, approved, plan.deps, glossary);
    rows.push(result.row);
    say(`${kind} ${id} ${plan.lang}: ${result.row.status}, rounds ${result.row.rounds}`);
    if (result.answer && result.row.status !== "failed") {
      const next = withForms(glossary, plan.lang, result.answer.terms);
      if (next !== glossary) {
        glossary = next;
        plan.saveGlossary?.(glossary);
      }
      const claim = kind === "claim" ? tasks.claims.find((c) => c.id === id) : undefined;
      approved = withApproved(approved, kind, id, result.answer, claim);
      plan.save(approved);
    }
    return result;
  };
  for (const kind of KIND_ORDER.filter((k) => plan.kinds.includes(k)))
    for (const id of idsOf(plan.tasks, kind).filter((i) => plan.ids === null || plan.ids.includes(i))) {
      if (kind === "step") {
        const step = plan.tasks.steps.find((s) => s.id === id);
        const missing = step ? missingLabels(step, approved.labels) : [];
        if (missing.length > 0) {
          rows.push({ kind, id, lang: plan.lang, status: "skipped", rounds: 0, requests: 0, defects: [`labels not approved in ${plan.lang}: ${missing.join(", ")}`] });
          continue;
        }
      }
      const result = await take(plan.tasks, kind, id);
      if (kind !== "step") continue;
      for (const gap of result.gaps) {
        const step = plan.tasks.steps.find((s) => s.id === id);
        if (!step) continue;
        const claim = gapClaim(step, gap);
        if (isApproved(approved, "claim", claim.id)) continue;
        await take({ ...plan.tasks, claims: [...plan.tasks.claims, claim] }, "claim", claim.id);
      }
    }
  return rows;
}

// the summary of one page and language: how many texts, how many rounds, what did not pass
export function tableOf(page: string, lang: Lang, rows: Row[]): string[] {
  const done = rows.filter((r) => r.status === "approved").length;
  const rounds = rows.reduce((n, r) => n + r.rounds, 0);
  const requests = rows.reduce((n, r) => n + r.requests, 0);
  const out = [`${page} ${lang}: texts ${rows.length}, passed ${done}, rounds ${rounds}, requests ${requests}, not passed ${rows.length - done}`];
  for (const r of rows.filter((x) => x.status !== "approved")) {
    out.push(`  ${r.kind} ${r.id}: ${r.status}, rounds ${r.rounds}`);
    for (const d of r.defects) out.push(`    - ${d}`);
  }
  return out;
}
