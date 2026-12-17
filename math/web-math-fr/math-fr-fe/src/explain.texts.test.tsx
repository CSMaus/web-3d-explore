import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Explain } from "@/components/Explain";
import { explanationsOf, labelText, pageOfLocation, pageTitle, stepText, storyOf, textsOf } from "@/explain/texts";
import type { ApprovedTexts } from "@/explain/types";
import { language } from "@/lib/lang";
import { CHAPTER_IDS } from "@/systems/derivative";
import { APPROVED_LANGUAGES, approvedKeyProblems, approvedTextProblems, hasApproved } from "@/test/approved";
import type { Approved } from "@/test/approved";

// made-up sentences about something else: only the shapes are tested
const FIXTURE: ApprovedTexts = {
  page: { title: "Fruit", question: "Which fruit?", leads: "To a bowl.", where: "At the table." },
  steps: { first: { lines: ["An apple lies.", "A pear lies."] }, second: { lines: ["A plum lies."] } },
  labels: { bowl: "The bowl" },
  explanations: {
    count: { step: "first", label: "How many", lines: [{ kind: "say", text: "Count the apples." }, { kind: "calc", text: "2 + 3 = 5" }, { kind: "say", text: "Five apples lie." }] },
    other: { step: "second", label: "Which one", lines: [{ kind: "say", text: "The plum is blue." }] },
  },
};

describe("The approved texts of a page", () => {
  it("has no file for a page that has none, and the page keeps its own texts", () => {
    expect(textsOf("fruit/bowl", "en")).toBeNull();
    expect(stepText(null, "first")).toBeNull();
    expect(explanationsOf(null, "first")).toEqual([]);
  });

  it("gives a step as one paragraph, and nothing for an entry that is absent", () => {
    expect(stepText(FIXTURE, "first")).toBe("An apple lies. A pear lies.");
    expect(stepText(FIXTURE, "third")).toBeNull();
    expect(labelText(FIXTURE, "bowl")).toBe("The bowl");
    expect(labelText(FIXTURE, "lid")).toBeNull();
  });

  it("builds the steps of any page's story from the ids of its steps, each saying its approved text or its id in brackets", () => {
    const made = storyOf<Record<string, number>, { step: number }>("fruit/bowl", ["first", "second"], (_, step) => ({ fade: {}, set: { step }, top: null, act: null }));
    expect(made.map((s) => [s.id, s.say, s.set.step])).toEqual([["first", "[first]", 0], ["second", "[second]", 1]]);
    const speed = textsOf("chaos/speed", language());
    const real = storyOf<Record<string, number>, { step: number }>("chaos/speed", CHAPTER_IDS, (_, step) => ({ fade: {}, set: { step }, top: null, act: null }));
    expect(real.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const s of real) expect(s.say).toBe(stepText(speed, s.id) ?? `[${s.id}]`);
  });

  it("gives the title of a page in the reader's language, or the name it had until the page has one", () => {
    expect(pageTitle("fruit/bowl", "A bowl")).toBe("A bowl");
    expect(pageTitle("chaos/speed", "x")).toBe(textsOf("chaos/speed", language())?.page.title);
  });

  it("gives the explanations of a step only", () => {
    expect(explanationsOf(FIXTURE, "first").map((e) => e.id)).toEqual(["count"]);
    expect(explanationsOf(FIXTURE, "third")).toEqual([]);
  });

  it("finds the page from the address", () => {
    expect(pageOfLocation("/topics/fruit/play/bowl")).toBe("fruit/bowl");
    expect(pageOfLocation("/topics/fruit")).toBe("");
  });
});

describe("The explanation buttons", () => {
  it("draws nothing for a step with no explanation", () => {
    const { container } = render(<Explain items={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("gives a named button for each explanation, and opens one with say and calc lines apart", () => {
    const items = explanationsOf(FIXTURE, "first");
    const { container } = render(<Explain items={items} />);
    const button = screen.getByRole("button", { name: "How many" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector("[data-line]")).toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("region", { name: "How many" })).toBeTruthy();
    const kinds = [...container.querySelectorAll("[data-line]")].map((n) => `${n.getAttribute("data-line")}:${n.textContent}`);
    expect(kinds).toEqual(["say:Count the apples.", "calc:2 + 3 = 5", "say:Five apples lie."]);
    fireEvent.click(button);
    expect(container.querySelector("[data-line]")).toBeNull();
  });

  it("uses no inline style", () => {
    const { container } = render(<Explain items={explanationsOf(FIXTURE, "first")} />);
    fireEvent.click(screen.getByRole("button", { name: "How many" }));
    expect(container.querySelector("[style]")).toBeNull();
  });
});

describe("The check of a page with approved files", () => {
  const all = (): Approved => Object.fromEntries(APPROVED_LANGUAGES.map((code) => [code, FIXTURE]));

  it("sees whether the page has a file", () => {
    expect(hasApproved({})).toBe(false);
    expect(hasApproved({ fr: FIXTURE })).toBe(true);
  });

  it("is green when the code, the scene and the files agree", () => {
    expect(approvedTextProblems(all(), ["first", "second"], ["first", "second"])).toEqual([]);
    expect(approvedKeyProblems(all(), ["first", "second"], ["bowl"])).toEqual([]);
  });

  it("names a step that the code lacks, an order that differs and a scene that disagrees", () => {
    expect(approvedTextProblems(all(), ["first"], ["first"]).join()).toContain("step second is in the file");
    expect(approvedTextProblems(all(), ["second", "first"], ["second", "first"]).join()).toContain("not in the order");
    expect(approvedTextProblems(all(), ["first", "second"], ["second", "first"]).join()).toContain("the scene has");
  });

  it("holds the files only to the languages it is asked for, so a page rebuilt in one language is checked in that one until its translations are made", () => {
    const old: Approved = { ...all(), en: { ...FIXTURE, steps: { dropped: FIXTURE.steps.first }, labels: {} } };
    expect(approvedTextProblems(old, ["first", "second"], ["first", "second"]).join()).toContain("en: step dropped is in the file");
    expect(approvedTextProblems(old, ["first", "second"], ["first", "second"], ["ru"])).toEqual([]);
    expect(approvedKeyProblems(old, ["first", "second"], ["bowl"]).join()).toContain("en: no approved text for step first");
    expect(approvedKeyProblems(old, ["first", "second"], ["bowl"], ["ru"])).toEqual([]);
  });

  it("names a step or label with no approved text and a language with no file", () => {
    const bare: Approved = { ...all(), ko: { ...FIXTURE, steps: { first: FIXTURE.steps.first }, labels: {} }, fr: undefined };
    const text = approvedKeyProblems(bare, ["first", "second"], ["bowl"]).join();
    expect(text).toContain("ko: no approved text for step second");
    expect(text).toContain("ko: no approved text for label bowl");
    expect(text).toContain("fr: no approved file");
  });
});
