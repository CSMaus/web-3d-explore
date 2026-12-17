import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * what the scene of a page shows on each step, written to a file for the explain script. the script runs this test with
 * EXPLAIN_SHOWS (topic/page) and EXPLAIN_SHOWS_OUT (the file) set, so the scene is read under the runner that gives it its
 * canvas and its table of letter widths. without EXPLAIN_SHOWS nothing here runs
 */
const PAGE = process.env.EXPLAIN_SHOWS ?? "";
const OUT = process.env.EXPLAIN_SHOWS_OUT ?? "";

const readers = import.meta.glob<{ showsOf?: () => Record<string, string[]> }>("../scenes/*/*Shows.ts");

describe.skipIf(!PAGE)(`the shows of ${PAGE}`, () => {
  it("writes the lines of what each step shows, read from the scene", async () => {
    const load = readers[`../scenes/${PAGE}Shows.ts`];
    expect(load, `no ${PAGE}Shows.ts in the scenes`).toBeDefined();
    const read = (await load()).showsOf;
    expect(read, "the file has no showsOf").toBeDefined();
    writeFileSync(OUT, `${JSON.stringify((read as () => Record<string, string[]>)(), null, 2)}\n`);
  });
});
