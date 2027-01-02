/**
 * What makes a drawn land look as nature made it (lands.ts, `shape.natural`): every place is read a little aside,
 * so no line stays straight, mountains are massifs of uneven forms and sizes, and islands differ from each other.
 * Its own small noise, so it only needs the numbers of the seed. Pure.
 */
export function dot(i: number, j: number, salt: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A smooth noise in [0, 1): one lump every unit. */
export function lumps(x: number, y: number, salt: number): number {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const top = dot(i, j, salt) * (1 - u) + dot(i + 1, j, salt) * u, low = dot(i, j + 1, salt) * (1 - u) + dot(i + 1, j + 1, salt) * u;
  return top * (1 - v) + low * v;
}

/** Three sizes of lumps, turned against each other so no grid shows. */
export function rough(x: number, y: number, salt: number): number {
  return lumps(x, y, salt) * 0.6 + lumps((x * 0.8 - y * 0.6) * 2.3, (x * 0.6 + y * 0.8) * 2.3, salt + 1) * 0.27 +
    lumps((x * 0.6 + y * 0.8) * 5.1, (y * 0.6 - x * 0.8) * 5.1, salt + 2) * 0.13;
}

/** Where to read the ground for (x, y): long bends and small ones, at most some 30 tiles aside. */
export function aside(x: number, y: number, salt: number): [number, number] {
  return [
    x + (rough(x / 60, y / 60, salt + 10) - 0.5) * 52 + (rough(x / 13, y / 13, salt + 20) - 0.5) * 9,
    y + (rough(x / 60, y / 60, salt + 30) - 0.5) * 52 + (rough(x / 13, y / 13, salt + 40) - 0.5) * 9,
  ];
}

/** How much the ground rises for the massifs at (x, y), 0 to 1: some wide, some small, valleys between. */
export function massifs(x: number, y: number, salt: number): number {
  const big = rough(x / 105, y / 105, salt + 50), crest = 1 - Math.abs(2 * rough(x / 48, y / 48, salt + 60) - 1);
  return Math.max(0, Math.min(1, (big - 0.4) * 3.4)) * (0.45 + 0.55 * crest * crest);
}

export interface Islet {
  x: number;
  y: number;
  r: number;
  /** Longer one way than the other. */
  long: number;
  turn: number;
}

/** The islands round the one of the start (radius `start`): 5 to 7, each its own size and form. */
export function islets(start: number, salt: number): Islet[] {
  const n = 5 + Math.floor(dot(1, 2, salt) * 3);
  return Array.from({ length: n }, (_, k) => {
    const at = (k + dot(k, 3, salt) * 0.6) * 2 * Math.PI / n, r = 22 + dot(k, 5, salt) ** 2 * 80;
    const far = start + 55 + r + dot(k, 7, salt) * 70;
    return { x: far * Math.cos(at), y: far * Math.sin(at), r, long: 1 + dot(k, 9, salt) * 1.3, turn: dot(k, 11, salt) * Math.PI };
  });
}

/** How far inside an islet (x, y) is (tiles), negative: outside, with a ragged shore. */
export function inside(i: Islet, x: number, y: number, salt: number): number {
  const cos = Math.cos(i.turn), sin = Math.sin(i.turn), dx = x - i.x, dy = y - i.y;
  const a = (dx * cos + dy * sin) / i.long, b = dy * cos - dx * sin;
  return i.r - Math.hypot(a, b) + (rough(x / 24, y / 24, salt + 70) - 0.5) * 36;
}
