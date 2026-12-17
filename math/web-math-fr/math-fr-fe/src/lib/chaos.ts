import { pageText, pageTitle } from "@/explain/texts";
import { L } from "@/lib/lang";

/** the sections and systems of topic 2. the shape mirrors topic 1's. */
export const CHAOS = {
  slug: "chaos",
  number: 2,
  title: L("Differential equations, attractors and chaos"),
  /** the pages, not the series: no clip is filmed yet */
  landing: "/topics/chaos/play",
  sections: [
    { to: "/topics/chaos/parts", label: L("Parts") },
    { to: "/topics/chaos/play", label: L("Play") },
    { to: "/topics/chaos/theory", label: L("Mathematics") },
    { to: "/topics/chaos/uses", label: L("Applications") },
    { to: "/topics/chaos/test", label: L("Test") },
  ],
} as const;

export const TOPIC = "chaos";

/** the name of a chapter in the menu and on its tile: the title in the file of its texts, in the reader's language; until the file has one, the name the page had */
export const titleOf = (id: string, fallback: string): string => pageTitle(`chaos/${id}`, fallback);

export const SYSTEMS = [
  { id: "speed", to: "/topics/chaos/play/speed", label: pageText("chaos/speed", "title") },
  { id: "field", to: "/topics/chaos/play/field", label: titleOf("field", L("One equation")) },
  { id: "phase", to: "/topics/chaos/play/phase", label: titleOf("phase", L("Two unknowns")) },
  { id: "solvers", to: "/topics/chaos/play/solvers", label: titleOf("solvers", L("Solving by steps")) },
  { id: "lorenz", to: "/topics/chaos/play/lorenz", label: titleOf("lorenz", L("Lorenz")) },
  { id: "rossler", to: "/topics/chaos/play/rossler", label: titleOf("rossler", L("Rossler")) },
  { id: "logistic", to: "/topics/chaos/play/logistic", label: titleOf("logistic", L("Logistic map")) },
  { id: "bifurcation", to: "/topics/chaos/play/bifurcation", label: titleOf("bifurcation", L("Bifurcation")) },
] as const;

export type ChaosRoute = (typeof SYSTEMS)[number]["to"];

export function routeOf(id: string): ChaosRoute {
  return (SYSTEMS.find((s) => s.id === id) ?? SYSTEMS[0]).to;
}
