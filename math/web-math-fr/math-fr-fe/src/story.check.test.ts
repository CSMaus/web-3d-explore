import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "vitest";
import type { ApprovedTexts, Tasks } from "@/explain/types";
import i18n from "@/i18n";
import { language, readingOrder } from "@/lib/lang";
import type { Items, Scene } from "@/scenes/stage/types";
import { JOBS } from "@/storylines/list";
import { kindOf } from "../scripts/story-lines.ts";
import { APPROVED_LANGUAGES, approvedKeyProblems, approvedTextProblems, hasApproved } from "@/test/approved";
import type { Approved } from "@/test/approved";
import { literalProblems, ruleProblems } from "@/test/pageRules";
import type { Kind } from "@/test/pageRules";
import { tableOf, textProblems } from "@/test/pageTable";
import { distinctProblems, frameProblems, keeps, layoutProblems, limited, named, picked, replayProblems, runsOf, smoothProblems } from "@/test/stageCheck";
import { declaredProblems, edgeProblems, fillProblems, inkOverlapProblems, shiftProblems } from "@/test/stageField";
import { centreProblems, fieldProblems, fitProblems, groupProblems, heroProblems, seenProblems, tiedProblems, typeProblems, voidProblems, widthProblems } from "@/test/stageLook";

/**
 * the check of one page of a story, named by STORY_PAGE as topic/page (npm run story:check). a page has
 * its scene in scenes/<topic>/<page>.ts as `scene`, its steps in storylines/<topic>/<page>.ts as STEPS and its
 * table in docs/story-pack-4/20-pages.md. without STORY_PAGE nothing here runs
 */
const PAGE = process.env.STORY_PAGE ?? "";
const [TOPIC, NAME] = PAGE.split("/");

const sceneFiles = import.meta.glob<{ scene?: Scene<Items>; LABELS?: string[] }>("./scenes/*/*.ts");
const storyFiles = import.meta.glob<{ STEPS?: { id: string; say: string }[]; LANGUAGES?: string[] }>("./storylines/*/*.ts");
const dictionaries = import.meta.glob<{ default: Record<string, string> }>("./locales/*/text/*.json", { eager: true });
const LANGUAGES = ["ru", "ko", "fr"];
const words = Object.fromEntries(LANGUAGES.map((code) => [code, Object.assign({}, ...readingOrder(Object.entries(dictionaries).filter(([p]) => p.split("/")[2] === code)).map(([, m]) => m.default)) as Record<string, string>]));

// the approved files of the page, when it has them: the check then reads these and not the table of the pack
const approvedFiles = import.meta.glob<{ default: Partial<ApprovedTexts> }>("./explain/*/*.json", { eager: true });
const taskFiles = import.meta.glob<{ tasks?: Tasks }>("./explain/*/*.tasks.ts", { eager: true });
const approved: Approved = Object.fromEntries(APPROVED_LANGUAGES.map((code) => [code, approvedFiles[`./explain/${PAGE}.${code}.json`]?.default]));
// the labels a page holds its approved files to: the ones its scene asked its book for (`LABELS`), else the ones of its tasks file
const taskLabelIds = (taskFiles[`./explain/${PAGE}.tasks.ts`]?.tasks?.labels ?? []).map((l) => l.id);

const LOOKS = { field: fieldProblems, type: typeProblems, fit: fitProblems, centre: centreProblems, hero: heroProblems, void: voidProblems, group: groupProblems, tied: tiedProblems, seen: seenProblems, width: widthProblems };
const LOOK_TITLES: Record<keyof typeof LOOKS, string> = {
  field: "the wide stage is the 100 by 75 of the wide field",
  type: "every text is at least the size of its kind",
  fit: "the picture is fitted to the field with a margin of 4 to 8 %",
  centre: "the picture stands at the centre of the field",
  hero: "the hero of the step fills a third of the field",
  void: "no empty rectangle of a quarter of the field inside the picture",
  group: "the parts of a group stand close",
  tied: "the step names its layout and every formula of a source step is tied",
  seen: "every item declares the frames of its text and lines",
  width: "every text lies in a box its item declares",
};

const idsOf = (steps: { id: string }[]) => steps.map((s) => s.id);

// with named steps, only the problems of those steps are told
const green = (problems: string[]) => {
  const shown = problems.filter((line) => keeps(line, found ? idsOf(found.steps) : []));
  if (shown.length) throw new Error(shown.join("\n"));
};

/** the files of the page that may hold a text a reader sees: its scene files (the page's name, or the name followed by a capital), its storyline and its route, as [path, text] */
function literalFiles(): [string, string][] {
  const dir = `src/scenes/${TOPIC}`;
  const own = new RegExp(`^${NAME}([A-Z].*)?\\.ts$`);
  const scenes = readdirSync(path.resolve(process.cwd(), dir)).filter((f) => own.test(f)).map((f) => `${dir}/${f}`);
  const files = [...scenes, `src/storylines/${PAGE}.ts`, `src/routes/topics/${TOPIC}/play/${NAME}.tsx`];
  return files.filter((f) => existsSync(path.resolve(process.cwd(), f))).map((f) => [f, readFileSync(path.resolve(process.cwd(), f), "utf8")]);
}

async function loaded() {
  const made = await sceneFiles[`./scenes/${PAGE}.ts`]?.();
  const steps = (await storyFiles[`./storylines/${PAGE}.ts`]?.())?.STEPS;
  if (!made?.scene) throw new Error(`no scene: scenes/${PAGE}.ts must export scene`);
  if (!steps) throw new Error(`no steps: storylines/${PAGE}.ts must export STEPS`);
  return { scene: made.scene, steps, labels: made.LABELS ?? taskLabelIds };
}

