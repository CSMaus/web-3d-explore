import { sDot } from "@/scenes/kit";
import type { Box } from "@/scenes/stage/place";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/** two rows of dots, one for each kind of animal: where the first dot of each row stands, how far apart the dots are, and the most a row holds */
export type HerdSpec = { x: number; yFirst: number; ySecond: number; gap: number; most: number; size: number; first: () => string; second: () => string };

type Own = "first" | "second";

const rowBox = (spec: HerdSpec, y: number): Box => ({ x0: spec.x - spec.gap / 2, y0: y - spec.gap / 2, x1: spec.x + spec.gap * (spec.most - 1) + spec.gap / 2, y1: y + spec.gap / 2 });

/** a row of as many dots as the number of its kind, rounded, for each of two kinds */
export const herdOf = (spec: HerdSpec): CustomItem<Own> => ({
  kind: "custom",
  props: ["first", "second"],
  draw: ({ pen, st }: Ctx, p: Record<Own, number>) => {
    const row = (count: number, y: number, colour: string) => {
      for (let i = 0; i < Math.min(spec.most, Math.round(count)); i += 1) sDot(pen, st, spec.x + spec.gap * i, y, spec.size, colour);
    };
    row(p.first, spec.yFirst, spec.first());
    row(p.second, spec.ySecond, spec.second());
  },
  marks: () => [{ box: rowBox(spec, spec.yFirst) }, { box: rowBox(spec, spec.ySecond) }],
});
