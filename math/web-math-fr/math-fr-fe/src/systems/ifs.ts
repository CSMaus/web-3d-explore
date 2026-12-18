export type Map2 = { a: number; b: number; c: number; d: number; e: number; f: number; p: number };

export const IFS_PRESETS: Record<string, Map2[]> = {
  "Barnsley fern": [
    { a: 0, b: 0, c: 0, d: 0.16, e: 0, f: 0, p: 0.01 },
    { a: 0.85, b: 0.04, c: -0.04, d: 0.85, e: 0, f: 1.6, p: 0.85 },
    { a: 0.2, b: -0.26, c: 0.23, d: 0.22, e: 0, f: 1.6, p: 0.07 },
    { a: -0.15, b: 0.28, c: 0.26, d: 0.24, e: 0, f: 0.44, p: 0.07 },
  ],
  "Barnsley tree": [
    { a: 0, b: 0, c: 0, d: 0.5, e: 0, f: 0, p: 0.05 },
    { a: 0.1, b: 0, c: 0, d: 0.1, e: 0, f: 0.2, p: 0.15 },
    { a: 0.42, b: -0.42, c: 0.42, d: 0.42, e: 0, f: 0.2, p: 0.4 },
    { a: 0.42, b: 0.42, c: -0.42, d: 0.42, e: 0, f: 0.2, p: 0.4 },
  ],
  "Sierpinski triangle": [
    { a: 0.5, b: 0, c: 0, d: 0.5, e: 0, f: 0, p: 1 / 3 },
    { a: 0.5, b: 0, c: 0, d: 0.5, e: 0.5, f: 0, p: 1 / 3 },
    { a: 0.5, b: 0, c: 0, d: 0.5, e: 0.25, f: 0.433, p: 1 / 3 },
  ],
  "Heighway dragon": [
    { a: 0.5, b: -0.5, c: 0.5, d: 0.5, e: 0, f: 0, p: 0.5 },
    { a: -0.5, b: -0.5, c: 0.5, d: -0.5, e: 1, f: 0, p: 0.5 },
  ],
  "Levy C curve": [
    { a: 0.5, b: 0.5, c: -0.5, d: 0.5, e: 0, f: 0, p: 0.5 },
    { a: 0.5, b: -0.5, c: 0.5, d: 0.5, e: 0.5, f: -0.5, p: 0.5 },
  ],
};

export const KEYS = ["a", "b", "c", "d", "e", "f"] as const;
export const LIMITS: Record<string, number> = { a: 1.5, b: 1.5, c: 1.5, d: 1.5, e: 6, f: 12 };

export function contraction(m: Map2) {
  const t = m.a * m.a + m.b * m.b + m.c * m.c + m.d * m.d;
  const det = m.a * m.d - m.b * m.c;
  const root = Math.sqrt(Math.max(t * t - 4 * det * det, 0));
  return Math.sqrt(Math.max((t + root) / 2, 0));
}

export type Run = {
  xs: Float64Array;
  ys: Float64Array;
  who: Uint8Array;
  tag: Uint8Array;
  kept: number;
  escaped: boolean;
};

export function carrierOf(maps: Map2[]) {
  let best = 0;
  for (let i = 1; i < maps.length; i++) {
    if (contraction(maps[i]) > contraction(maps[best])) best = i;
  }
  return best;
}

export type RunOpts = { points: number; startx: number; starty: number; drop: number };

