import type { Point } from "@/scenes/stage/geometry";
import type { Box, Mark } from "@/scenes/stage/place";

/**
 * the way of a tie: a line from a point near a part of a formula to the item it stands for, found by the engine from what the picture shows. it is the
 * shortest free way: straight when a straight line is free, else one with a single corner; it ends on the item, and it crosses no curve, number, text or
 * other item (a line an item marks as one to go through, such as an axis, may be crossed). where no such way exists there is none, and the part and the item
 * are tied by the colour of their role instead
 */

// the places along a line, as shares of its length, where a tie may end on it: the middle first, then the places near it
const ALONG = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9];
// the directions round a point where a tie may end on its ring
const AROUND = 12;
// a way with a corner costs this many stage units more than its length, and an end this share of its distance from the wanted place
const CORNER_COST = 4;
const WANTED_COST = 0.6;
// the length at the end of a way that is not tested against what stands there: it is the item the way ends on and what is under it
const TAIL = 2;
const TOL = 1e-9;
export type Way = { from: Point; wanted?: Point | undefined; target: Mark[]; obstacles: Mark[]; bounds: Box; clear: number; weight: number };

const dist = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (path: Point[]): number => path.slice(1).reduce((sum, p, i) => sum + dist(path[i], p), 0);

/** the point of a segment nearest to a point */
function nearestOn(p: Point, a: Point, b: Point): Point {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = dx * dx + dy * dy;
  const k = d > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / d)) : 0;
  return [a[0] + k * dx, a[1] + k * dy];
}

/** the distance between two segments: zero when they cross */
function between(a: Point, b: Point, c: Point, d: Point): number {
  const cross = (o: Point, p: Point, q: Point) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const [d1, d2, d3, d4] = [cross(c, d, a), cross(c, d, b), cross(a, b, c), cross(a, b, d)];
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
  return Math.min(dist(a, nearestOn(a, c, d)), dist(b, nearestOn(b, c, d)), dist(c, nearestOn(c, a, b)), dist(d, nearestOn(d, a, b)));
}

/** whether a segment passes through a box, by clipping it to the box's four sides */
function through(b: Box, p: Point, q: Point): boolean {
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  let [lo, hi] = [0, 1];
  for (const [a, c] of [[-dx, p[0] - b.x0], [dx, b.x1 - p[0]], [-dy, p[1] - b.y0], [dy, b.y1 - p[1]]]) {
    if (a === 0) {
      if (c < 0) return false;
      continue;
    }
    const r = c / a;
    if (a < 0) lo = Math.max(lo, r);
    else hi = Math.min(hi, r);
    if (lo > hi) return false;
  }
  return true;
}

const grown = (b: Box, by: number): Box => ({ x0: b.x0 - by, y0: b.y0 - by, x1: b.x1 + by, y1: b.y1 + by });

/** whether a segment keeps clear of a mark by `clear` and its own half weight */
function freeOf(p: Point, q: Point, m: Mark, clear: number, weight: number): boolean {
  if ("box" in m) return !through(grown(m.box, clear + weight / 2), p, q);
  if (m.through) return true;
  const room = m.r + clear + weight / 2;
  if (m.pts.length === 1) return dist(m.pts[0], nearestOn(m.pts[0], p, q)) >= room;
  for (let i = 0; i + 1 < m.pts.length; i += 1) if (between(p, q, m.pts[i], m.pts[i + 1]) < room) return false;
  return true;
}

/** a path with its last `tail` stage units cut off, or none when it is shorter than that */
function withoutEnd(path: Point[], tail: number): Point[] | null {
  const out = path.slice();
  let rest = tail;
  while (out.length > 1) {
    const [a, b] = [out[out.length - 2], out[out.length - 1]];
    const length = dist(a, b);
    if (length > rest + TOL) {
      const k = (length - rest) / length;
      out[out.length - 1] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      return out;
    }
    rest -= length;
    out.pop();
  }
  return null;
}

/** the part of a way that is tested against what stands near it: its first and last `tail` stage units are cut off, for a way starts at an item and ends on one, and what stands under them is theirs */
function testedOf(path: Point[], tail: number): Point[] {
  const head = withoutEnd(path, tail);
  const body = head && withoutEnd([...head].reverse(), tail);
  return body ? body.reverse() : [];
}

