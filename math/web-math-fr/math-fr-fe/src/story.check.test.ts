import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "vitest";
import { readingOrder } from "@/lib/lang";
import type { Items, Scene } from "@/scenes/stage/types";
import { JOBS } from "@/storylines/list";
import { ruleProblems } from "@/test/pageRules";
import type { Kind } from "@/test/pageRules";
import { tableOf, textProblems } from "@/test/pageTable";
import { distinctProblems, frameProblems, layoutProblems, replayProblems, runsOf, smoothProblems } from "@/test/stageCheck";
import { declaredProblems, edgeProblems, fillProblems, inkOverlapProblems, shiftProblems } from "@/test/stageField";

/**
 * the check of one page of a story, named by STORY_PAGE as topic/page (npm run story:check). a page has
 * its scene in scenes/<topic>/<page>.ts as `scene`, its steps in storylines/<topic>/<page>.ts as STEPS and its
 * table in docs/story-pack-4/20-pages.md. without STORY_PAGE nothing here runs
 */
const PAGE = process.env.STORY_PAGE ?? "";
const [TOPIC, NAME] = PAGE.split("/");

const sceneFiles = import.meta.glob<{ scene?: Scene<Items> }>("./scenes/*/*.ts");
const storyFiles = import.meta.glob<{ STEPS?: { id: string; say: string }[] }>("./storylines/*/*.ts");
const dictionaries = import.meta.glob<{ default: Record<string, string> }>("./locales/*/text/*.json", { eager: true });
const LANGUAGES = ["ru", "ko", "fr"];
const words = Object.fromEntries(LANGUAGES.map((code) => [code, Object.assign({}, ...readingOrder(Object.entries(dictionaries).filter(([p]) => p.split("/")[2] === code)).map(([, m]) => m.default)) as Record<string, string>]));

const green = (problems: string[]) => {
  if (problems.length) throw new Error(problems.join("\n"));
};

async function loaded() {
  const scene = (await sceneFiles[`./scenes/${PAGE}.ts`]?.())?.scene;
  const steps = (await storyFiles[`./storylines/${PAGE}.ts`]?.())?.STEPS;
  if (!scene) throw new Error(`no scene: scenes/${PAGE}.ts must export scene`);
  if (!steps) throw new Error(`no steps: storylines/${PAGE}.ts must export STEPS`);
  return { scene, steps };
}

describe.skipIf(!PAGE)(`check ${PAGE}`, () => {
  it("check texts: the question, the lines and every step are the table's, word for word", async () => {
    const table = tableOf(NAME);
    if (!table) throw new Error(`no section of ${NAME} in 20-pages.md`);
    const { scene, steps } = await loaded();
    green(textProblems(table, { job: JOBS[PAGE], steps, scene: scene.steps.map((s) => ({ id: s.id, acts: s.acts?.length ?? 0 })), ru: words.ru }));
  });

  it("check keys: every text has a Russian, Korean and French form", async () => {
    const table = tableOf(NAME);
    const { steps } = await loaded();
    const english = [...steps.map((s) => s.say), JOBS[PAGE], ...(table ? [table.leads.en, table.where.en] : [])];
    green(LANGUAGES.flatMap((code) => english.filter((en) => !words[code][en]?.trim()).map((en) => `${code}: no text for "${en.slice(0, 40)}"`)));
  });

  it("check distinct: neighbouring steps differ", async () => {
    green(distinctProblems((await loaded()).scene));
  });

  it("check layout: nothing covers anything or leaves the stage, settled or on the way, and every item declares what it draws", async () => {
    const { scene } = await loaded();
    green([...layoutProblems(scene), ...declaredProblems(scene), ...inkOverlapProblems(scene)]);
  });

  it("check edge: nothing is cut off by the edge of the field, settled or on the way", async () => {
    const { scene } = await loaded();
    green(edgeProblems(scene, runsOf(scene)));
  });

  it("check fill: the items fill 70 % of the field's width and height in every settled step", async () => {
    green(fillProblems((await loaded()).scene));
  });

  it("check shift: an item that moves aside leaves its place to another item", async () => {
    green(shiftProblems((await loaded()).scene));
  });

  it("check smooth: no value jumps and nothing appears in one frame", async () => {
    green(smoothProblems((await loaded()).scene));
  });

  it("check replay: a step entered again plays its cues again", async () => {
    green(replayProblems((await loaded()).scene));
  });

  it("check time: a frame costs 4 ms or less on average", async () => {
    const { scene } = await loaded();
    green(frameProblems(scene, runsOf(scene)));
  });

  it("check code: the rules of the files of the page", () => {
    const files: [string, Kind][] = [
      [`src/scenes/${PAGE}.ts`, "scene"],
      [`src/storylines/${PAGE}.ts`, "story"],
      [`src/routes/topics/${TOPIC}/play/${NAME}.tsx`, "route"],
    ];
    green(files.flatMap(([file, kind]) => ruleProblems(file, readFileSync(path.resolve(process.cwd(), file), "utf8"), kind)));
  });

  it("check numbers: the page has a test that recomputes every number of its texts", () => {
    const file = `src/story.${TOPIC}.${NAME}.numbers.test.ts`;
    if (!existsSync(path.resolve(process.cwd(), file))) throw new Error(`no ${file}`);
  });
});
