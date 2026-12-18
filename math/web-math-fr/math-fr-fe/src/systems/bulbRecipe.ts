/**
 * the recipe of the page on the three-dimensional set: what the square does to a point of the plane, repeated for a point of space. the square of a point of the plane
 * takes its distance to the centre to the square and doubles its angle; the recipe takes the distance of a point of space to the power n and multiplies both its
 * angles by n: the longitude (round the vertical axis) and the angle from the pole (the vertical axis), as the code of the solid in the experiment does (`gl/bulb.glsl.ts`
 * multiplies the angle from the vertical axis, not the latitude). it is a likeness of the product, not a product.
 * a point is kept by its latitude (up from the equator), which is where a point on a ball is dragged; its angle from the pole is a quarter turn less that
 */

export type V3 = [number, number, number];
/** a point of space by its distance to the centre, its longitude and its latitude, the angles in radians */
export type Spherical = { r: number; lon: number; lat: number };

/** the angle from the pole (the upward vertical axis) of a point of latitude `lat`, and the latitude of a point at this angle from the pole */
export const poleOf = (lat: number): number => Math.PI / 2 - lat;
export const latOf = (pole: number): number => Math.PI / 2 - pole;

/** the power the solid of the page is shown at */
export const BULB_POWER = 8;

/** the point of space as its distance, longitude and latitude; the longitude of a point on the vertical axis is 0 */
export function toSpherical([x, y, z]: V3): Spherical {
  const r = Math.hypot(x, y, z);
  return { r, lon: Math.atan2(y, x), lat: r === 0 ? 0 : Math.asin(Math.max(-1, Math.min(1, z / r))) };
}

/** the point of space of a distance, a longitude and a latitude */
export function fromSpherical({ r, lon, lat }: Spherical): V3 {
  return [r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
}

/** the recipe on the three numbers of a point: the distance to the power n, the longitude and the angle from the pole multiplied by n (the result is again given by its latitude) */
export const recipeOf = ({ r, lon, lat }: Spherical, n: number): Spherical => ({ r: r ** n, lon: lon * n, lat: latOf(poleOf(lat) * n) });

/** the image of a point of space by the recipe with the power n */
export const recipeImage = (p: V3, n: number): V3 => fromSpherical(recipeOf(toSpherical(p), n));

/** the square of a point of the plane: its distance to the square, its angle multiplied by 2 */
export const planeSquare = ([x, y]: [number, number]): [number, number] => {
  const [r, a] = [Math.hypot(x, y), Math.atan2(y, x)];
  return [r * r * Math.cos(2 * a), r * r * Math.sin(2 * a)];
};

/** the product of two points of the plane: the distances multiplied, the angles added */
export const planeProduct = (a: [number, number], b: [number, number]): { point: [number, number]; r: number; angle: number } => {
  const [r, angle] = [Math.hypot(...a) * Math.hypot(...b), Math.atan2(a[1], a[0]) + Math.atan2(b[1], b[0])];
  return { point: [r * Math.cos(angle), r * Math.sin(angle)], r, angle };
};

/** the folds round the vertical axis of the solid of the power n: one fewer than the power */
export const foldsOf = (n: number): number => n - 1;

export const toDegrees = (radians: number): number => (radians * 180) / Math.PI;
export const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