export function runGame(maps: Map2[], opt: RunOpts): Run {
  const total = opt.points;
  const weights = maps.map((m) => Math.max(m.p, 0));
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const cuts: number[] = [];
  let acc = 0;
  for (const w of weights) {
    acc += w / sum;
    cuts.push(acc);
  }
  const carrier = carrierOf(maps);
  let x = opt.startx;
  let y = opt.starty;
  const xs = new Float64Array(total);
  const ys = new Float64Array(total);
  const who = new Uint8Array(total);
  const tag = new Uint8Array(total);
  let mark = carrier;
  let kept = 0;
  let escaped = false;
  for (let i = 0; i < total + opt.drop; i++) {
    const r = Math.random();
    let k = 0;
    while (k < cuts.length - 1 && r > cuts[k]) k++;
    const m = maps[k];
    const nx = m.a * x + m.b * y + m.e;
    const ny = m.c * x + m.d * y + m.f;
    x = nx;
    y = ny;
    if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 1e6 || Math.abs(y) > 1e6) {
      escaped = true;
      break;
    }
    if (k !== carrier) mark = k;
    if (i >= opt.drop) {
      xs[kept] = x;
      ys[kept] = y;
      who[kept] = k;
      tag[kept] = mark;
      kept++;
    }
  }
  return { xs, ys, who, tag, kept, escaped };
}

export type DimOpts = { least?: number; cuts?: number[] };

export function boxDim(xs: Float64Array, ys: Float64Array, kept: number, opt: DimOpts = {}) {
  const least = opt.least ?? 500;
  const cuts = opt.cuts ?? [8, 16, 32, 64, 128];
  if (kept < least) return null;
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < kept; i++) {
    if (xs[i] < x0) x0 = xs[i];
    if (xs[i] > x1) x1 = xs[i];
    if (ys[i] < y0) y0 = ys[i];
    if (ys[i] > y1) y1 = ys[i];
  }
  const span = Math.max(x1 - x0, y1 - y0);
  if (!(span > 0)) return null;
  const pairs: [number, number][] = [];
  for (const n of cuts) {
    const s = span / n;
    const seen = new Set<string>();
    for (let i = 0; i < kept; i++) {
      seen.add(`${Math.floor((xs[i] - x0) / s)},${Math.floor((ys[i] - y0) / s)}`);
    }
    pairs.push([Math.log(s), Math.log(seen.size)]);
  }
  const n = pairs.length;
  const mx = pairs.reduce((a, p) => a + p[0], 0) / n;
  const my = pairs.reduce((a, p) => a + p[1], 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pairs) {
    num += (p[0] - mx) * (p[1] - my);
    den += (p[0] - mx) ** 2;
  }
  return den === 0 ? null : -num / den;
}

// --- the maths of the story of the page (chapter 3): maps as plain affine maps, a game of chance with a seed, the pieces a figure is cut into ---

/** the six numbers of a map: (x, y) goes to (a x + b y + e, c x + d y + f) */
export type Affine = Pick<Map2, "a" | "b" | "c" | "d" | "e" | "f">;

export const IDENTITY: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

/** the number of points of the finished fern, and how many first points of a game are not drawn */
export const FERN_POINTS = 90000;
export const FIRST_DROPPED = 20;
/** the corners of the Sierpinski triangle the three maps of the preset lead to */
export const TRIANGLE: [number, number][] = [[0, 0], [1, 0], [0.5, 0.866]];
/** the three maps of the Sierpinski triangle and the four of the fern, as the preset gives them */
export const SIERPINSKI = IFS_PRESETS["Sierpinski triangle"];
export const FERN = IFS_PRESETS["Barnsley fern"];

/** the image of a point under a map */
export const applyAffine = (m: Affine, [x, y]: [number, number]): [number, number] => [m.a * x + m.b * y + m.e, m.c * x + m.d * y + m.f];

/** the map that does `inner` first and `outer` after it */
export const composeAffine = (outer: Affine, inner: Affine): Affine => ({
  a: outer.a * inner.a + outer.b * inner.c,
  b: outer.a * inner.b + outer.b * inner.d,
  c: outer.c * inner.a + outer.d * inner.c,
  d: outer.c * inner.b + outer.d * inner.d,
  e: outer.a * inner.e + outer.b * inner.f + outer.e,
  f: outer.c * inner.e + outer.d * inner.f + outer.f,
});

