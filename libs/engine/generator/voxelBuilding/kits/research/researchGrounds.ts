/** Research buildings: the paving with its ragged edge, and the trees. No fence. Pure. */
import { box, flat, type Model, type Primitive, rock, rod, type Rng, slabOf } from "./researchTools.ts";

/** The open sides of each shape of paving, as in building/grow/research/researchTiles.ts, and the letters of its looks. */
const SHAPES: Record<string, number[]> = { In: [0, 1, 2, 3], Wall: [0, 1, 3], Corner: [0, 1], Line: [0, 2], End: [0], Single: [] }, LOOKS = ["A", "B", "C"];
/** How far the paving stops before the side of a tile, where the grass begins. */
const EDGE = 0.1;

/** A tile of paving: earth, wooden blocks and flags, pale flags, marble; toward the grass its edge wavers and stones are missing. */
function ground(age: number, open: number[], v: number, rng: Rng): Primitive[] {
  const shut = (d: number) => !open.includes(d), out: Primitive[] = [], lim = [0, 1, 2, 3].map((d) => shut(d) ? 0.5 - EDGE : 0.5);
  // the bed, clockwise from the north west corner; its ends meet those of the next tiles
  const corner: [number, number][] = [[-lim[3], -lim[0]], [lim[1], -lim[0]], [lim[1], lim[2]], [-lim[3], lim[2]]], bed: [number, number][] = [];
  for (let d = 0; d < 4; d++) {
    const [a, b] = [corner[d], corner[(d + 1) % 4]], [nx, ny] = [[0, 1], [-1, 0], [0, -1], [1, 0]][d];
    if (!(shut(d) && shut((d + 3) % 4))) bed.push(a);
    if (shut(d)) for (const t of [0.14, 0.32, 0.5, 0.68, 0.86]) { const w = (rng() - 0.45) * 0.13; bed.push([a[0] + (b[0] - a[0]) * t + nx * w, a[1] + (b[1] - a[1]) * t + ny * w]); }
  }
  out.push(slabOf(["earth1", "soil^0.6", "limeD", "marbleD"][age - 1], bed, 0, 0.012));
  if (age === 1) for (let i = 0; i < 6; i++) out.push(flat(["earth1B", "earth1C"][i % 2], 0.06 + rng() * 0.09, 0.012, 0.003, 7, rng() * 0.6 - 0.3, rng() * 0.6 - 0.3));
  else {
    const n = [0, 0, 3, 4, 3][age], w = 1 / n, roles = [[], [], ["flag2", "flag2B", "flag2C"], ["limeB", "limeC", "limeB"], ["pave4", "pave4C", "pave4B"]][age];
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const rim = [j === 0, i === n - 1, j === n - 1, i === 0].filter((e, d) => e && shut(d)).length;
        if (rim && rng() < 0.3 * rim) continue;
        const s = w - 0.03 - (rim ? rng() * 0.07 : 0), x = (i + 0.5) * w - 0.5, y = (j + 0.5) * w - 0.5, pull = rim ? 0.05 : 0;
        out.push(box(roles[(i * 2 + j * 3 + v + ((i * j) % 2)) % 3], s, s, 0.012, x - Math.sign(x) * pull, y - Math.sign(y) * pull, 0.01, rim ? (rng() - 0.5) * 0.35 : 0));
      }
    }
  }
  // the grass comes in
  for (const d of [0, 1, 2, 3].filter(shut)) {
    for (let i = 0; i < 2; i++) {
      const t = rng() * 0.8 - 0.4, [x, y] = [[t, -0.4], [0.4, t], [t, 0.4], [-0.4, t]][d];
      if (rng() < 0.6) out.push(rock(i ? "leafC" : "leaf", x, y, 0.02, 0.05, 0.05, 0.05, rng, 0.25, 0));
      else if (age === 1) out.push(rock("stone1", x, y, 0.02, 0.05, 0.045, 0.035, rng, 0.2, 0));
    }
  }
  return out;
}
export const groundModel = (age: number): Model => ({ w: 1, d: 1, parts: Object.fromEntries(Object.entries(SHAPES).flatMap(([shape, open]) => LOOKS.map((l, v) => [`${shape}${l}`, (r: Rng) => ground(age, open, v, r)]))) });

/** Trees of the grass inside the fence, the same for every age: a round one, a tall one, a young one in blossom. */
export const TREES: Record<string, (rng: Rng) => Primitive[]> = {
  A: (r) => [rod([0, 0, 0], [0.03, 0, 0.8], 0.07, 0.05, "bark", 7), ...[[0, 0, 1.05, 0.42], [-0.2, 0.1, 0.88, 0.28], [0.2, -0.08, 0.9, 0.3], [0.04, 0.05, 1.34, 0.28]].map(([x, y, z, s], i) => rock(i % 2 ? "leafB" : "leaf", x, y, z, s, s, s * 0.85, r, 0.14, 1))],
  B: (r) => [rod([0, 0, 0], [0, 0, 0.4], 0.05, 0.04, "bark", 7), ...[[0.55, 0.2], [0.95, 0.23], [1.35, 0.19], [1.7, 0.12]].map(([z, s], i) => rock(i % 2 ? "hedgeB" : "hedge", 0, 0, z, s, s, 0.32, r, 0.12, 1))],
  C: (r) => [rod([0, 0, 0], [-0.03, 0, 0.6], 0.045, 0.035, "barkB", 6), ...[[0, 0, 0.8, 0.3], [0.16, 0.08, 0.68, 0.2], [-0.12, -0.06, 0.98, 0.2]].map(([x, y, z, s], i) => rock(i % 2 ? "ivory" : "leafC", x, y, z, s, s, s * 0.8, r, 0.16, 1))],
};