// the scene is read once, before the tests are listed, so that the checks that play frames can be one test for each step: a
// scene of 28 steps is 28 tests of the same limit, not one test of 28 steps' work. the runs of a step are shared by its checks
/**
 * a page is read in the language of the test (English) unless its story names the languages its approved files are written for (`LANGUAGES`, until the
 * translations of a page that was rebuilt are made): it is then read in the first of them, since the scene takes the words of its labels when it is loaded
 */
const storyLanguages = (await storyFiles[`./storylines/${PAGE}.ts`]?.())?.LANGUAGES;
const checked = (): string[] => storyLanguages ?? APPROVED_LANGUAGES;
async function settleLanguage(): Promise<void> {
  const current = checked();
  if (current.length && !current.includes(language())) await i18n.changeLanguage(current[0]);
}
if (PAGE) await settleLanguage();
const found = PAGE ? await loaded().then((l) => l.scene, () => null) : null;
const runsCache = new Map<number, ReturnType<typeof runsOf>>();
// a run limited to named steps looks at their settled pictures only: no transition is played
const runsFor = (scene: Scene<Items>, step: number) => {
  if (limited) return [];
  if (!runsCache.has(step)) runsCache.set(step, runsOf(scene, step));
  return runsCache.get(step) as ReturnType<typeof runsOf>;
};
// `moving` is a check of the frames of a transition: a run limited to named steps leaves it out
const eachStep = (title: string, check: (scene: Scene<Items>, step: number) => string[], moving = false) => {
  if (!found) {
    it(title, async () => void (await loaded()));
    return;
  }
  if (moving && limited) return;
  found.steps.forEach((s, i) => {
    if (picked(s.id)) it(`${title}, step ${s.id}`, () => green(check(found, i)));
  });
};

describe.skipIf(!PAGE)(`check ${PAGE}`, () => {
  it("check texts: the question, the lines and every step are the table's, word for word", async () => {
    const { scene, steps } = await loaded();
    if (hasApproved(approved)) {
      green([...approvedTextProblems(approved, steps.map((s) => s.id), scene.steps.map((s) => s.id), checked()), ...literalFiles().flatMap(([file, text]) => literalProblems(file, text))]);
      return;
    }
    const table = tableOf(NAME);
    if (!table) throw new Error(`no section of ${NAME} in 20-pages.md`);
    green(textProblems(table, { job: JOBS[PAGE], steps, scene: scene.steps.map((s) => ({ id: s.id, acts: s.acts?.length ?? 0 })), ru: words.ru }));
  });

  it("check keys: every text has a Russian, Korean and French form", async () => {
    const { steps, labels } = await loaded();
    if (hasApproved(approved)) {
      green(approvedKeyProblems(approved, steps.map((s) => s.id), labels, checked()));
      return;
    }
    const table = tableOf(NAME);
    const english = [...steps.map((s) => s.say), JOBS[PAGE], ...(table ? [table.leads.en, table.where.en] : [])];
    green(LANGUAGES.flatMap((code) => english.filter((en) => !words[code][en]?.trim()).map((en) => `${code}: no text for "${en.slice(0, 40)}"`)));
  });

  it("check distinct: neighbouring steps differ", async () => {
    green(distinctProblems((await loaded()).scene));
  });

  eachStep("check layout: nothing covers anything or leaves the stage, settled or on the way", (scene, i) => layoutProblems(scene, runsFor(scene, i), i));

  it("check layout: every item declares what it draws", async () => {
    const { scene } = await loaded();
    green([...declaredProblems(scene), ...inkOverlapProblems(scene)]);
  });

  eachStep("check edge: nothing is cut off by the edge of the field, settled or on the way", (scene, i) => edgeProblems(scene, runsFor(scene, i), i));

  // `warn` in place of `check` for a camera scene: the script prints these as WARN lines that do not gate
  it(`${kindOf("fill", Boolean(found?.camera))} fill: the items fill 70 % of the field's width and height in every settled step`, async () => {
    green(fillProblems((await loaded()).scene));
  });

  it(`${kindOf("shift", Boolean(found?.camera))} shift: an item that moves aside leaves its place to another item`, async () => {
    green(shiftProblems((await loaded()).scene));
  });

  eachStep("check smooth: no value jumps and nothing appears in one frame", (scene, i) => smoothProblems(scene, runsFor(scene, i)), true);

  eachStep("check replay: a step entered again plays its cues again", (scene, i) => replayProblems(scene, i), true);

  eachStep("check time: a frame costs 4 ms or less on average", (scene, i) => frameProblems(scene, runsFor(scene, i)), true);

  it.runIf(limited)("check steps: every named step is a step of the page", async () => {
    const ids = idsOf((await loaded()).scene.steps);
    green(named().filter((id) => !ids.includes(id)).map((id) => `the page has no step ${id}`));
  });

  // the checks of the visual language belong to a scene made with `camera: true`; an older page keeps the checks above
  for (const label of Object.keys(LOOKS) as (keyof typeof LOOKS)[]) {
    it.runIf(found?.camera === true)(`${kindOf(label, true)} ${label}: ${LOOK_TITLES[label]}`, async () => {
      const check = LOOKS[label];
      green(check((await loaded()).scene));
    });
  }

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
