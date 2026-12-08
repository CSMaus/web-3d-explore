// npm run explain:run | explain:generate | explain:approve | explain:status
//   explain:run      -- <topic>/<page> -l ru,en [-k step,label,claim,page] [-i a,b,c]
//     the full loop: write, script check, critic, rewrite, approve, summary table per language;
//     -k limits the kinds (default all), -i limits the texts to the named ids (default all)
//   explain:generate -- <topic>/<page> -k step|label|claim|page -l ru [-i a,b,c] [-d <file.json>]
//     one candidate per text without the critic; the defects file is { "<id>": ["defect line", ...] };
//     without -i it reruns the ids in the file
//   explain:approve  -- <topic>/<page> -k <kind> -l ru -i a,b,c
//   explain:status   -- <topic>/<page> [-l ru]

import { existsSync, readFileSync } from "node:fs";
import type { GlossaryEntry, Lang, Tasks } from "../../src/explain/types.ts";
import { withForms } from "./glossary.ts";
import type { Kind } from "./check.ts";
import { loadEnv } from "./env.ts";
import { idList, jobOf, missingLabels, parseDefects, runJob, taskDataOf } from "./generate.ts";
import { callModel } from "./provider.ts";
import type { KnownEntry } from "./request.ts";
import { runLang, tableOf } from "./run.ts";
import { readShows, withShows } from "./scene.ts";
import { modelName } from "./settings.ts";
import {
  appendLog,
  approvedPath,
  countsOf,
  dataChanged,
  hashOf,
  isApproved,
  knownPath,
  readApproved,
  readCandidate,
  readGlossary,
  readLog,
  setStepOrder,
  tasksPath,
  totalsOf,
  versionOf,
  withApproved,
  writeApproved,
  writeCandidate,
  writeGlossary,
} from "./store.ts";

const LANGS: Lang[] = ["ru", "en", "ko", "fr"];
const KINDS: Kind[] = ["page", "step", "label", "claim"];

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

function parseArgs(argv: string[]) {
  const flags: Record<string, string> = {};
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (/^-[a-z]$/.test(a)) flags[a.slice(1)] = argv[++i] ?? "";
    else rest.push(a);
  }
  return { flags, page: rest[0] ?? "" };
}

async function loadTasks(page: string): Promise<Tasks> {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(page)) fail("give the page as <topic>/<page>");
  if (!existsSync(tasksPath(page))) fail(`no tasks file: ${tasksPath(page)}`);
  const mod = (await import(tasksPath(page))) as { tasks: Tasks };
  setStepOrder(mod.tasks.steps.map((s) => s.id));
  return withShows(mod.tasks, readShows(page));
}

function loadRegistry(): KnownEntry[] {
  if (!existsSync(knownPath())) return [];
  const raw = JSON.parse(readFileSync(knownPath(), "utf8")) as KnownEntry[] | { entries?: KnownEntry[] };
  return Array.isArray(raw) ? raw : (raw.entries ?? []);
}

// the glossary belongs to the pages of the topic; the texts of the site itself (site/...) have none
function glossaryOf(page: string): GlossaryEntry[] {
  return page.startsWith("site/") ? [] : readGlossary();
}

function kindOf(flag: string | undefined): Kind {
  if (!KINDS.includes(flag as Kind)) fail(`-k must be one of ${KINDS.join(", ")}`);
  return flag as Kind;
}

function langOf(flag: string | undefined): Lang {
  if (!LANGS.includes(flag as Lang)) fail(`-l must be one of ${LANGS.join(", ")}`);
  return flag as Lang;
}

function kindsOf(flag: string | undefined): Kind[] {
  return flag ? idList(flag).map(kindOf) : KINDS;
}

function langsOf(flag: string | undefined): Lang[] {
  if (!flag) fail("-l is required, for example -l ru,en");
  return idList(flag as string).map(langOf);
}

// -i names texts and must name existing ones, so that a typo does not pass as an empty run
function namedIds(tasks: Tasks, kinds: Kind[], flag: string | undefined): string[] | null {
  if (!flag) return null;
  const ids = idList(flag);
  const known = kinds.flatMap((k) => idsOf(tasks, k));
  const unknown = ids.filter((i) => !known.includes(i));
  if (unknown.length > 0) fail(`no text with the id: ${unknown.join(", ")}`);
  return ids;
}

async function run(page: string, flags: Record<string, string>): Promise<void> {
  const tasks = await loadTasks(page);
  const kinds = kindsOf(flags.k);
  const langs = langsOf(flags.l);
  const ids = namedIds(tasks, kinds, flags.i);
  loadEnv();
  const registry = loadRegistry();
  const deps = { call: callModel, log: (r: Parameters<typeof appendLog>[1]) => appendLog(page, r), model: modelName() };
  for (const lang of langs) {
    const rows = await runLang({
      tasks,
      lang,
      kinds,
      ids,
      registry,
      approved: readApproved(page, lang),
      deps,
      save: (a) => writeApproved(page, lang, a),
      glossary: glossaryOf(page),
      saveGlossary: writeGlossary,
      say: console.log,
    });
    for (const line of tableOf(page, lang, rows)) console.log(line);
  }
}

function idsOf(tasks: Tasks, kind: Kind): string[] {
  if (kind === "page") return tasks.page.map((t) => t.id);
  if (kind === "step") return tasks.steps.map((t) => t.id);
  if (kind === "label") return tasks.labels.map((t) => t.id);
  return tasks.claims.map((t) => t.id);
}

