import { sDot, sLine, sRing, withAlpha } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { GRAB_PX } from "@/scenes/stage/drag";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { fromSpherical, recipeImage, toRadians, toSpherical } from "@/systems/bulbRecipe";
import type { V3 } from "@/systems/bulbRecipe";

/**
 * the pictures in space of the page on the three-dimensional set, drawn on the stage with one projection: a view is the turn round the vertical axis (`yaw`) and the
 * rise of the eye (`pitch`), in degrees, and a point of space stands on the screen where `project` puts it. the ball with its grid and the point on it, the three axes,
 * the arcs of the two angles and the image of the point by the recipe are items of the stage, so the page moves them with acts and the checks of layout see them
 */

export type View = { yaw: number; pitch: number };
/** where a point of space stands on the screen, in the unit of the ball (its radius), and how far from the eye it is: a point with a depth under 0 is on the near side */
export type Screen = { x: number; y: number; depth: number };

/** the point of space on the screen of a view; the vertical axis is up, the eye looks at the centre from the side `yaw` points to */
export function project([x, y, z]: V3, { yaw, pitch }: View): Screen {
  const [a, e] = [toRadians(yaw), toRadians(pitch)];
  const [across, away] = [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];
  return { x: across, y: z * Math.cos(e) + away * Math.sin(e), depth: away * Math.cos(e) - z * Math.sin(e) };
}

/** the point of the sphere of radius `r` on the near side that stands at this place of the screen, held inside the circle of the sphere */
export function onSphere(screen: [number, number], view: View, r: number): V3 {
  const [a, e] = [toRadians(view.yaw), toRadians(view.pitch)];
  let [x, y] = screen;
  const size = Math.hypot(x, y);
  if (size > r * 0.999) [x, y] = [(x / size) * r * 0.999, (y / size) * r * 0.999];
  const depth = -Math.sqrt(Math.max(0, r * r - x * x - y * y));
  const [away, z] = [y * Math.sin(e) + depth * Math.cos(e), y * Math.cos(e) - depth * Math.sin(e)];
  return [x * Math.cos(a) - away * Math.sin(a), x * Math.sin(a) + away * Math.cos(a), z];
}

/** the distance of the point the reader drags, and of the arcs of its two angles, in the radius of the ball */
export const POINT_R = 0.8;
export const ARC_R = 0.5;
const GRID_STEP = 30;
const CURVE_POINTS = 48;
// the picture is a little smaller than its box, so the ball and the names beside it stand inside it
const FILL = 0.84;
const POINT_PX = 5;
const BACK_ALPHA = 0.28;

export type GlobeProps = "x0" | "y0" | "x1" | "y1" | "yaw" | "pitch" | "lon" | "lat" | "n";

/** what a ball draws besides its grid and its point: the two arcs of the angles of the point, or its image by the recipe of the power `n` (none while `n` is 0) */
export type GlobeKind = { arcs: boolean; image: boolean };

/** the place of the ball on the stage and the way from the space to the screen, for the values of a ball */
export function shapeOf(p: Record<"x0" | "y0" | "x1" | "y1" | "yaw" | "pitch", number>): { centre: Point; radius: number; at: (v: V3) => Point; depth: (v: V3) => number } {
  const centre: Point = [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];
  const radius = (Math.min(p.x1 - p.x0, p.y1 - p.y0) / 2) * FILL;
  const view: View = { yaw: p.yaw, pitch: p.pitch };
  return {
    centre,
    radius,
    at: (v) => {
      const s = project(v, view);
      return [centre[0] + s.x * radius, centre[1] + s.y * radius];
    },
    depth: (v) => project(v, view).depth,
  };
}

/** the point of the ball as the drawn picture holds it, in space */
export const pointOf = (lon: number, lat: number, r = POINT_R): V3 => fromSpherical({ r, lon: toRadians(lon), lat: toRadians(lat) });

/** the values of the ball named `name` as the drawn picture holds them */
export const globeValues = (read: Read<Items>, name: string): Record<GlobeProps, number> =>
  Object.fromEntries((["x0", "y0", "x1", "y1", "yaw", "pitch", "lon", "lat", "n"] as const).map((prop) => [prop, read.value(name, prop)])) as Record<GlobeProps, number>;

/** the longitude and the latitude, in whole degrees, of the point of the ball that stands under a place of the stage when the ball has these values: where a pointer drags the point to */
export function pointerAt(box: Box, view: View, at: Point): { lon: number; lat: number } {
  const shape = shapeOf({ x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, yaw: view.yaw, pitch: view.pitch });
  const s = toSpherical(onSphere([(at[0] - shape.centre[0]) / shape.radius, (at[1] - shape.centre[1]) / shape.radius], view, POINT_R));
  return { lon: Math.round((s.lon * 180) / Math.PI), lat: Math.round((s.lat * 180) / Math.PI) };
}

