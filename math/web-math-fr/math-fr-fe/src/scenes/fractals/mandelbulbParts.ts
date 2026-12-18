import { bulbFrame } from "@/gl/bulbFrame";
import { useLook } from "@/lib/store";
import { axes3Of, globeOf } from "@/scenes/fractals/mandelbulbSpace";
import type { GlobeKind } from "@/scenes/fractals/mandelbulbSpace";
import { rasterOf } from "@/scenes/stage/raster";
import type { Raster } from "@/scenes/stage/raster";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import { paintField, siteLook, valuesField } from "@/systems/escape";
import type { Field, View } from "@/systems/escape";
import { sliceOf } from "@/systems/quaternionSlice";

/**
 * the parts of the page on the three-dimensional set that more than one step names, which the second half of the chapter takes from here too: the solid at a given power
 * as a layer under the items of the scene, the flat Mandelbrot set as a layer, the solid of the quaternions cut to three dimensions as a layer, the ball with its grid and
 * the point on it, and the three axes of space. a layer is worked out once, a step ahead of the reader, and drawn as a bitmap: no frame computes it again
 */

/** the plane of the flat Mandelbrot set: three units wide and three high, with the origin inside */
export const MANDELBROT_PLANE: PlaneSpec = { xMin: -2, xMax: 1, yMin: -1.5, yMax: 1.5 };

/** the colours of the site palette now in use, which a layer is coloured by; a layer is coloured again when this changes */
const paletteNow = () => useLook.getState().palette;
const stampOf = (): string => {
  const p = paletteNow();
  return `${p.id}:${p.ramp.join("")}:${p.back}`;
};
const rgbOf = (hex: string): [number, number, number] => {
  const v = Number.parseInt(hex.replace("#", "").slice(0, 6), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
/** the colour of the ramp of the palette at a place from 0 to 1 */
function rampAt(ramp: string[], t: number): [number, number, number] {
  const x = Math.max(0, Math.min(1, t)) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(x));
  const [a, b] = [rgbOf(ramp[i]), rgbOf(ramp[i + 1])];
  const f = x - i;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// --- the solid at a power: the shader of the experiment, one frame ---

const BODY_CELLS = 288;
const BODY_TURN = 0.6;
const BODY_RISE = 0.45;
const BODIES = new Map<number, Raster<Uint8ClampedArray | null>>();

/**
 * the solid at the power `n` as a layer: one frame of the shader of the experiment (`gl/bulbFrame.ts`), drawn once when the step before the one that shows it is reached, and
 * again only when the palette changes. the layer of a power is the same item on every step that names it. a browser with no WebGL leaves it empty
 */
export function bodyAt(n: number): Raster<Uint8ClampedArray | null> {
  const known = BODIES.get(n);
  if (known) return known;
  let kept: { stamp: string; bytes: Uint8ClampedArray | null } | null = null;
  const frame = (): Uint8ClampedArray | null => {
    const stamp = stampOf();
    if (kept?.stamp === stamp) return kept.bytes;
    const p = paletteNow();
    kept = { stamp, bytes: bulbFrame(BODY_CELLS, BODY_CELLS, { power: n, ramp: p.ramp, back: p.back, spin: BODY_TURN, elevation: BODY_RISE }) };
    return kept.bytes;
  };
  const made = rasterOf<Uint8ClampedArray | null>({
    cols: BODY_CELLS,
    rows: BODY_CELLS,
    compute: frame,
    colour: (_, cells) => {
      const bytes = frame();
      if (bytes) cells.set(bytes);
    },
    stamp: stampOf,
    smooth: true,
  });
  BODIES.set(n, made);
  return made;
}

// --- the flat Mandelbrot set ---

const FLAT_CELLS = 200;
/** the window of the flat set: the centre and the width of the plane of values of c, the shape of `MANDELBROT_PLANE` */
const FLAT_VIEW: View = { x: (MANDELBROT_PLANE.xMin + MANDELBROT_PLANE.xMax) / 2, y: (MANDELBROT_PLANE.yMin + MANDELBROT_PLANE.yMax) / 2, w: MANDELBROT_PLANE.xMax - MANDELBROT_PLANE.xMin };

/** the flat Mandelbrot set as a layer: the shading of the chapter on iteration (`systems/escape.ts`), counted once and painted with the palette of the site, the inside one flat tone */
export const MANDELBROT_LAYER: Raster<Field> = rasterOf<Field>({
  cols: FLAT_CELLS,
  rows: FLAT_CELLS,
  compute: () => valuesField(FLAT_VIEW, FLAT_CELLS, FLAT_CELLS),
  colour: (field, cells) => paintField(field, siteLook(), cells),
  stamp: () => siteLook().id,
  smooth: true,
});

// --- the solid of the quaternions, cut to three dimensions ---

const SLICE_CELLS = 112;

/** the solid the step "square plus c" makes over the quaternions, cut to three dimensions, as a layer: marched once (`src/systems/quaternionSlice.ts`), coloured by the palette */
export const SLICE_LAYER: Raster<ReturnType<typeof sliceOf>> = rasterOf({
  cols: SLICE_CELLS,
  rows: SLICE_CELLS,
  compute: () => sliceOf(SLICE_CELLS, SLICE_CELLS),
  colour: (slice, cells) => {
    const { ramp } = paletteNow();
    slice.hit.forEach((hit, i) => {
      if (!hit) return;
      const [r, g, b] = rampAt(ramp, 0.2 + 0.6 * slice.shade[i]);
      cells.set([r, g, b, 255], i * 4);
    });
  },
  stamp: stampOf,
  smooth: true,
});

// --- the ball and the axes ---

/** the ball with its grid and the point on it, the same item on every step that names the same kind */
export const BALLS = {
  /** the grid, the point and the two arcs of its angles */
  angles: globeOf({ arcs: true, image: false } satisfies GlobeKind),
  /** the grid, the point and its image by the recipe of the power `n` */
  image: globeOf({ arcs: false, image: true } satisfies GlobeKind),
};

/** the three axes of space */
export const AXES_3D = axes3Of();
