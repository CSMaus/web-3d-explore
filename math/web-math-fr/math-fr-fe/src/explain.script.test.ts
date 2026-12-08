import { describe, expect, it } from "vitest";
import type { Claim, GlossaryEntry, LabelTask, StepTask, Tasks } from "@/explain/types";
import { namesForm, sameForm, tiedViolations, withForms } from "../scripts/explain/glossary.ts";
import { withShows } from "../scripts/explain/scene.ts";
import { tasks as speed } from "@/explain/chaos/speed.tasks";
import {
  checkClaim,
  checkLabel,
  checkPage,
  checkStep,
  countWords,
  fixDashes,
  numbersIn,
  onlyDashes,
  parseAnswer,
  styleViolations,
  type ClaimAnswer,
} from "../scripts/explain/check.ts";
import {
  firstStepOf,
  idList,
  jobOf,
  labelIdsIn,
  missingLabels,
  parseDefects,
  runJob,
  taskDataOf,
  withLabelTexts,
  type LogRecord,
} from "../scripts/explain/generate.ts";
import { criticRequest, parseVerdict } from "../scripts/explain/critic.ts";
import { rulesOf } from "../scripts/explain/rules.ts";
import { gapClaim, runLang, tableOf, taskText } from "../scripts/explain/run.ts";
import { REQUEST_VERSION, builtRows, claimRequest, knownLines, labelRequest, pageRequest, stepRequest } from "../scripts/explain/request.ts";
import { countsOf, dataChanged, emptyApproved, glossaryText, hashOf, totalsOf, versionOf, withApproved } from "../scripts/explain/store.ts";

// made-up fixtures about baking; none of them is page text
const claim: Claim = {
  id: "loaves",
  step: "oven",
  claim: "3 loaves need 6 cups of flour",
  chain: ["2 × 3 = 6"],
  needs: ["cup", "loaf"],
  known: ["bread"],
  anchor: "a kitchen shelf",
};

const good: ClaimAnswer = {
  button: "Flour for loaves",
  lines: [
    { kind: "say", text: "A cup holds flour.", covers: "cup" },
    { kind: "say", text: "A loaf is one baked piece.", covers: "loaf" },
    { kind: "say", text: "One loaf takes 2 cups.", covers: null },
    { kind: "calc", text: "2 × 3 = 6", covers: null },
    { kind: "say", text: "3 loaves need 6 cups of flour.", covers: null },
  ],
};

const stepTask: StepTask = {
  id: "oven",
  point: "A tray holds 4 rolls.",
  shows: ["tray, 4 rolls"],
  chain: ["4 × 2 = 8"],
  terms: ["tray"],
  known: [],
  avoid: ["dough"],
  built: [],
};

const labelTask: LabelTask = { id: "timer", control: "sets minutes of baking", unit: "minutes", bounds: "1 to 60" };

describe("numbersIn", () => {
  it("reads thousands groups and decimal commas as plain values", () => {
    expect(numbersIn("72 000 and 17,5 and 3.25")).toEqual(["72000", "17.5", "3.25"]);
    expect(numbersIn("12 34")).toEqual(["12", "34"]);
  });
});

describe("style", () => {
  it("rejects forbidden words, address, dashes and brackets", () => {
    expect(styleViolations("It is simply done.", "en", "t")).toHaveLength(1);
    expect(styleViolations("You can see it.", "en", "t")).toHaveLength(1);
    expect(styleViolations("A — B.", "en", "t")).toHaveLength(1);
    expect(styleViolations("A (B) C.", "en", "t")).toHaveLength(1);
    expect(styleViolations("Это просто.", "ru", "t")).toHaveLength(1);
    expect(styleViolations("Простой путь.", "ru", "t")).toHaveLength(0);
    expect(styleViolations("A short-hyphen word.", "en", "t")).toHaveLength(0);
  });
});

describe("parseAnswer", () => {
  it("rejects what is not JSON of the given shape", () => {
    expect(parseAnswer("claim", "not json").ok).toBe(false);
    expect(parseAnswer("claim", '{"lines": []}').ok).toBe(false);
    expect(parseAnswer("claim", '{"lines": [{"kind": "x", "text": "a"}]}').ok).toBe(false);
    expect(parseAnswer("step", '{"lines": [1]}').ok).toBe(false);
    expect(parseAnswer("label", '{"text": ""}').ok).toBe(false);
    expect(parseAnswer("label", '{"text": "Minutes"}').ok).toBe(true);
    expect(parseAnswer("claim", JSON.stringify(good)).ok).toBe(true);
    expect(parseAnswer("claim", JSON.stringify({ lines: good.lines })).ok).toBe(false);
    expect(parseAnswer("claim", JSON.stringify({ ...good, button: " " })).ok).toBe(false);
  });
});

describe("minus sign", () => {
  const MINUS = "−";
  const textOf = (s: string) => (parseAnswer("label", JSON.stringify({ text: s })) as { ok: true; answer: { text: string } }).answer.text;
  it("turns an ASCII hyphen before a digit into U+2212", () => {
    expect(textOf("-5 degrees")).toBe(`${MINUS}5 degrees`);
    expect(textOf("from 20 to -5")).toBe(`from 20 to ${MINUS}5`);
    expect(textOf("17.5 - 20 = -2.5")).toBe(`17.5 ${MINUS} 20 = ${MINUS}2.5`);
  });
  it("leaves a word hyphen and a range alone", () => {
    expect(textOf("well-known")).toBe("well-known");
    expect(textOf("2-3")).toBe("2-3");
  });
  it("is applied to say and calc lines alike and does not touch covers", () => {
    const p = parseAnswer("claim", JSON.stringify({ button: "b", lines: [{ kind: "calc", text: "15 - 20 = -5", covers: "a-1" }] }));
    expect(p.ok && p.answer).toEqual({ button: "b", lines: [{ kind: "calc", text: `15 ${MINUS} 20 = ${MINUS}5`, covers: "a-1" }] });
  });
});

