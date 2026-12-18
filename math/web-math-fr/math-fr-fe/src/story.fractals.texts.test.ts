import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * the Russian texts of the ten pages of the fractals topic are the texts of the chapter files of story pack 8, word for word: the lines of the
 * page, each step in the order of its chapter, its text as the lines joined by a space, and every label of the table of labels
 */
const CHAPTERS: Record<string, string> = {
  similar: "31-similar.md",
  dimension: "32-dimension.md",
  ifs: "33-ifs.md",
  lsystem: "34-lsystem.md",
  dla: "35-dla.md",
  lichtenberg: "36-breakdown.md",
  orbit: "37-orbit.md",
  julia: "38-julia.md",
  mandelbrot: "39-mandelbrot.md",
  mandelbulb: "40-mandelbulb.md",
};

type Chapter = { page: Record<string, string>; steps: [string, string][]; labels: Record<string, string> };

/** what a chapter file says: the table of the page, the text of every step in order, and the table of labels */
function chapterOf(file: string): Chapter {
  const lines = readFileSync(path.resolve(process.cwd(), "../docs/story-pack-8", file), "utf8").split("\n");
  const out: Chapter = { page: {}, steps: [], labels: {} };
  let part = "";
  let step = "";
  for (const line of lines) {
    if (line.startsWith("## ")) part = line.slice(3, 4);
    const row = /^\| `([\w.]+)` \| (.*) \|$/.exec(line);
    if (row && part === "2") out.page[row[1]] = row[2];
    if (row && part === "5") out.labels[row[1]] = row[2];
    const head = /^### \d+\. `(\w+)`$/.exec(line);
    if (head) step = head[1];
    const said = /^- \*\*Текст\.\*\* «(.*)»$/.exec(line);
    if (said && step) out.steps.push([step, said[1]]);
  }
  return out;
}

describe.each(Object.entries(CHAPTERS))("The texts of the page fractals/%s", (name, file) => {
  const chapter = chapterOf(file);
  const approved = JSON.parse(readFileSync(path.resolve(process.cwd(), `src/explain/fractals/${name}.ru.json`), "utf8")) as {
    page: Record<string, string>;
    steps: Record<string, { lines: string[] }>;
    labels: Record<string, string>;
  };

  it("the lines of the page are those of the chapter", () => {
    expect(Object.keys(chapter.page).sort()).toEqual(["leads", "question", "title", "where"]);
    expect(approved.page).toEqual(chapter.page);
  });

  it("every step is there, in the order of the chapter, with the text of the chapter", () => {
    expect(chapter.steps.length).toBeGreaterThan(0);
    expect(Object.keys(approved.steps)).toEqual(chapter.steps.map(([id]) => id));
    for (const [id, text] of chapter.steps) expect(approved.steps[id].lines.join(" "), id).toBe(text);
  });

  it("every label of the table is there, with its text, and no other", () => {
    expect(Object.keys(chapter.labels).length).toBeGreaterThan(0);
    expect(approved.labels).toEqual(chapter.labels);
  });
});
