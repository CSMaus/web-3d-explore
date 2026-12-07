/**
 * checks one page of a story and prints at most 30 lines: one line for each thing wrong, the step named.
 *
 *   npm run story:check -- chaos/rossler
 *   npm run story:check -- chaos/rossler --browser
 *   npm run story:check -- chaos/rossler --list     every line of every check, none cut off
 *
 * without the browser: the texts, the keys, the numbers test of the page, neighbouring steps, layout, smoothness,
 * replay, the time of a frame and the rules of code (src/story.check.test.ts), all computed without a canvas.
 * with --browser, a chrome listening on 9390 and the dev server on 1263: two sheets of the steps, widths 1200
 * and 390, light, jpg, in shots/story/<topic>-<page>/, and the accessibility scan in both modes
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const MOST_LINES = 30;
const MOST_PER_TEST = 4;
const WIDTHS = [1200, 390];
const COLUMNS: Record<number, number> = { 1200: 3, 390: 6 };
const SHEET_QUALITY = "75";
const SITE = "http://localhost:1263";
const DEVTOOLS = "http://127.0.0.1:9390/json/list";
const SHOTS_LIMIT = 240000;
const SCAN_LIMIT = 90000;
const MONTAGE_LIMIT = 60000;
const REPORT = ".vitest/json/story-check.json";
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");

const [route, ...flags] = process.argv.slice(2);
if (!route || !/^[\w-]+\/[\w-]+$/.test(route)) {
  console.error("usage: npm run story:check -- <topic>/<page> [--browser]");
  process.exit(2);
}
const [topic, name] = route.split("/");
// --list prints every line of every check, not at most 30: the list of what a page coder has to fix, step by step
const listing = flags.includes("--list");
const root = path.resolve(import.meta.dirname, "..");
const numbers = `src/story.${topic}.${name}.numbers.test.ts`;
const files = ["src/story.check.test.ts", ...(existsSync(path.join(root, numbers)) ? [numbers] : [])];

type Result = { title: string; status: string; failureMessages?: string[] };
type Report = { testResults?: { assertionResults?: Result[] }[] };

const run = spawnSync(path.join(root, "node_modules/.bin/vitest"), ["run", ...files, "--reporter=json", `--outputFile.json=${REPORT}`], {
  cwd: root,
  env: { ...process.env, STORY_PAGE: route },
  encoding: "utf8",
  maxBuffer: 1 << 26,
});
const report = ((): Report => {
  try {
    return JSON.parse(readFileSync(path.join(root, REPORT), "utf8"));
  } catch {
    return {};
  }
})();
const results = (report.testResults ?? []).flatMap((file) => file.assertionResults ?? []);

/** the lines of a failure up to the first line of its stack */
function linesOf(message: string): string[] {
  const out: string[] = [];
  for (const line of message.replace(ANSI, "").split("\n")) {
    if (/^\s+at |^\s*❯/.test(line)) break;
    if (line.trim()) out.push(line.replace(/^(Assertion)?Error: /, "").trim());
  }
  return out;
}

const red: string[] = [];
const green: string[] = [];
for (const result of results) {
  const label = result.title.replace(/^check /, "").split(":")[0];
  if (result.status === "passed") {
    green.push(label);
    continue;
  }
  const lines = (result.failureMessages ?? []).flatMap(linesOf);
  const most = listing ? Infinity : MOST_PER_TEST;
  lines.slice(0, most).forEach((line) => red.push(`RED ${label}: ${line}`));
  if (lines.length > most) red.push(`RED ${label}: and ${lines.length - most} more`);
}
if (!results.length) red.push(`RED vitest gave no result: ${(run.stderr ?? "").replace(ANSI, "").split("\n").find((l) => l.trim()) ?? "no output"}`);

const tail: string[] = [];
if (flags.includes("--browser")) tail.push(...browser());

const room = MOST_LINES - 3 - tail.length;
const shown = red.length > room && !listing ? [...red.slice(0, room - 1), `RED ... and ${red.length - room + 1} more`] : red;
const bad = red.length + tail.filter((l) => l.startsWith("RED")).length;
console.log([`story:check ${route}`, `ok: ${green.join(", ") || "nothing"}`, ...shown, ...tail, bad ? `RED ${bad} lines` : "GREEN"].join("\n"));
process.exit(bad ? 1 : 0);

/** the sheets and the accessibility scans; every failure is a RED line, and a browser that is not there is one line */
function browser(): string[] {
  const out: string[] = [];
  const probe = spawnSync("curl", ["-s", "-m", "3", DEVTOOLS], { encoding: "utf8", timeout: 10000 });
  if (probe.status !== 0 || !probe.stdout) return ["RED browser: no chrome on port 9390"];
  const site = spawnSync("curl", ["-s", "-m", "5", "-o", "/dev/null", "-w", "%{http_code}", SITE], { encoding: "utf8", timeout: 10000 });
  if (site.stdout !== "200") return [`RED browser: dev server on 1263 answered ${site.stdout || "nothing"}`];
  const here = path.join(root, "shots/story", `${topic}-${name}`);
  for (const width of WIDTHS) {
    const began = Date.now();
    console.error(`story:check: photographing w${width}`);
    // the child prints its own progress on stderr, which is passed through
    const shots = spawnSync("node", [path.join(root, "scripts/browser/story-shots.mjs"), route, String(width)], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: SHOTS_LIMIT, env: { ...process.env, MODE: "light" } });
    const dir = path.join(here, `w${width}`);
    console.error(`story:check: w${width} done in ${Math.round((Date.now() - began) / 1000)} s`);
    if (shots.error || shots.status !== 0) {
      out.push(`RED sheet w${width}: ${shots.error ? `gave up after ${SHOTS_LIMIT / 1000} s, the step is named above` : (shots.stdout ?? "").trim().split("\n").pop() || "the shots failed, the reason is named above"}`);
      continue;
    }
    // the pictures of this run only: the folder may hold one of a step that has since been renamed
    const pngs = (shots.stdout ?? "").split("\n").filter((l) => l.startsWith("shot ")).map((l) => l.slice(5).trim()).filter((f) => existsSync(path.join(dir, f)));
    const sheet = path.join(here, `sheet-w${width}.jpg`);
    const made = spawnSync("montage", [...pngs.map((f) => path.join(dir, f)), "-tile", `${COLUMNS[width]}x`, "-geometry", "+6+6", "-background", "white", "-quality", SHEET_QUALITY, sheet], { encoding: "utf8", timeout: MONTAGE_LIMIT });
    if (made.error || made.status !== 0) {
      out.push(`RED sheet w${width}: montage failed`);
      continue;
    }
    // the pictures have fixed names, number and step id, so each run overwrites the last; nothing is removed
    out.push(`sheet w${width}: ${path.relative(root, sheet)}`);
  }
  for (const mode of ["light", "dark"]) {
    console.error(`story:check: accessibility scan, ${mode}`);
    const scan = spawnSync("node", [path.join(root, "scripts/browser/a11y.mjs"), `${SITE}/topics/${topic}/play/${name}`], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: SCAN_LIMIT, env: { ...process.env, MODE: mode } });
    const count = /violations: (\d+)/.exec(scan.stdout ?? "")?.[1];
    if (scan.error) out.push(`RED a11y ${mode}: gave up after ${SCAN_LIMIT / 1000} s`);
    else out.push(count === "0" ? `a11y ${mode}: none` : `RED a11y ${mode}: ${count ?? "no result"} violations`);
  }
  return out;
}