describe("checkClaim", () => {
  it("passes a good answer", () => {
    expect(checkClaim(good, claim, "en")).toEqual([]);
  });
  it("limits the button to three words and applies the style rules to it", () => {
    expect(checkClaim({ ...good, button: "one two three four" }, claim, "en").join()).toContain("button has 4 words");
    expect(checkClaim({ ...good, button: "Simply flour" }, claim, "en").join()).toContain("button");
    expect(checkClaim({ ...good, button: "Flour for 9 loaves" }, claim, "en").join()).toContain("number 9");
  });
  it("checks the decimal sign of say lines only; calculation lines repeat the chain whatever its sign", () => {
    const dotted: Claim = { ...claim, claim: "2,5 cups", chain: ["5 ÷ 2 = 2.5"], needs: [], known: [] };
    const ru: ClaimAnswer = {
      button: "Полчашки",
      lines: [
        { kind: "say", text: "Делим 5 на 2.", covers: null },
        { kind: "calc", text: "5 ÷ 2 = 2.5", covers: null },
        { kind: "say", text: "Выходит 2,5 чашки.", covers: null },
      ],
    };
    expect(checkClaim(ru, dotted, "ru")).toEqual([]);
    const wrong = { ...ru, lines: [ru.lines[0], ru.lines[1], { kind: "say" as const, text: "Выходит 2.5 чашки.", covers: null }] };
    expect(checkClaim(wrong, dotted, "ru").join()).toContain("decimal");
  });
  it("sends a claim with no known entries and asks the model for the button", () => {
    const p = claimRequest({ ...claim, known: [] }, [], "en");
    expect(p).toContain('"button"');
    expect(p).toContain("- none");
    expect(p).not.toContain("Flour");
  });
  it("rejects a changed, missing or reordered calculation line", () => {
    const changed = { button: good.button, lines: good.lines.map((l) => (l.kind === "calc" ? { ...l, text: "2 x 3 = 6" } : l)) };
    expect(checkClaim(changed, claim, "en").join()).toContain("calculation lines");
    const missing = { button: good.button, lines: good.lines.filter((l) => l.kind !== "calc") };
    expect(checkClaim(missing, claim, "en").join()).toContain("calculation lines");
  });
  it("rejects a number that is not in the claim or the chain", () => {
    const bad = { button: good.button, lines: [{ kind: "say" as const, text: "One loaf takes 9 cups.", covers: null }, ...good.lines] };
    expect(checkClaim(bad, claim, "en").join()).toContain("number 9");
  });
  it("rejects a need covered zero or two times and a stray name", () => {
    const none = { button: good.button, lines: good.lines.map((l) => (l.covers === "loaf" ? { ...l, covers: null } : l)) };
    expect(checkClaim(none, claim, "en").join()).toContain('"loaf" is covered by 0');
    const twice = { button: good.button, lines: good.lines.map((l) => (l.covers === null && l.kind === "say" ? { ...l, covers: "cup" } : l)) };
    expect(checkClaim(twice, claim, "en").join()).toContain("covered by");
    const stray = { button: good.button, lines: good.lines.map((l, i) => (i === 2 ? { ...l, covers: "oven" } : l)) };
    expect(checkClaim(stray, claim, "en").join()).toContain("not in the needs list");
  });
  it("sets no cap on the words or the sentences of an explanation", () => {
    const long = { button: good.button, lines: [{ kind: "say" as const, text: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty.", covers: null }, ...good.lines] };
    expect(checkClaim(long, claim, "en")).toEqual([]);
    const many = { button: good.button, lines: [...Array.from({ length: 30 }, () => ({ kind: "say" as const, text: "A cup holds flour.", covers: null })), ...good.lines] };
    expect(checkClaim(many, claim, "en")).toEqual([]);
  });
  it("rejects a last say line without the numbers of the claim", () => {
    const bad = { button: good.button, lines: [...good.lines.slice(0, 4), { kind: "say" as const, text: "That is the amount.", covers: null }] };
    expect(checkClaim(bad, claim, "en").join()).toContain("missing: 3, 6");
  });
});

describe("checkStep and checkLabel", () => {
  it("limits numbers and avoided words and sets no cap on length", () => {
    expect(checkStep({ lines: ["A tray holds 4 rolls.", "The tray shows 8 rolls in all."] }, stepTask, "en")).toEqual([]);
    const six = { lines: Array.from({ length: 6 }, () => "A tray holds 4 rolls.") };
    expect(checkStep(six, stepTask, "en")).toEqual([]);
    expect(checkStep({ lines: ["The tray holds 5 rolls."] }, stepTask, "en").join()).toContain("number 5");
    expect(checkStep({ lines: ["The dough rests."] }, stepTask, "en").join()).toContain("dough");
    expect(checkStep({ lines: ["4 × 2 = 8"] }, stepTask, "en").join()).toContain("calculation line");
    const long = { lines: [Array.from({ length: 60 }, () => "w").join(" ") + "."] };
    expect(checkStep(long, stepTask, "en")).toEqual([]);
  });
  it("limits a label of no named form to six words, as a control", () => {
    expect(checkLabel({ text: "Minutes of baking" }, labelTask, "en")).toEqual([]);
    expect(checkLabel({ text: "one two three four five six seven" }, labelTask, "en").join()).toContain("7 words");
  });
});

describe("forms of a label", () => {
  const of = (form: LabelTask["form"], unit = "нет", control = "x"): LabelTask => ({ id: "f", form, control, unit, bounds: "нет" });
  const bad = (text: string, task: LabelTask, lang: "ru" | "en" = "en", units: string[] = []) => checkLabel({ text }, task, lang, [], units).join();

  it("holds a unit to one short sign", () => {
    expect(checkLabel({ text: "км/ч" }, of("unit", "километры в час"), "ru")).toEqual([]);
    expect(checkLabel({ text: "m/s²" }, of("unit", "m/s"), "en")).toEqual([]);
    expect(bad("metres per second", of("unit"))).toContain("1");
    expect(bad("kilometres", of("unit"))).toContain("short unit sign");
  });
  it("holds an axis and a head to the name of the quantity and the unit sign, with no letter and no carrier word", () => {
    const axis = of("axis", "секунды");
    expect(checkLabel({ text: "Time, s" }, axis, "en")).toEqual([]);
    expect(checkLabel({ text: "Время, с" }, axis, "ru")).toEqual([]);
    expect(bad("Time axis, s", axis)).toContain('"axis"');
    expect(bad("Ось времени, с", axis, "ru")).toContain('"ось"');
    expect(bad("Path s, m", of("head", "метры"))).toContain('letter "s"');
    expect(bad("one two three four five", axis)).toContain("5 words");
    expect(checkLabel({ text: "Amount of medicine" }, of("axis"), "en")).toEqual([]);
    expect(bad("Amount of medicine blood, m", of("axis"))).toContain("4 words");
    expect(bad("Amount of medicine m", of("axis"))).toContain('letter "m"');
  });
  it("holds a label to the unit sign already approved for its unit", () => {
    expect(checkLabel({ text: "Speed, m/s" }, of("axis", "m/s"), "en", [], ["m/s"])).toEqual([]);
    expect(bad("Speed, km/h", of("axis", "m/s"), "en", ["m/s"])).toContain('"m/s" is already approved');
  });
  it("caps a name at three words, a side at five, a control at six, and leaves a note and a line free", () => {
    expect(bad("one two three four", of("name"))).toContain("4 words");
    expect(bad("one two three four five six", of("side"))).toContain("6 words");
    expect(bad("one two three four five six seven", of("control"))).toContain("7 words");
    const long = Array.from({ length: 40 }, () => "w").join(" ");
    expect(checkLabel({ text: long }, of("note"), "en")).toEqual([]);
    expect(checkLabel({ text: long }, of("line"), "en")).toEqual([]);
  });
  it("keeps the places of a line exactly once each", () => {
    const line = of("line", "нет", "a sentence with {{t}}, {{v}} and {{s}}");
    expect(checkLabel({ text: "At {{t}} the speed is {{v}} and the path {{s}}." }, line, "en")).toEqual([]);
    expect(bad("At {{t}} the speed is {{v}}.", line)).toContain("{{s}} 0 times");
    expect(bad("At {{t}} {{t}} {{v}} {{s}}.", line)).toContain("{{t}} 2 times");
    expect(bad("At {{t}} {{v}} {{s}} {{x}}.", line)).toContain("{{x}} 1 times");
  });
  it("counts a number with its unit sign as one word and a one-letter preposition or article as none", () => {
    const name = of("name");
    expect(checkLabel({ text: "voiture à 30 m/s" }, { ...name, control: "voiture 30 m/s" }, "fr")).toEqual([]);
    expect(checkLabel({ text: "20 m/s car" }, { ...name, control: "20 m/s" }, "en")).toEqual([]);
    expect(checkLabel({ text: "Машина в 30 км/ч" }, { ...name, control: "30 км/ч" }, "ru")).toEqual([]);
    expect(countWords(["a", "b", "c", "d"])).toBe(0);
    expect(countWords(["voiture", "rapide", "très", "vite"])).toBe(4);
    expect(bad("one two three four", name)).toContain("4 words");
    expect(bad("une voiture très rapide", name, "en")).toContain("4 words");
  });
  it("allows the record of a function in a text and keeps every other bracket forbidden", () => {
    for (const ok of ["Путь s(t) и высота h(x).", "Путь s(2) равен 40.", "The record s(t) reads path at t.", "함수 h(x)는 높이다."])
      expect(styleViolations(ok, ok.startsWith("Путь") ? "ru" : ok.startsWith("함수") ? "ko" : "en", "t"), ok).toEqual([]);
    for (const bad2 of ["A (B) C.", "Path s (t) here.", "Path s(tt) here.", "Path s(t+1) here.", "Path word(s) here.", "Path s() here.", "Path（x） here."])
      expect(styleViolations(bad2, "en", "t").join(), bad2).toContain("brackets");
    expect(styleViolations("Это (x) и s(t).", "ru", "t").join()).toContain("brackets");
    expect(checkStep({ lines: ["The record s(t) holds 4 rolls."] }, stepTask, "en")).toEqual([]);
    expect(rulesOf("step").join()).toContain("h(x)");
    expect(rulesOf("label", "name").join()).toContain("s(2)");
    expect(criticRequest("step", "en", "task", ["a"])).toContain("is allowed and is never a defect");
    expect(criticRequest("label", "en", "task", ["a"], "name")).toContain("h(x)");
  });
  it("holds a page title to a name of three words", () => {
    expect(checkPage({ text: "The derivative" }, { id: "title", point: "p" }, "en")).toEqual([]);
    expect(checkPage({ text: "How speed is found" }, { id: "title", point: "p" }, "en").join()).toContain("4 words");
    expect(checkPage({ text: "one two three four five six" }, { id: "leads", point: "p" }, "en")).toEqual([]);
  });
  it("sends the form and its rules in the request and to the critic, which never asks a label to explain a term", () => {
    const p = labelRequest(of("axis", "метры"), "en");
    expect(p).toContain("The form of the label: axis");
    expect(p).toContain("no word such as");
    expect(p).not.toContain("A new word is first explained");
    expect(labelRequest(labelTask, "en")).toContain("The form of the label: control");
    const c = criticRequest("label", "en", "task", ["Time, s"], "axis");
    expect(c).toContain("The form of the text: axis");
    expect(c).toContain("never has to explain a term");
    expect(c).toContain("not disputed");
    expect(c).not.toContain("No word is used before it is explained");
    expect(criticRequest("page", "en", "task", ["The derivative"], "name")).toContain("judged by its form only");
    expect(criticRequest("page", "en", "task", ["a"])).toContain("No word is used before it is explained");
  });
  it("tells the critic the glossary word of a label and the approved texts it agrees with", () => {
    const tied: Tasks = { page: [], steps: [], labels: [{ ...labelTask, form: "name", glossary: ["bread"], agree: ["other"] }], claims: [] };
    const text = taskText(tied, "label", "timer", {}, { other: "Metres" }, [{ id: "bread", form: { en: "loaf" } }], "en");
    expect(text).toContain("bread: loaf");
    expect(text).toContain("other: Metres");
    expect(text).toContain("Form:\nname");
    expect(taskText(tied, "label", "timer", {}, {}, [], "en")).not.toContain("bread:");
  });
  it("judges a label and a title by their form in the loop", async () => {
    const seen: string[] = [];
    const tasks: Tasks = { page: [{ id: "title", point: "p" }], steps: [], labels: [{ ...labelTask, form: "name" }], claims: [] };
    const call = async (p: string) => {
      seen.push(p);
      return p.startsWith("Read the text below") ? JSON.stringify({ verdict: "PASS", defects: [], gaps: [] }) : JSON.stringify({ text: p.includes("title") ? "Baking" : "Timer" });
    };
    await runLang({ tasks, lang: "en", kinds: ["page", "label"], ids: null, registry: [], approved: emptyApproved(), deps: { call, log: () => undefined, model: "m" }, save: () => undefined });
    const critics = seen.filter((p) => p.startsWith("Read the text below"));
    expect(critics).toHaveLength(2);
    expect(critics.every((p) => p.includes("The form of the text: name"))).toBe(true);
  });
});

describe("the label tasks of chaos/speed", () => {
  const ids = speed.labels.map((l) => l.id);
  it("gives every label a form and every agreement an earlier label", () => {
    expect(speed.labels).toHaveLength(60);
    for (const l of speed.labels) {
      expect(l.form, l.id).toBeDefined();
      for (const a of l.agree ?? []) expect(ids.indexOf(a), `${l.id} agrees with ${a}`).toBeGreaterThanOrEqual(0);
      for (const a of l.agree ?? []) expect(ids.indexOf(a), `${a} before ${l.id}`).toBeLessThan(ids.indexOf(l.id));
    }
  });
  it("carries the unit sign of a unit into every label of that unit", () => {
    const units = speed.labels.filter((l) => l.form === "unit");
    expect(units.map((u) => u.id)).toEqual(["unit.m", "unit.s", "unit.ms", "unit.kmh"]);
    for (const l of speed.labels.filter((x) => x.form === "axis" || x.form === "head")) {
      const named = units.find((u) => u.unit === l.unit);
      if (named) expect(l.agree, l.id).toContain(named.id);
    }
  });
  it("makes a brake or speed-up variant agree with the variant of the experiment", () => {
    expect(speed.labels.find((l) => l.id === "ctlbrake")?.agree).toContain("exp.brake");
    expect(speed.labels.find((l) => l.id === "ctlspeedup")?.agree).toContain("exp.speedup");
  });
});

describe("requests", () => {
  it("holds the data, the rules, the registry gist and the extra lines", () => {
    const p = claimRequest(claim, [{ id: "bread", gist: { en: "baked from flour" } }], "en", {
      defects: ["line 2 is unclear"],
      violations: ["number 9 is not in the task"],
    });
    expect(p).toContain("2 × 3 = 6");
    expect(p).toContain("bread: baked from flour");
    expect(p).toContain("line 2 is unclear");
    expect(p.indexOf("number 9 is not")).toBeGreaterThan(p.indexOf("Answer with JSON only"));
    expect(p).toContain("Language of the explanation: English");
    expect(stepRequest(stepTask, [], "fr")).toContain("French");
    expect(knownLines(["x"], [], "en")).toEqual(["x"]);
  });
});

describe("label requests", () => {
  const withStep: StepTask = { ...stepTask, id: "dials", point: "Two dials.", shows: ["a dial (подпись timer)"], terms: ["tray"], avoid: ["dough"] };
  const later: StepTask = { ...stepTask, id: "later", shows: ["a list (подписи other, timer)"] };
  const tasks: Tasks = { page: [], steps: [later, withStep], labels: [labelTask], claims: [] };

  it("finds the first step that names the label", () => {
    expect(firstStepOf(tasks, "timer")?.id).toBe("later");
    expect(firstStepOf(tasks, "tim")).toBeUndefined();
    expect(firstStepOf(tasks, "none")).toBeUndefined();
  });
  it("carries the step, its terms and avoid, the approved labels and the language notes", () => {
    const p = labelRequest(labelTask, "en", {}, { step: later, approved: { other: "Metres" } });
    expect(p).toContain("later");
    expect(p).toContain("- tray");
    expect(p).toContain("- dough");
    expect(p).toContain("other: Metres");
    expect(p).toContain("same word in every label");
    expect(p).toContain("British spelling");
    expect(labelRequest(labelTask, "ru")).toContain("«путь»");
    expect(labelRequest(labelTask, "fr")).not.toContain("British");
    expect(stepRequest(stepTask, [], "en")).toContain("British spelling");
    expect(claimRequest(claim, [], "en")).toContain("British spelling");
  });
  it("carries the Korean and French language notes in every kind of request", () => {
    for (const [lang, mark] of [["ko", "이동 거리"], ["fr", "Decimal comma"]] as const) {
      expect(labelRequest(labelTask, lang)).toContain(mark);
      expect(stepRequest(stepTask, [], lang)).toContain(mark);
      expect(claimRequest(claim, [], lang)).toContain(mark);
      expect(pageRequest({ id: "title", point: "facts" }, lang)).toContain(mark);
    }
  });
  it("gives a request only the approved labels that its task agrees with, never its own", () => {
    const agreeing: Tasks = { ...tasks, labels: [{ ...labelTask, agree: ["other", "timer"] }] };
    const p = jobOf(agreeing, "label", "timer", "en", [], { timer: "Own text", other: "Metres", third: "Stray" }).prompt({});
    expect(p).toContain("other: Metres");
    expect(p).not.toContain("Own text");
    expect(p).not.toContain("Stray");
    expect(jobOf(tasks, "label", "timer", "en", [], { other: "Metres" }).prompt({})).not.toContain("Metres");
  });
});

describe("page requests", () => {
  it("gives each line its own task text and none to where", () => {
    const title = pageRequest({ id: "title", point: "facts" }, "en");
    expect(title).toContain("not a sentence");
    expect(title).toContain("no word of another language");
    expect(pageRequest({ id: "question", point: "facts" }, "en")).toContain("defines nothing and explains nothing");
    expect(pageRequest({ id: "leads", point: "facts" }, "en")).toContain("names where the page leads");
    expect(pageRequest({ id: "where", point: "facts" }, "en")).not.toContain("The task of this line");
  });
});

describe("labels on the picture of a step", () => {
  const step: StepTask = { ...stepTask, shows: ["a scale (подписи ms, kmh)", "a dial (подпись speedo); a bar (подпись gone)"] };
  it("names the label ids of the shows", () => {
    expect(labelIdsIn(step.shows)).toEqual(["ms", "kmh", "speedo", "gone"]);
  });
  it("puts the approved text in place of the id and lists the labels that are not approved", () => {
    const approved = { ms: "Metres per second", kmh: "Kilometres per hour", speedo: "Speed now" };
    expect(missingLabels(step, approved)).toEqual(["gone"]);
    const shown = withLabelTexts(step, approved);
    expect(shown.shows[0]).toBe("a scale (подписи «Metres per second», «Kilometres per hour»)");
    expect(shown.shows[1]).toBe("a dial (подпись «Speed now»); a bar (подпись gone)");
  });
});

describe("versions of a task", () => {
  const rec = (outcome: LogRecord["outcome"], taskHash?: string): LogRecord => ({
    time: "t", kind: "label", id: "timer", lang: "en", attempt: 1, model: "m", outcome, violations: [], raw: "", taskHash,
  });
  it("counts a change of the data after the last candidate as a new version and keeps the totals", () => {
    expect(versionOf([], "label", "timer", "en", "a")).toBe(1);
    expect(versionOf([rec("accepted", "a")], "label", "timer", "en", "a")).toBe(1);
    expect(versionOf([rec("accepted", "a")], "label", "timer", "en", "b")).toBe(2);
    expect(versionOf([rec("rejected", "a"), rec("accepted", "b")], "label", "timer", "en", "b")).toBe(2);
    expect(versionOf([rec("accepted")], "label", "timer", "en", "b")).toBe(1);
    expect(versionOf([rec("accepted"), rec("accepted", "b")], "label", "timer", "en", "b")).toBe(2);
    expect(totalsOf([rec("rejected", "a"), rec("accepted", "b")]).requests).toBe(2);
  });
});

describe("rules of the request for a step and a claim", () => {
  const first: StepTask = { ...stepTask, id: "first", terms: ["speed", "m/s"] };
  const second: StepTask = { ...stepTask, id: "squeeze", terms: ["as near as one likes"] };
  const third: StepTask = { ...stepTask, id: "third", terms: ["limit"] };
  const tasks: Tasks = { page: [], steps: [first, second, third], labels: [], claims: [{ ...claim, step: "squeeze" }] };

  it("states the rules of numbers, points and the picture", () => {
    const p = stepRequest(stepTask, [], "en");
    expect(p).toContain("only in the step whose introduced words (terms) bring that notation");
    expect(p).toContain("never called the first point or the second point");
    expect(p).toContain('never says "the picture", "the figure", "in the drawing"');
    expect(p).not.toMatch(/at most \d+ (sentences|words)/);
    expect(p).toContain("The length follows from the content");
    expect(p).not.toContain("may not have seen is read in words");
    const c = claimRequest(claim, [], "en");
    expect(c).toContain("only in the step whose introduced words (terms) bring that notation");
    expect(c).toContain("never called the first point or the second point");
  });
  it("carries the terms of the earlier steps and the approved squeeze lines", () => {
    const job = jobOf(tasks, "step", "third", "en", [], {}, { squeeze: { lines: ["Values come as near as one likes."] } });
    const p = job.prompt({});
    expect(p).toContain("already built by earlier steps");
    expect(p).toContain("first: speed; m/s");
    expect(p).toContain("squeeze: as near as one likes");
    expect(p).toContain('never as "closer and closer"');
    expect(p).toContain("Values come as near as one likes.");
    expect(p).not.toContain("third: limit");
    expect(jobOf(tasks, "step", "first", "en", []).prompt({})).not.toContain("already built by earlier steps");
    expect(jobOf(tasks, "step", "third", "en", []).prompt({})).not.toContain("The approved lines of the step squeeze");
    expect(jobOf(tasks, "claim", "loaves", "en", []).prompt({})).toContain("squeeze: as near as one likes");
  });
  it("rejects a decimal with the wrong separator and no longer an ASCII minus", () => {
    expect(styleViolations("Это 17.5 метра.", "ru", "t")).toHaveLength(1);
    expect(styleViolations("Это 17,5 mètre.", "fr", "t")).toHaveLength(0);
    expect(styleViolations("It is 17,5 metres.", "en", "t")).toHaveLength(1);
    expect(styleViolations("It is 17.5 metres.", "ko", "t")).toHaveLength(0);
    expect(styleViolations("It is 17,5 metres.", "ko", "t")).toHaveLength(1);
    expect(styleViolations("The change is -5 here.", "en", "t")).toHaveLength(0);
    expect(styleViolations("The change is −5 here.", "en", "t")).toHaveLength(0);
    expect(styleViolations("From 2-3 seconds.", "en", "t")).toHaveLength(0);
    expect(checkStep({ lines: ["A tray holds 4,5 rolls."] }, { ...stepTask, point: "4.5" }, "en").join()).toContain("decimal");
  });
  it("gives a step and a claim a new version when the request text changes and the data did not", () => {
    const hash = (kind: "step" | "claim", id: string) => jobOf(tasks, kind, id, "en", []).hash;
    expect(hash("step", "third")).toBe(hash("step", "third"));
    expect(taskDataOf(tasks, "step", "third")).toMatchObject({ requestVersion: REQUEST_VERSION });
    expect(taskDataOf(tasks, "claim", "loaves")).toMatchObject({ requestVersion: REQUEST_VERSION });
    const old = hashOf(tasks.steps[2]);
    expect(hash("step", "third")).not.toBe(old);
    expect(versionOf([{ time: "t", kind: "step", id: "third", lang: "en", attempt: 1, model: "m", outcome: "accepted", violations: [], raw: "", taskHash: old }], "step", "third", "en", hash("step", "third"))).toBe(2);
  });
});

describe("ids and defects files", () => {
  it("reads a list of ids and a map of defects", () => {
    expect(idList("a, b,,c")).toEqual(["a", "b", "c"]);
    expect(parseDefects('{"a": ["x", "y"], "b": []}')).toEqual({ a: ["x", "y"], b: [] });
    expect(() => parseDefects("[]")).toThrow();
    expect(() => parseDefects('{"a": "x"}')).toThrow();
  });
});

describe("runJob", () => {
  const tasks: Tasks = { page: [], steps: [stepTask], labels: [labelTask], claims: [claim] };
  const run = async (answers: string[], defects: string[] = []) => {
    const prompts: string[] = [];
    const log: LogRecord[] = [];
    let n = 0;
    const out = await runJob(
      jobOf(tasks, "claim", "loaves", "en", []),
      {
        call: async (p) => {
          prompts.push(p);
          return answers[Math.min(n++, answers.length - 1)];
        },
        log: (r) => log.push(r),
        model: "test-model",
      },
      defects,
    );
    return { out, prompts, log };
  };

  it("accepts a good answer at once", async () => {
    const { out, log } = await run([JSON.stringify(good)]);
    expect(out.ok).toBe(true);
    expect(out.attempts).toBe(1);
    expect(log.map((r) => r.outcome)).toEqual(["accepted"]);
  });
  it("retries with the violations appended and gives up after three attempts", async () => {
    const { out, prompts, log } = await run(["not json"]);
    expect(out.ok).toBe(false);
    expect(out.attempts).toBe(3);
    expect(out.rejected).toBe(3);
    expect(prompts).toHaveLength(3);
    expect(prompts[0]).not.toContain("rejected by the script");
    expect(prompts[1]).toContain("rejected by the script");
    expect(totalsOf(log)).toEqual({ requests: 3, rejected: 3, reviewerRejected: 0, errors: 0 });
    expect(countsOf(log, "claim", "loaves", "en")).toEqual({ attempts: 3, rejected: 3, reviewerRejected: 0 });
    expect(countsOf(log, "claim", "loaves", "ru")).toEqual({ attempts: 0, rejected: 0, reviewerRejected: 0 });
  });
  it("keeps reviewer rejections apart from requests and script rejections", () => {
    const rec = (outcome: LogRecord["outcome"]): LogRecord => ({
      time: "t", kind: "label", id: "timer", lang: "en", attempt: 1, model: "m", outcome, violations: [], raw: "",
    });
    const log = [rec("reviewer"), rec("rejected"), rec("accepted")];
    expect(totalsOf(log)).toEqual({ requests: 2, rejected: 1, reviewerRejected: 1, errors: 0 });
    expect(countsOf(log, "label", "timer", "en")).toEqual({ attempts: 2, rejected: 1, reviewerRejected: 1 });
  });
  it("succeeds on the second attempt and passes reviewer defects in every request", async () => {
    const { out, prompts } = await run(["not json", JSON.stringify(good)], ["line 1 is unclear"]);
    expect(out.ok).toBe(true);
    expect(out.attempts).toBe(2);
    expect(out.rejected).toBe(1);
    expect(prompts.every((p) => p.includes("line 1 is unclear"))).toBe(true);
  });
  it("logs an error and rethrows", async () => {
    const log: LogRecord[] = [];
    const job = jobOf(tasks, "label", "timer", "en", []);
    await expect(
      runJob(job, { call: async () => Promise.reject(new Error("down")), log: (r) => log.push(r), model: "m" }),
    ).rejects.toThrow("down");
    expect(log.map((r) => r.outcome)).toEqual(["error"]);
  });
});

describe("critic", () => {
  it("reads PASS, defects and gaps, and rejects a verdict that contradicts itself", () => {
    expect(parseVerdict("step", '{"verdict":"PASS","defects":[],"gaps":[]}')).toEqual({ ok: true, verdict: { pass: true, defects: [], gaps: [] } });
    const fail = parseVerdict("step", '{"verdict":"FAIL","defects":[{"line":2,"defect":"word used early"}],"gaps":[{"term":"tray","claim":"A tray holds 4 rolls."}]}');
    expect(fail).toEqual({ ok: true, verdict: { pass: false, defects: ["line 2: word used early"], gaps: [{ term: "tray", claim: "A tray holds 4 rolls." }] } });
    expect(parseVerdict("claim", '{"verdict":"PASS","gaps":[{"term":"a","claim":"b"}]}')).toMatchObject({ ok: true, verdict: { gaps: [] } });
    expect(parseVerdict("step", '{"verdict":"PASS","defects":[{"line":1,"defect":"x"}]}').ok).toBe(false);
    expect(parseVerdict("step", '{"verdict":"FAIL","defects":[]}').ok).toBe(false);
    expect(parseVerdict("step", "no").ok).toBe(false);
  });
  it("asks for gaps of a step text only", () => {
    expect(criticRequest("step", "en", "task", ["a"])).toContain("Gaps, for a step text only");
    expect(criticRequest("label", "en", "task", ["a"])).not.toContain("Gaps, for a step text only");
    expect(criticRequest("step", "en", "task", ["a", "b"])).toContain("2. b");
  });
});

describe("the whole loop", () => {
  const tasks: Tasks = { page: [], steps: [stepTask], labels: [labelTask], claims: [claim] };
  const pass = JSON.stringify({ verdict: "PASS", defects: [], gaps: [] });
  const stepText = JSON.stringify({ lines: ["A tray holds 4 rolls."] });
  const labelText = JSON.stringify({ text: "Minutes" });
  const base = (call: (p: string) => string, saved: unknown[], ids: string[] | null, kinds: ("label" | "step" | "claim")[]) => ({
    tasks,
    lang: "en" as const,
    kinds,
    ids,
    registry: [],
    approved: emptyApproved(),
    deps: { call: async (p: string) => call(p), log: () => undefined, model: "m" },
    save: (a: unknown) => saved.push(a),
  });
  const isCritic = (p: string) => p.startsWith("Read the text below");

  it("approves what the critic passes and writes it at once", async () => {
    const saved: unknown[] = [];
    const rows = await runLang(base((p) => (isCritic(p) ? pass : p.includes("Language of the label") ? labelText : stepText), saved, null, ["label", "step"]));
    expect(rows.map((r) => [r.kind, r.id, r.status, r.rounds])).toEqual([["label", "timer", "approved", 1], ["step", "oven", "approved", 1]]);
    expect(saved).toHaveLength(2);
  });
  it("runs only the named ids and fails on none", async () => {
    const saved: unknown[] = [];
    const rows = await runLang(base((p) => (isCritic(p) ? pass : labelText), saved, ["timer"], ["label", "step"]));
    expect(rows.map((r) => r.id)).toEqual(["timer"]);
  });
  it("sends the critic defects back, stops after three rounds and keeps the last variant", async () => {
    const saved: unknown[] = [];
    const prompts: string[] = [];
    const call = (p: string) => {
      prompts.push(p);
      return isCritic(p) ? JSON.stringify({ verdict: "FAIL", defects: [{ line: 1, defect: "unclear" }], gaps: [] }) : labelText;
    };
    const rows = await runLang(base(call, saved, ["timer"], ["label"]));
    expect(rows[0]).toMatchObject({ status: "last", rounds: 3, defects: ["line 1: unclear"] });
    expect(saved).toHaveLength(1);
    expect(prompts.filter((p) => !isCritic(p))[1]).toContain("line 1: unclear");
  });
  it("turns a gap of a step into an explanation claim and runs it in the same loop", async () => {
    const saved: unknown[] = [];
    const gapped = JSON.stringify({ verdict: "PASS", defects: [], gaps: [{ term: "tray", claim: "A tray holds 4 rolls." }] });
    const gapAnswer = JSON.stringify({ button: "The tray", lines: [{ kind: "say", text: "A tray holds 4 rolls.", covers: "tray" }] });
    let steps = 0;
    const call = (p: string) => {
      if (isCritic(p)) return p.includes("Gaps, for a step text only") ? gapped : pass;
      if (p.includes("The statement to explain")) return gapAnswer;
      steps++;
      return stepText;
    };
    const rows = await runLang(base(call, saved, ["oven"], ["step"]));
    expect(steps).toBe(1);
    expect(rows.map((r) => [r.kind, r.status])).toEqual([["step", "approved"], ["claim", "approved"]]);
    expect(saved).toHaveLength(2);
  });
  it("builds a claim from a gap with the chain lines that the gap names", () => {
    const c = gapClaim(stepTask, { term: "total", claim: "2 trays of 4 rolls make 8 rolls." });
    expect(c).toMatchObject({ step: "oven", needs: ["total"], chain: ["4 × 2 = 8"], anchor: stepTask.point });
    expect(gapClaim(stepTask, { term: "tray", claim: "A tray holds rolls." }).chain).toEqual([]);
  });
  it("prints the summary of a page and a language", () => {
    const rows = [
      { kind: "step" as const, id: "a", lang: "en" as const, status: "approved" as const, rounds: 1, requests: 2, defects: [] },
      { kind: "step" as const, id: "b", lang: "en" as const, status: "last" as const, rounds: 3, requests: 6, defects: ["line 1: unclear"] },
    ];
    expect(tableOf("t/p", "en", rows)).toEqual(["t/p en: texts 2, passed 1, rounds 4, requests 8, not passed 1", "  step b: last, rounds 3", "    - line 1: unclear"]);
  });
});

describe("the glossary of the topic (rule 7)", () => {
  const empty: GlossaryEntry[] = [{ id: "bread", form: {} }, { id: "oven", form: {} }];
  const fixed: GlossaryEntry[] = [{ id: "bread", form: { en: "loaf", ru: "хлеб" } }, { id: "oven", form: {} }];
  const tasks: Tasks = { page: [], steps: [], labels: [labelTask], claims: [] };
  const wrap = (text: string, terms: Record<string, string>) => JSON.stringify({ text, terms });

  it("reads the reported words and leaves an empty report out", () => {
    expect(parseAnswer("label", wrap("Loaf timer", { bread: "loaf" }))).toEqual({ ok: true, answer: { text: "Loaf timer", terms: { bread: "loaf" } } });
    expect(parseAnswer("label", wrap("Minutes", {}))).toEqual({ ok: true, answer: { text: "Minutes" } });
    expect(parseAnswer("label", '{"text": "Minutes", "terms": ["x"]}').ok).toBe(false);
    expect(parseAnswer("label", '{"text": "Minutes", "terms": {"x": 1}}').ok).toBe(false);
  });
  it("accepts any word for a term with no form yet and the recorded word, with another ending, for one that has it", () => {
    expect(checkLabel({ text: "Loaf timer", terms: { bread: "loaf" } }, labelTask, "en", empty)).toEqual([]);
    expect(checkLabel({ text: "Loafs timer", terms: { bread: "loafs" } }, labelTask, "en", fixed)).toEqual([]);
    expect(checkLabel({ text: "Хлеба", terms: { bread: "хлеба" } }, labelTask, "ru", fixed)).toEqual([]);
  });
  it("rejects another word for a recorded term, a word that is not in the text and an unknown id", () => {
    expect(checkLabel({ text: "Bread timer", terms: { bread: "bread" } }, labelTask, "en", fixed).join()).toContain('its form in en is "loaf"');
    expect(checkLabel({ text: "Timer", terms: { bread: "loaf" } }, labelTask, "en", fixed).join()).toContain("does not stand in the text");
    expect(checkLabel({ text: "Timer", terms: { moon: "timer" } }, labelTask, "en", fixed).join()).toContain("not a term of the glossary");
    expect(checkStep({ lines: ["A tray holds 4 rolls."], terms: { oven: "tray" } }, stepTask, "en", fixed)).toEqual([]);
    expect(checkClaim({ ...good, terms: { bread: "bread" } }, claim, "en", [], fixed).join()).toContain("does not stand in the text");
  });
  it("compares words by their beginning", () => {
    expect(sameForm("производная", "производной")).toBe(true);
    expect(sameForm("дифференцирование", "дифференциал")).toBe(false);
    expect(sameForm("dérivée", "dérivation")).toBe(false);
    expect(sameForm("도함수", "도함수는")).toBe(true);
    expect(sameForm("speed", "speedometer")).toBe(false);
    expect(sameForm("Путь", "пути")).toBe(true);
    expect(sameForm("путь", "пуля")).toBe(false);
  });
  it("fills a form only where the language has none, from the first text that reports it", () => {
    const once = withForms(empty, "en", { bread: "Loaf" });
    expect(once[0].form).toEqual({ en: "loaf" });
    expect(withForms(once, "en", { bread: "bread" })).toBe(once);
    expect(withForms(once, "ru", { bread: "хлеб" })[0].form).toEqual({ en: "loaf", ru: "хлеб" });
    expect(empty[0].form).toEqual({});
    expect(withForms(empty, "en", undefined)).toBe(empty);
  });
  it("puts the glossary into the request, with the recorded word", () => {
    expect(labelRequest(labelTask, "en", {}, {}, fixed)).toContain('bread: write "loaf"');
    expect(labelRequest(labelTask, "en", {}, {}, fixed)).toContain("oven: no word fixed yet");
    expect(labelRequest(labelTask, "en")).not.toContain("glossary");
  });
  it("holds a text to the notions its task is tied to, from the text and not from the report", () => {
    const tied: StepTask = { ...stepTask, glossary: ["bread"] };
    expect(namesForm("A loaf is baked.", "loaf", "en")).toBe(true);
    expect(namesForm("Two loaves are baked.", "loaf", "en")).toBe(false);
    expect(namesForm("Свежий хлеб.", "хлеб", "ru")).toBe(true);
    expect(namesForm("신선한 도함수는", "도함수", "ko")).toBe(true);
    expect(namesForm("Average speed", "average speed", "en")).toBe(true);
    expect(namesForm("Average and speed", "average speed", "en")).toBe(false);
    // a recorded form must stand in the text whatever the model reports
    expect(checkStep({ lines: ["A tray holds 4 rolls."] }, tied, "en", fixed).join()).toContain('must name "bread" with the word "loaf"');
    expect(checkStep({ lines: ["A loaf and a tray hold 4 rolls."] }, tied, "en", fixed)).toEqual([]);
    expect(checkStep({ lines: ["A loaf and a tray hold 4 rolls."], terms: { bread: "loaf" } }, tied, "en", fixed)).toEqual([]);
    // a language with no form yet needs the report, so that the first approved text fixes the word
    expect(checkStep({ lines: ["A loaf and a tray hold 4 rolls."] }, tied, "en", empty).join()).toContain('report it in "terms"');
    expect(checkStep({ lines: ["A loaf and a tray hold 4 rolls."], terms: { bread: "loaf" } }, tied, "en", empty)).toEqual([]);
    expect(checkLabel({ text: "Timer" }, { ...labelTask, glossary: ["bread"] }, "en", fixed).join()).toContain('must name "bread"');
    expect(tiedViolations(["moon"], "Timer", "en", fixed).join()).toContain("not a term of the glossary");
    expect(tiedViolations(undefined, "Timer", "en", fixed)).toEqual([]);
  });
  it("names the notions a task must name in the request, and changes the data of the task with them", () => {
    const tied: StepTask = { ...stepTask, glossary: ["bread"] };
    expect(stepRequest(tied, [], "en", {}, {}, fixed)).toContain("must name these notions of the glossary");
    expect(stepRequest(stepTask, [], "en", {}, {}, fixed)).not.toContain("must name these notions");
    expect(taskDataOf({ page: [], steps: [stepTask], labels: [], claims: [] }, "step", "oven")).not.toEqual(taskDataOf({ page: [], steps: [tied], labels: [], claims: [] }, "step", "oven"));
  });
  it("reads label ids with dots and digits in the shows, and tells a text whose data changed after its last request", () => {
    const dotted: StepTask = { ...stepTask, id: "later", shows: ["names (подписи unit.m, unit.ms, side.after1)"] };
    expect(labelIdsIn(dotted.shows)).toEqual(["unit.m", "unit.ms", "side.after1"]);
    const tasks2: Tasks = { page: [], steps: [dotted], labels: [], claims: [] };
    expect(firstStepOf(tasks2, "unit.m")?.id).toBe("later");
    expect(firstStepOf(tasks2, "unit.s")).toBeUndefined();
    expect(firstStepOf(tasks2, "side.after")).toBeUndefined();
    expect(withLabelTexts(dotted, { "unit.m": "Metres" }).shows[0]).toBe("names (подписи «Metres», unit.ms, side.after1)");
    const log = (taskHash?: string): LogRecord => ({ time: "t", kind: "step", id: "oven", lang: "en", attempt: 1, model: "m", outcome: "accepted", violations: [], raw: "", taskHash });
    expect(dataChanged([log("a")], "step", "oven", "en", "a")).toBe(false);
    expect(dataChanged([log("a")], "step", "oven", "en", "b")).toBe(true);
    expect(dataChanged([log()], "step", "oven", "en", "b")).toBe(false);
    expect(dataChanged([], "step", "oven", "en", "b")).toBe(false);
  });
  it("puts the lines the scene gives into the shows of every step, and fails on a step it gives none", () => {
    const tasks3: Tasks = { page: [], steps: [stepTask], labels: [], claims: [] };
    expect(withShows(tasks3, null)).toBe(tasks3);
    expect(withShows(tasks3, { oven: ["from the scene"] }).steps[0].shows).toEqual(["from the scene"]);
    expect(tasks3.steps[0].shows).toEqual(["tray, 4 rolls"]);
    expect(() => withShows(tasks3, { other: [] })).toThrow("the scene shows nothing for the step oven");
  });
  it("writes the glossary one entry to a line", () => {
    expect(glossaryText(withForms(empty, "ru", { bread: "хлеб" }))).toBe('[\n  { "id": "bread", "form": { "ru": "хлеб" } },\n  { "id": "oven", "form": {} }\n]\n');
  });
  it("records the form at the first approved text and holds the next text to it, without the network", async () => {
    const saved: GlossaryEntry[][] = [];
    const prompts: string[] = [];
    let n = 0;
    const answers = [wrap("Loaf timer", { bread: "loaf" }), wrap("Bread timer", { bread: "bread" }), wrap("Loaf clock", { bread: "loaf" })];
    const verdict = JSON.stringify({ verdict: "PASS", defects: [], gaps: [] });
    const two: Tasks = { ...tasks, labels: [labelTask, { ...labelTask, id: "clock" }] };
    const rows = await runLang({
      tasks: two,
      lang: "en",
      kinds: ["label"],
      ids: null,
      registry: [],
      approved: emptyApproved(),
      glossary: empty,
      saveGlossary: (g) => saved.push(g),
      deps: {
        call: async (p) => {
          prompts.push(p);
          return p.startsWith("Read the text below") ? verdict : answers[n++];
        },
        log: () => undefined,
        model: "m",
      },
      save: () => undefined,
    });
    expect(rows.map((r) => [r.id, r.status, r.requests])).toEqual([["timer", "approved", 2], ["clock", "approved", 3]]);
    expect(saved).toHaveLength(1);
    expect(saved[0][0].form).toEqual({ en: "loaf" });
    expect(prompts[2]).toContain('bread: write "loaf"');
    expect(prompts[3]).toContain("rejected by the script");
  });
});

describe("what the earlier steps already explained", () => {
  const one: StepTask = { ...stepTask, id: "one", terms: ["speed", "m/s"], glossary: ["bread"] };
  const two: StepTask = { ...stepTask, id: "two", terms: ["reading 0.1"] };
  const three: StepTask = { ...stepTask, id: "three", terms: ["average speed"] };
  const four: StepTask = { ...stepTask, id: "four", terms: ["limit"] };
  const tasks: Tasks = { page: [], steps: [one, two, three, four], labels: [], claims: [] };
  const glossary: GlossaryEntry[] = [{ id: "bread", form: { en: "loaf" } }];
  const approved = { three: { lines: ["Average speed is the quotient."] }, two: { lines: ["Tenths."] } };

  it("lists every term of every earlier step with its step, and the notions tied to it", () => {
    expect(builtRows([one, two], "en", glossary)).toEqual(["one: speed; m/s; bread (loaf)", "two: reading 0.1"]);
    expect(builtRows([one], "ru", [])).toEqual(["one: speed; m/s; bread"]);
    expect(builtRows([{ ...stepTask, terms: [] }], "en")).toEqual([]);
  });
  it("tells the author to use them freely and the critic never to ask for them, as far back as the page goes", () => {
    const p = jobOf(tasks, "step", "four", "en", [], {}, approved, glossary).prompt({});
    expect(p).toContain("never explain them again");
    expect(p).toContain("one: speed; m/s; bread (loaf)");
    expect(p).not.toContain("four: limit");
    const t = taskText(tasks, "step", "four", approved, {}, glossary, "en");
    expect(t).toContain("Already explained by the earlier steps");
    expect(t).toContain("one: speed; m/s; bread (loaf)");
    expect(t).toContain("two: reading 0.1");
    expect(t).not.toContain("four: limit");
    expect(criticRequest("step", "en", t, ["x"])).toContain("is never a defect and never a gap");
  });
  it("allows 0 and 1 and the numbers of the point, chain and shows in a step text, and no other", () => {
    expect(checkStep({ lines: ["None of them equals 0, and 1 is left."] }, stepTask, "en")).toEqual([]);
    expect(checkStep({ lines: ["The tray holds 9 rolls."] }, stepTask, "en").join()).toContain("number 9");
  });
  it("replaces a long dash by the hyphen when it is the only defect, and not otherwise", async () => {
    const tasks2: Tasks = { page: [], steps: [], labels: [], claims: [claim] };
    const dashed = { ...good, lines: [{ kind: "say" as const, text: `One loaf takes 2 cups ${String.fromCharCode(0x2014)} always.`, covers: null }, ...good.lines] };
    const run = (answer: ClaimAnswer) =>
      runJob(jobOf(tasks2, "claim", "loaves", "en", []), { call: async () => JSON.stringify(answer), log: () => undefined, model: "m" });
    expect(onlyDashes(checkClaim(dashed, claim, "en"))).toBe(true);
    const out = await run(dashed);
    expect(out.ok).toBe(true);
    expect(out.attempts).toBe(1);
    expect(JSON.stringify(out.answer)).toContain("2 cups - always");
    expect(JSON.stringify(out.answer)).not.toContain(String.fromCharCode(0x2014));
    const both = { ...dashed, lines: [{ kind: "say" as const, text: `One loaf takes 9 cups ${String.fromCharCode(0x2014)} always.`, covers: null }, ...good.lines] };
    expect((await run(both)).ok).toBe(false);
    expect(fixDashes({ a: ["x–y"], covers: "a—b" })).toEqual({ a: ["x-y"], covers: "a—b" });
  });
});

describe("withApproved", () => {
  it("adds one entry of each kind without touching the input", () => {
    const base = emptyApproved();
    const a = withApproved(base, "step", "oven", { lines: ["A tray holds 4 rolls."] });
    const b = withApproved(a, "label", "timer", { text: "Minutes" });
    const c = withApproved(b, "page", "title", { text: "Baking" });
    const d = withApproved(c, "claim", "loaves", good, claim);
    expect(base.steps).toEqual({});
    expect(d.steps.oven.lines).toHaveLength(1);
    expect(d.labels.timer).toBe("Minutes");
    expect(d.page.title).toBe("Baking");
    expect(d.explanations.loaves).toEqual({ step: "oven", label: "Flour for loaves", lines: good.lines.map((l) => ({ kind: l.kind, text: l.text })) });
    expect(() => withApproved(base, "claim", "loaves", good)).toThrow();
  });
});
