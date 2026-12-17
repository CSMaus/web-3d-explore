import { readFileSync } from "node:fs";
import path from "node:path";

/** the section of one page in docs/story-pack-6/90-other-pages.md: its three lines and the table of its steps */
const PAGES_FILE = path.resolve(process.cwd(), "../docs/story-pack-6/90-other-pages.md");
const LINES: Record<string, "question" | "leads" | "where"> = { "Вопрос": "question", "Куда ведёт": "leads", "Где мы": "where" };

export type Pair = { en: string; ru: string };
export type Row = Pair & { id: string; act: string };
export type PageTable = { question: Pair; leads: Pair; where: Pair; rows: Row[] };

/** what the code holds of a page, to be set against its table */
export type Held = {
  job: string;
  steps: { id: string; say: string }[];
  /** the id of each step of the scene and the number of its actions */
  scene: { id: string; acts: number }[];
  ru: Record<string, string>;
};

/** every place the code differs from the table, word for word; the line names the step */
export function textProblems(table: PageTable, held: Held): string[] {
  const out: string[] = [];
  if (held.job !== table.question.en) out.push(`question: the list says "${held.job}"`);
  for (const key of ["question", "leads", "where"] as const) {
    if (held.ru[table[key].en] !== table[key].ru) out.push(`${key}: no Russian text equal to the table's for "${table[key].en.slice(0, 30)}"`);
  }
  if (table.rows.length !== held.steps.length) out.push(`steps: ${held.steps.length} in code, ${table.rows.length} in the table`);
  table.rows.forEach((row, i) => {
    const step = held.steps[i];
    if (!step) return;
    if (step.id !== row.id) out.push(`step ${row.id}: the code has ${step.id} in its place`);
    if (held.scene[i]?.id !== row.id) out.push(`step ${row.id}: the scene has ${held.scene[i]?.id} in its place`);
    if (step.say !== row.en) out.push(`step ${row.id}: the English text differs from the table`);
    if (held.ru[step.say] !== row.ru) out.push(`step ${row.id}: the Russian text differs from the table`);
    const acts = held.scene[i]?.acts ?? 0;
    if (/^нет$/i.test(row.act) !== (acts === 0)) out.push(`step ${row.id}: the table says "${row.act}", the scene has ${acts} actions`);
  });
  return out;
}

export function tableOf(page: string): PageTable | null {
  const lines = readFileSync(PAGES_FILE, "utf8").split("\n");
  const from = lines.findIndex((l) => l.startsWith("## Страница `") && (l.includes(`\`${page}\``) || l.includes(`/${page}\``)));
  if (from < 0) return null;
  const rest = lines.slice(from + 1);
  const section = rest.slice(0, Math.max(0, rest.findIndex((l) => l.startsWith("## "))) || rest.length);
  const out: Partial<PageTable> = { rows: [] };
  for (const line of section) {
    const own = /^- (Вопрос|Куда ведёт|Где мы): `(.+)` \/ «(.+)»\s*$/.exec(line);
    if (own) {
      out[LINES[own[1]]] = { en: own[2], ru: own[3] };
      continue;
    }
    const cells = line.split("|").map((c) => c.trim());
    const id = /^`([^`]+)`$/.exec(cells[1] ?? "");
    if (cells.length >= 7 && id) out.rows?.push({ id: id[1], en: cells[2], ru: cells[3], act: cells[4] });
  }
  return out as PageTable;
}
