import { lerp } from "@/scenes/kit";

export type Point = [number, number];

export const lerpPoint = (a: Point, b: Point, k: number): Point => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** the share of a line's length that lies before its point number `index`, for the share `partOf` draws up to that point */
export function shareAt(pts: Point[], index: number): number {
  const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  const total = lens.reduce((a, b) => a + b, 0);
  return total > 0 ? lens.slice(0, index).reduce((a, b) => a + b, 0) / total : 0;
}

/** the first share of a line through points, by its length */
export function partOf(pts: Point[], share: number): Point[] {
  const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let rest = share * lens.reduce((a, b) => a + b, 0);
  const out: Point[] = [pts[0]];
  for (let i = 0; i < lens.length; i += 1) {
    if (rest >= lens[i]) {
      out.push(pts[i + 1]);
      rest -= lens[i];
      continue;
    }
    if (lens[i] > 0) out.push(lerpPoint(pts[i], pts[i + 1], rest / lens[i]));
    break;
  }
  return out;
}