/** the map a share `t` of the way from one map to another, number by number: the picture of a map being applied */
export const lerpAffine = (from: Affine, to: Affine, t: number): Affine => ({
  a: from.a + (to.a - from.a) * t,
  b: from.b + (to.b - from.b) * t,
  c: from.c + (to.c - from.c) * t,
  d: from.d + (to.d - from.d) * t,
  e: from.e + (to.e - from.e) * t,
  f: from.f + (to.f - from.f) * t,
});

/**
 * the maps that cut a figure into the pieces of a level: the level 0 is the figure itself, and each piece of level k gives, for each map in turn, one of level k + 1
 * (the piece with the map applied to it), so the piece `i * maps.length + m` is the child of the piece `i`. there are maps.length ** level pieces
 */
export function pieceMaps(maps: readonly Affine[], level: number): Affine[] {
  let pieces: Affine[] = [IDENTITY];
  for (let k = 0; k < level; k += 1) pieces = pieces.flatMap((piece) => maps.map((m) => composeAffine(m, piece)));
  return pieces;
}

/** a random source that is the same at every opening of the page for the same seed (mulberry32) */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** the throw of a die with these chances: the number of the map the roll `r`, from 0 to 1, picks */
export function pickMap(maps: readonly Map2[], r: number): number {
  const sum = maps.reduce((a, m) => a + Math.max(m.p, 0), 0) || 1;
  let acc = 0;
  for (let k = 0; k < maps.length - 1; k += 1) {
    acc += Math.max(maps[k].p, 0) / sum;
    if (r <= acc) return k;
  }
  return maps.length - 1;
}

/** the game of chance with a seed: `xs[i]` is the place after the throw `i`, and `xs[0]` the start; `who[i]` is the map thrown at `i` and `before[i]` the map thrown before it (255 where there is none) */
export type Played = { xs: Float64Array; ys: Float64Array; who: Uint8Array; before: Uint8Array; escaped: boolean };

export const NONE = 255;

export function playGame(maps: readonly Map2[], o: { throws: number; seed: number; startx: number; starty: number; equal?: boolean }): Played {
  const own = o.equal ? maps.map((m) => ({ ...m, p: 1 })) : maps;
  const roll = seeded(o.seed);
  const n = o.throws + 1;
  const [xs, ys, who, before] = [new Float64Array(n), new Float64Array(n), new Uint8Array(n).fill(NONE), new Uint8Array(n).fill(NONE)];
  [xs[0], ys[0]] = [o.startx, o.starty];
  let escaped = false;
  for (let i = 1; i < n; i += 1) {
    const k = pickMap(own, roll());
    [xs[i], ys[i]] = applyAffine(own[k], [xs[i - 1], ys[i - 1]]);
    who[i] = k;
    before[i] = who[i - 1];
    if (!isFinite(xs[i]) || !isFinite(ys[i]) || Math.abs(xs[i]) > 1e6 || Math.abs(ys[i]) > 1e6) {
      escaped = true;
      break;
    }
  }
  return { xs, ys, who, before, escaped };
}

/** the distance between two points and between their images under a map, again and again: `n + 1` distances, the first the start */
export function distancesUnder(m: Affine, p: [number, number], q: [number, number], n: number): number[] {
  const out = [Math.hypot(p[0] - q[0], p[1] - q[1])];
  let [a, b] = [p, q];
  for (let k = 0; k < n; k += 1) {
    [a, b] = [applyAffine(m, a), applyAffine(m, b)];
    out.push(Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  return out;
}

/** the share of the throws of a played game, from the throw `from` on, that are each map */
export function sharesOf(played: Played, maps: number, from = 1): number[] {
  const tally = new Array<number>(maps).fill(0);
  for (let i = from; i < played.who.length; i += 1) tally[played.who[i]] += 1;
  const total = tally.reduce((a, b) => a + b, 0) || 1;
  return tally.map((t) => t / total);
}