async function generate(page: string, flags: Record<string, string>): Promise<void> {
  const tasks = await loadTasks(page);
  const kind = kindOf(flags.k);
  const lang = langOf(flags.l);
  const defects = flags.d ? parseDefects(readFileSync(flags.d, "utf8")) : {};
  const ids = flags.i ? idList(flags.i) : flags.d ? Object.keys(defects) : idsOf(tasks, kind);
  loadEnv();
  const registry = loadRegistry();
  const approvedLabels = readApproved(page, lang).labels;
  const approvedSteps = readApproved(page, lang).steps;
  const deps = { call: callModel, log: (r: Parameters<typeof appendLog>[1]) => appendLog(page, r), model: modelName() };
  for (const id of ids) {
    const lines = defects[id] ?? [];
    // a step whose picture names a label with no approved text in the language is not sent
    if (kind === "step") {
      const step = tasks.steps.find((s) => s.id === id);
      const missing = step ? missingLabels(step, approvedLabels) : [];
      if (missing.length > 0) {
        console.log(`step ${id} ${lang}: not sent, labels not approved in ${lang}: ${missing.join(", ")}`);
        continue;
      }
    }
    const job = jobOf(tasks, kind, id, lang, registry, approvedLabels, approvedSteps, glossaryOf(page));
    // a rerun with defects stands for one rejection by a reviewer
    if (lines.length > 0)
      appendLog(page, { time: new Date().toISOString(), kind, id, lang, attempt: 0, model: deps.model, outcome: "reviewer", violations: lines, raw: "", taskHash: job.hash });
    const out = await runJob(job, deps, lines);
    console.log(`${kind} ${id} ${lang}: ${out.ok ? "candidate" : "rejected by the script"} (attempts ${out.attempts}, rejected ${out.rejected})`);
    if (out.ok && out.answer) {
      writeCandidate(page, { kind, id, lang, answer: out.answer, attempts: out.attempts, taskHash: job.hash });
      console.log(JSON.stringify(out.answer, null, 2));
    } else {
      console.log("last violations:");
      for (const v of out.violations) console.log(`- ${v}`);
    }
  }
}

async function approve(page: string, flags: Record<string, string>): Promise<void> {
  const tasks = await loadTasks(page);
  const kind = kindOf(flags.k);
  const lang = langOf(flags.l);
  const ids = flags.i ? idList(flags.i) : [];
  if (ids.length === 0) fail("-i is required");
  // all candidates are read first, so a missing one approves nothing
  const cands = ids.map((id) => {
    const cand = readCandidate(page, lang, kind, id);
    if (!cand) fail(`no candidate for ${kind} ${id} ${lang}; run explain:generate first`);
    return { id, cand };
  });
  let approved = readApproved(page, lang);
  let glossary = glossaryOf(page);
  for (const { id, cand } of cands) {
    const claim = kind === "claim" ? tasks.claims.find((c) => c.id === id) : undefined;
    approved = withApproved(approved, kind, id, cand.answer, claim);
    glossary = withForms(glossary, lang, cand.answer.terms);
  }
  writeApproved(page, lang, approved);
  if (glossary.length > 0) writeGlossary(glossary);
  for (const id of ids) console.log(`approved ${kind} ${id} ${lang}`);
}

async function status(page: string, flags: Record<string, string>): Promise<void> {
  const tasks = await loadTasks(page);
  const langs = flags.l ? [langOf(flags.l)] : LANGS;
  const log = readLog(page);
  for (const lang of langs) {
    const approved = readApproved(page, lang);
    for (const kind of KINDS)
      for (const id of idsOf(tasks, kind)) {
        const current = hashOf(taskDataOf(tasks, kind, id));
        const stale = dataChanged(log, kind, id, lang, current) ? " (data changed since its last request)" : "";
        const state = `${isApproved(approved, kind, id) ? "approved" : readCandidate(page, lang, kind, id) ? "candidate" : "none"}${stale}`;
        const c = countsOf(log, kind, id, lang);
        const version = versionOf(log, kind, id, lang, current);
        console.log(`${lang} ${kind} ${id}: ${state}, version ${version}, attempts ${c.attempts}, rejected by the script ${c.rejected}, rejected by a reviewer ${c.reviewerRejected}`);
      }
  }
  const t = totalsOf(log);
  console.log(`total: requests ${t.requests}, rejected by the script ${t.rejected}, rejected by a reviewer ${t.reviewerRejected}, errors ${t.errors}`);
}

/** writes the approved files of the page again by the same code path as a save, so their steps stand in the order of the code; no request is made and no text changes */
async function order(page: string): Promise<void> {
  await loadTasks(page);
  for (const lang of LANGS) {
    if (!existsSync(approvedPath(page, lang))) continue;
    writeApproved(page, lang, readApproved(page, lang));
    console.log(`ordered ${page} ${lang}`);
  }
}

const [command, ...argv] = process.argv.slice(2);
const { flags, page } = parseArgs(argv);
if (command === "run") await run(page, flags);
else if (command === "generate") await generate(page, flags);
else if (command === "approve") await approve(page, flags);
else if (command === "status") await status(page, flags);
else if (command === "order") await order(page);
else fail("commands: run, generate, approve, status, order");