/** the turn of the ball by a pointer that moves `dx` and `dy` stage units: the new view, held to the range of the acts */
export function turnedBy(view: View, dx: number, dy: number, radius: number): View {
  const per = 90 / radius;
  const wrap = (v: number): number => ((((v + 180) % 360) + 360) % 360) - 180;
  return { yaw: Math.round(wrap(view.yaw - dx * per)), pitch: Math.round(Math.max(-80, Math.min(80, view.pitch + dy * per))) };
}

const points = (f: (t: number) => V3, from: number, to: number, n = CURVE_POINTS): V3[] => Array.from({ length: n + 1 }, (_, i) => f(from + ((to - from) * i) / n));

/** the three lines a ball is gridded with: the parallels and the meridians every 30 degrees, each as a list of points of space */
const GRID: { line: V3[]; equator: boolean }[] = (() => {
  const out: { line: V3[]; equator: boolean }[] = [];
  for (let lat = -60; lat <= 60; lat += GRID_STEP) out.push({ line: points((t) => fromSpherical({ r: 1, lon: t, lat: toRadians(lat) }), 0, 2 * Math.PI), equator: lat === 0 });
  for (let lon = 0; lon < 180; lon += GRID_STEP) {
    const l = toRadians(lon);
    out.push({ line: points((t): V3 => [Math.cos(t) * Math.cos(l), Math.cos(t) * Math.sin(l), Math.sin(t)], 0, 2 * Math.PI), equator: false });
  }
  return out;
})();

/** the ball of the page: the grid of a globe, the point on it with its distance to the centre, and, by the kind, the arcs of its two angles or its image by the recipe */
export const globeOf = (kind: GlobeKind): CustomItem<GlobeProps> => {
  type Part = { pts: Point[]; tone: "one" | "two" | "sky" | "muted" | "ink"; weight: number; behind?: boolean };
  const partsOf = (p: Record<GlobeProps, number>) => {
    const shape = shapeOf(p);
    const [lon, lat] = [toRadians(p.lon), toRadians(p.lat)];
    const point = fromSpherical({ r: POINT_R, lon, lat });
    const parts: Part[] = [];
    // the grid: each line is split where it goes round to the far side, the far part drawn faint
    for (const { line, equator } of GRID) {
      let run: Point[] = [];
      let behind = shape.depth(line[0]) > 0;
      line.forEach((v, i) => {
        const far = shape.depth(v) > 0;
        if (far !== behind && run.length) {
          parts.push({ pts: [...run, shape.at(v)], tone: equator && kind.arcs ? "ink" : "muted", weight: equator && kind.arcs ? 1.5 : 1, behind });
          run = [];
          behind = far;
        }
        run.push(shape.at(v));
        if (i === line.length - 1 && run.length > 1) parts.push({ pts: run, tone: equator && kind.arcs ? "ink" : "muted", weight: equator && kind.arcs ? 1.5 : 1, behind });
      });
    }
    const outline = Array.from({ length: CURVE_POINTS + 1 }, (_, i): Point => [shape.centre[0] + shape.radius * Math.cos((2 * Math.PI * i) / CURVE_POINTS), shape.centre[1] + shape.radius * Math.sin((2 * Math.PI * i) / CURVE_POINTS)]);
    const lines: Part[] = [{ pts: outline, tone: "muted", weight: 1 }, ...parts];
    const marked: Part[] = [];
    marked.push({ pts: [shape.centre, shape.at(point)], tone: "one", weight: 2 });
    if (kind.arcs) {
      // the longitude: the arc on the equator from the meridian of the start to the foot of the point; the latitude: the arc up from the foot to the point, in the plane of its meridian
      const foot = fromSpherical({ r: POINT_R, lon, lat: 0 });
      marked.push({ pts: [shape.centre, shape.at([POINT_R, 0, 0])], tone: "muted", weight: 1 });
      marked.push({ pts: [shape.centre, shape.at(foot)], tone: "muted", weight: 1 });
      marked.push({ pts: points((t) => fromSpherical({ r: ARC_R, lon: t, lat: 0 }), 0, lon, 24).map(shape.at), tone: "two", weight: 2 });
      marked.push({ pts: points((t) => fromSpherical({ r: ARC_R, lon, lat: t }), 0, lat, 24).map(shape.at), tone: "sky", weight: 2 });
      marked.push({ pts: [shape.at(foot), shape.at(point)], tone: "muted", weight: 1 });
    }
    let image: V3 | null = null;
    if (kind.image && p.n > 0) {
      image = recipeImage(point, p.n);
      marked.push({ pts: [shape.centre, shape.at(image)], tone: "two", weight: 2 });
    }
    return { shape, lines, marked, point, image };
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "yaw", "pitch", "lon", "lat", "n"],
    defaults: { yaw: -35, pitch: 20, lon: 40, lat: 25, n: 0 },
    draw: ({ pen, st }: Ctx, p: Record<GlobeProps, number>) => {
      const { shape, lines, marked, point, image } = partsOf(p);
      for (const l of lines) withAlpha(pen, l.behind ? BACK_ALPHA : 1, () => sLine(pen, st, l.pts, ROLE_TONES[l.tone](), l.weight));
      for (const m of marked) sLine(pen, st, m.pts, ROLE_TONES[m.tone](), m.weight);
      const dots: [V3, "one" | "two"][] = image ? [[point, "one"], [image, "two"]] : [[point, "one"]];
      for (const [v, tone] of dots) {
        const [x, y] = shape.at(v);
        withAlpha(pen, shape.depth(v) > 0 ? 0.5 : 1, () => sDot(pen, st, x, y, POINT_PX, ROLE_TONES[tone]()));
      }
    },
    marks: ({ st }: Ctx, p: Record<GlobeProps, number>): Mark[] => {
      const { shape, lines, marked, point, image } = partsOf(p);
      const out: Mark[] = [];
      // the grid is declared with the rest, so no name stands on it
      for (const m of [...lines, ...marked]) out.push({ pts: m.pts, r: half(st, m.weight) });
      for (const v of image ? [point, image] : [point]) out.push({ pts: [shape.at(v)], r: POINT_PX / st.unit });
      return out;
    },
  };
};

