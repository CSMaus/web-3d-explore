import { sLine } from "@/scenes/kit";
import { ARC_R, POINT_R, globeOf, shapeOf } from "@/scenes/fractals/mandelbulbSpace";
import type { GlobeProps } from "@/scenes/fractals/mandelbulbSpace";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Point } from "@/scenes/stage/geometry";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { fromSpherical, toRadians } from "@/systems/bulbRecipe";
import type { V3 } from "@/systems/bulbRecipe";

/**
 * the ball of the step `angles` with the angles of the recipe as the code of the solid takes them: the longitude (an arc along the equator from the first axis to the foot of the
 * point) and the angle from the pole (an arc along the meridian of the point from the vertical axis down to the point). the grid, the point and the segment of its distance are
 * those of `globeOf`; the arcs and the lines that hold them are drawn here, since the latitude arc of `globeOf` runs up from the equator and the recipe does not multiply that angle
 */

const POINTS = 24;
const along = (f: (t: number) => V3, from: number, to: number): V3[] => Array.from({ length: POINTS + 1 }, (_, i) => f(from + ((to - from) * i) / POINTS));

type Line = { pts: Point[]; tone: "muted" | "two" | "sky"; weight: number };

/** the ball of the step `angles`: the ball of `globeOf` without arcs, with the arc of the longitude and the arc of the angle from the pole over it */
export function poleBallOf(): CustomItem<GlobeProps> {
  const base = globeOf({ arcs: false, image: false });
  const linesOf = (p: Record<GlobeProps, number>): Line[] => {
    const shape = shapeOf(p);
    const [lon, lat] = [toRadians(p.lon), toRadians(p.lat)];
    const foot = fromSpherical({ r: POINT_R, lon, lat: 0 });
    const point = fromSpherical({ r: POINT_R, lon, lat });
    const to = (v: V3): Point[] => [shape.centre, shape.at(v)];
    return [
      { pts: to([POINT_R, 0, 0]), tone: "muted", weight: 1 },
      { pts: to([0, 0, POINT_R]), tone: "muted", weight: 1 },
      { pts: to(foot), tone: "muted", weight: 1 },
      { pts: [shape.at(foot), shape.at(point)], tone: "muted", weight: 1 },
      { pts: along((t) => fromSpherical({ r: ARC_R, lon: t, lat: 0 }), 0, lon).map(shape.at), tone: "two", weight: 2 },
      // the angle from the pole: from the vertical axis (latitude 90 degrees) down the meridian of the point to the point
      { pts: along((t) => fromSpherical({ r: ARC_R, lon, lat: t }), Math.PI / 2, lat).map(shape.at), tone: "sky", weight: 2 },
    ];
  };
  return {
    ...base,
    draw: (ctx: Ctx, p: Record<GlobeProps, number>) => {
      base.draw(ctx, p);
      for (const l of linesOf(p)) sLine(ctx.pen, ctx.st, l.pts, ROLE_TONES[l.tone](), l.weight);
    },
    marks: (ctx: Ctx, p: Record<GlobeProps, number>): Mark[] => [...(base.marks?.(ctx, p) ?? []), ...linesOf(p).map((l): Mark => ({ pts: l.pts, r: half(ctx.st, l.weight) }))],
  };
}

/** the ball of the step `angles`, with the angles of the recipe */
export const POLE_BALL = poleBallOf();
