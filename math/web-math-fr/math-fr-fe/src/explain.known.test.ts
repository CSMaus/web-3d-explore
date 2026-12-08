import { describe, expect, it } from "vitest";
import glossary from "@/explain/glossary.json";
import known from "@/explain/known.json";
import type { Tasks } from "@/explain/types";
import { LANGUAGES } from "@/lib/site";
import { PAGES } from "@/storylines/list";
import { knownProblems } from "@/test/known";
import type { ClaimsOf, KnownEntry } from "@/test/known";

const CODES = LANGUAGES.map((l) => l.code);
const TOPIC_PAGES = PAGES.filter((p) => p.startsWith("chaos/"));
const taskFiles = import.meta.glob<{ tasks?: Tasks }>("./explain/*/*.tasks.ts", { eager: true });
const claims: ClaimsOf = Object.fromEntries(
  Object.entries(taskFiles).flatMap(([file, mod]) => {
    const page = file.replace("./explain/", "").replace(".tasks.ts", "");
    return mod.tasks ? [[page, mod.tasks.claims]] : [];
  }),
);

const gist = (text: string) => Object.fromEntries(CODES.map((code) => [code, text]));
const entry = (id: string, page: string, claim: string): KnownEntry => ({ id, page, claim, gist: gist("a made-up gist") });
const PAGES_OF_FIXTURE = ["fix/one", "fix/two", "fix/three"];

describe("The glossary of the topic", () => {
  const terms = glossary as { id: string; form: Record<string, string> }[];

  it("holds unique ids, and forms only in languages of the site", () => {
    const ids = terms.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const term of terms) {
      expect(term.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      for (const [code, form] of Object.entries(term.form)) {
        expect(CODES).toContain(code);
        expect(form.trim()).not.toBe("");
      }
    }
  });
});

describe("The registry of what is explained", () => {
  it("holds entries that keep its rules, with the claims of the tasks files", () => {
    expect(knownProblems(known as KnownEntry[], TOPIC_PAGES, CODES, claims)).toEqual([]);
  });

  it("names every language of the site", () => {
    expect(CODES).toEqual(expect.arrayContaining(["ru", "en", "ko", "fr"]));
  });

  it("accepts a well-ordered registry", () => {
    const entries = [entry("apple", "fix/one", "a"), entry("pear", "fix/two", "b")];
    const claimsOf: ClaimsOf = { "fix/two": [{ id: "b", known: ["apple"] }] };
    expect(knownProblems(entries, PAGES_OF_FIXTURE, CODES, claimsOf)).toEqual([]);
  });

  it("rejects an id that stands twice", () => {
    const entries = [entry("apple", "fix/one", "a"), entry("apple", "fix/two", "b")];
    expect(knownProblems(entries, PAGES_OF_FIXTURE, CODES).join()).toContain("stands twice");
  });

  it("rejects entries out of the order of the pages", () => {
    const entries = [entry("pear", "fix/two", "b"), entry("apple", "fix/one", "a")];
    expect(knownProblems(entries, PAGES_OF_FIXTURE, CODES).join()).toContain("later page");
  });

  it("rejects an entry on a page the topic does not have", () => {
    expect(knownProblems([entry("apple", "fix/none", "a")], PAGES_OF_FIXTURE, CODES).join()).toContain("not a page of the topic");
  });

  it("rejects a claim that leans on an entry that does not stand before it", () => {
    const entries = [entry("apple", "fix/one", "a"), entry("pear", "fix/one", "b")];
    const claimsOf: ClaimsOf = { "fix/one": [{ id: "a", known: ["pear"] }] };
    expect(knownProblems(entries, PAGES_OF_FIXTURE, CODES, claimsOf).join()).toContain("does not stand before");
  });

  it("rejects a claim that leans on a name the registry does not have, or on a later page", () => {
    const entries = [entry("plum", "fix/three", "c")];
    const claimsOf: ClaimsOf = { "fix/one": [{ id: "a", known: ["plum", "fig"] }] };
    const text = knownProblems(entries, PAGES_OF_FIXTURE, CODES, claimsOf).join();
    expect(text).toContain("not in the registry");
    expect(text).toContain("later page");
  });

  it("rejects an entry with no gist in a language", () => {
    const bare: KnownEntry = { id: "apple", page: "fix/one", claim: "a", gist: { ru: "x", en: "x", ko: "x" } };
    expect(knownProblems([bare], PAGES_OF_FIXTURE, CODES).join()).toContain("no gist in fr");
  });
});