/** the ring of the reach of the point the reader drags: a faint circle of `GRAB_PX` pixels, which says where a finger may land */
export const RING: CustomItem<"x" | "y"> = {
  kind: "custom",
  props: ["x", "y"],
  defaults: { x: 0, y: 0 },
  draw: ({ pen, st }: Ctx, p: Record<"x" | "y", number>) => sRing(pen, st, p.x, p.y, GRAB_PX / st.unit, ROLE_TONES.muted(), 1),
  // the ring declares the box it stands in, as everything an item draws is declared
  marks: ({ st }: Ctx, p: Record<"x" | "y", number>): Mark[] => {
    const r = GRAB_PX / st.unit;
    return [{ box: { x0: p.x - r, y0: p.y - r, x1: p.x + r, y1: p.y + r } }];
  },
};

export type AxesProps = "x0" | "y0" | "x1" | "y1" | "yaw" | "pitch";

// the marks of a unit on each axis, every half unit, and how far each reaches out of its axis
const TICK_AT = [-1, -0.5, 0.5, 1];
const TICK_HALF = 0.04;

/**
 * the three axes of space seen from a view, each from its negative end to its positive end, with a mark at every half unit so the axes read as space and not as three lines.
 * everything it draws is declared
 */
export const axes3Of = (): CustomItem<AxesProps> => {
  const lines = (p: Record<AxesProps, number>): Point[][] => {
    const shape = shapeOf(p);
    const axes: V3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    return axes.flatMap((v, i) => {
      const across: V3 = i === 2 ? [1, 0, 0] : [0, 0, 1];
      const ticks = TICK_AT.map((k): Point[] => [shape.at([v[0] * k - across[0] * TICK_HALF, v[1] * k - across[1] * TICK_HALF, v[2] * k - across[2] * TICK_HALF]), shape.at([v[0] * k + across[0] * TICK_HALF, v[1] * k + across[1] * TICK_HALF, v[2] * k + across[2] * TICK_HALF])]);
      return [[shape.at([-v[0], -v[1], -v[2]]), shape.at(v)], ...ticks];
    });
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "yaw", "pitch"],
    defaults: { yaw: -35, pitch: 20 },
    draw: ({ pen, st }: Ctx, p: Record<AxesProps, number>) => lines(p).forEach((l) => sLine(pen, st, l, ROLE_TONES.ink(), 1.5)),
    marks: ({ st }: Ctx, p: Record<AxesProps, number>): Mark[] => lines(p).map((pts): Mark => ({ pts, r: half(st, 1.5) })),
  };
};

export type ArcProps = "cx" | "cy" | "r" | "a0" | "a1";

/** an arc of a circle on the plane, from the angle `a0` to the angle `a1` (radians, counter-clockwise from the right), at the centre `cx`, `cy` */
export const arcOf = (colour: () => string, weight: number): CustomItem<ArcProps> => {
  const pts = (p: Record<ArcProps, number>): Point[] => Array.from({ length: 33 }, (_, i): Point => [p.cx + p.r * Math.cos(p.a0 + ((p.a1 - p.a0) * i) / 32), p.cy + p.r * Math.sin(p.a0 + ((p.a1 - p.a0) * i) / 32)]);
  return {
    kind: "custom",
    props: ["cx", "cy", "r", "a0", "a1"],
    draw: ({ pen, st }: Ctx, p: Record<ArcProps, number>) => sLine(pen, st, pts(p), colour(), weight),
    marks: ({ st }: Ctx, p: Record<ArcProps, number>): Mark[] => [{ pts: pts(p), r: half(st, weight) }],
  };
};
