// what the scene of a page shows on each step, read for the field `shows` of the step tasks: the scene is the source, so the
// request cannot go stale. the scene needs the test runner (its canvas and its table of letter widths), so a run of one test
// writes the lines to a file and this reads it

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import type { Tasks } from "../../src/explain/types.ts";

const ROOT = `${import.meta.dirname}/../../`;
const DUMP_TEST = "src/test/shows.dump.test.ts";
const OUT_DIR = `${ROOT}.vitest/json/`;
const FIRST_LINES = 12;

// topic/page to the file of its reader, src/scenes/<topic>/<page>Shows.ts
export const readerPath = (page: string) => `${ROOT}src/scenes/${page}Shows.ts`;

// the lines of what each step shows, or null for a page whose scene has no reader
export function readShows(page: string): Record<string, string[]> | null {
  if (!existsSync(readerPath(page))) return null;
  mkdirSync(OUT_DIR, { recursive: true });
  const out = `${OUT_DIR}shows-${page.replace("/", "-")}.json`;
  const run = spawnSync(`${ROOT}node_modules/.bin/vitest`, ["run", DUMP_TEST], {
    cwd: ROOT,
    env: { ...process.env, EXPLAIN_SHOWS: page, EXPLAIN_SHOWS_OUT: out },
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  if (run.status !== 0) throw new Error(`reading what the scene of ${page} shows failed:\n${(run.stdout + run.stderr).split("\n").slice(0, FIRST_LINES).join("\n")}`);
  return JSON.parse(readFileSync(out, "utf8")) as Record<string, string[]>;
}

// the tasks with the shows of each step as the scene gives them; every step must have its lines
export function withShows(tasks: Tasks, shows: Record<string, string[]> | null): Tasks {
  if (!shows) return tasks;
  return {
    ...tasks,
    steps: tasks.steps.map((step) => {
      if (!shows[step.id]) throw new Error(`the scene shows nothing for the step ${step.id}`);
      return { ...step, shows: shows[step.id] };
    }),
  };
}
