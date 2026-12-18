import { pageText, pageTitle } from "@/explain/texts";
import { L } from "@/lib/lang";

export const TOPIC = "fractals";

/** the name of a chapter in the menu and on its tile: the title in the file of its texts, in the reader's language; until the file has one, the name the page had */
export const titleOf = (id: string, fallback: string): string => pageTitle(`${TOPIC}/${id}`, fallback);

/** the ten chapters of the topic, in the order of the chain: self-similarity first, the three-dimensional set last */
export const SYSTEMS = [
  { id: "similar", to: "/topics/fractals/play/similar", label: pageText("fractals/similar", "title") },
  { id: "dimension", to: "/topics/fractals/play/dimension", label: pageText("fractals/dimension", "title") },
  { id: "ifs", to: "/topics/fractals/play/ifs", label: titleOf("ifs", L("Shapes from repeated moves")) },
  { id: "lsystem", to: "/topics/fractals/play/lsystem", label: titleOf("lsystem", L("Plants from rewritten words")) },
  { id: "dla", to: "/topics/fractals/play/dla", label: titleOf("dla", L("Particles that stick")) },
  { id: "lichtenberg", to: "/topics/fractals/play/lichtenberg", label: titleOf("lichtenberg", L("Branching spark")) },
  { id: "orbit", to: "/topics/fractals/play/orbit", label: pageText("fractals/orbit", "title") },
  { id: "julia", to: "/topics/fractals/play/julia", label: titleOf("julia", L("Julia sets")) },
  { id: "mandelbrot", to: "/topics/fractals/play/mandelbrot", label: titleOf("mandelbrot", L("Mandelbrot set")) },
  { id: "mandelbulb", to: "/topics/fractals/play/mandelbulb", label: titleOf("mandelbulb", L("Mandelbulb 3D")) },
] as const;

export type SystemRoute = (typeof SYSTEMS)[number]["to"];

export function routeOf(id: string): SystemRoute {
  const hit = SYSTEMS.find((s) => s.id === id);
  return (hit ?? SYSTEMS[0]).to;
}