const inside = (b: Box, p: Point): boolean => p[0] >= b.x0 - TOL && p[0] <= b.x1 + TOL && p[1] >= b.y0 - TOL && p[1] <= b.y1 + TOL;

/** the places on the marks of the target where a way may end: on the border of a box, along a line, round a point; each with the place it is nearest the wanted one */
function contactsOf(from: Point, target: Mark[]): Point[] {
  const out: Point[] = [];
  for (const m of target) {
    if ("box" in m) {
      const b = m.box;
      // the nearest place of the border to the start, then the middles of the sides and the corners
      const inBox: Point = [Math.max(b.x0, Math.min(b.x1, from[0])), Math.max(b.y0, Math.min(b.y1, from[1]))];
      const [dl, dr, db, dt] = [inBox[0] - b.x0, b.x1 - inBox[0], inBox[1] - b.y0, b.y1 - inBox[1]];
      const side = Math.min(dl, dr, db, dt);
      out.push(side === dl ? [b.x0, inBox[1]] : side === dr ? [b.x1, inBox[1]] : side === db ? [inBox[0], b.y0] : [inBox[0], b.y1]);
      const [mx, my] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
      out.push([mx, b.y0], [mx, b.y1], [b.x0, my], [b.x1, my], [b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]);
    } else if (m.pts.length === 1) {
      const [x, y] = m.pts[0];
      // the place of the ring nearest the start first
      const toward = Math.atan2(from[1] - y, from[0] - x);
      for (let k = 0; k < AROUND; k += 1) out.push([x + m.r * Math.cos(toward + (k * 2 * Math.PI) / AROUND), y + m.r * Math.sin(toward + (k * 2 * Math.PI) / AROUND)]);
    } else {
      const total = lengthOf(m.pts);
      for (const share of ALONG) {
        let rest = share * total;
        for (let i = 0; i + 1 < m.pts.length; i += 1) {
          const len = dist(m.pts[i], m.pts[i + 1]);
          if (rest <= len || i + 2 === m.pts.length) {
            const k = len > 0 ? Math.min(1, rest / len) : 0;
            out.push([m.pts[i][0] + (m.pts[i + 1][0] - m.pts[i][0]) * k, m.pts[i][1] + (m.pts[i + 1][1] - m.pts[i][1]) * k]);
            break;
          }
          rest -= len;
        }
      }
    }
  }
  return out;
}

/**
 * the shortest free way from a point to an item, or none. the ends it may take are the places of the item (`target`) in the order a chapter would
 * choose them (the middle of a line, the nearest border of a box); the ways are the straight one and two with a corner to each end, and the cheapest
 * that stays on the field and clear of every obstacle is the way
 */
export function routeOf(way: Way): Point[] | null {
  const contacts = contactsOf(way.from, way.target);
  const wanted = way.wanted;
  let best: Point[] | null = null;
  let least = Infinity;
  for (const [order, end] of contacts.entries()) {
    const paths: [Point[], number][] = [
      [[way.from, end], 0],
      [[way.from, [end[0], way.from[1]], end], CORNER_COST],
      [[way.from, [way.from[0], end[1]], end], CORNER_COST],
    ];
    // an end costs its distance from the wanted place, so the ends stay near where a chapter asked for them; without one the first end of a mark is the best
    const extra = wanted ? WANTED_COST * dist(end, wanted) : order * 1e-6;
    for (const [path, corner] of paths) {
      const cost = lengthOf(path) + corner + extra;
      if (cost >= least) continue;      if (path.length === 3 && (dist(path[0], path[1]) < TOL || dist(path[1], path[2]) < TOL)) continue;
      if (!path.every((p) => inside(way.bounds, p))) continue;
      const tested = testedOf(path, TAIL);
      const free = tested.slice(1).every((q, i) => way.obstacles.every((m) => freeOf(tested[i], q, m, way.clear, way.weight)));
      if (free) [best, least] = [path, cost];
    }
  }
  return best;
}
