/**
 * The ring shelter of age 1: a many-sided lodge about its fire. Low woven walls that lean in, a wide roof of pale birch
 * bark in two steps held down by dark poles, a rimmed smoke hole over the fire of the head. One section all along. Pure.
 */
import { bent, box, cyl, DOORS, facet, jar, logs, longBody, longRibs, onRun, type Primitive, type Profile, Q, quartersOf, type Rng, rock, rod, runsOf, stump, type Vec3 } from "./shapes.ts";

/** Facets of a corner: fewer than the round huts, the lodge has edges. */
const SIDES = 2;
const WALL: Profile = [[0.95, 0], [0.84, 0.6]];
/** The roof: two rows of bark over each other, then the flat top. */
const LOW: Profile = [[1.04, 0.5], [1.06, 0.57], [0.6, 0.98]], HIGH: Profile = [[0.68, 0.98], [0.7, 1.05], [0.26, 1.3], [0.02, 1.34]];

/** Withies that run level round the house at radius r. */
function level(cell: number, r: number, z: number, thick: number, role: string, sides: number): Primitive[] {
  const runs = runsOf(cell);
  if (!runs.length) {
    const [q] = quartersOf(cell);
    return bent(Array.from({ length: sides + 1 }, (_, i): Vec3 => [q.c[0] + r * Math.cos(q.from + (i * Q) / sides), q.c[1] + r * Math.sin(q.from + (i * Q) / sides), z]), thick, thick, role);
  }
  return runs.map((run) => rod([...onRun(run, -0.5, r), z] as Vec3, [...onRun(run, cell === 7 ? 0.5 - r : 0.5, r), z] as Vec3, thick, thick, role, 6));
}

export function ringShelter(cell: number, rng: Rng): Primitive[] {
  const pale = ["birch", "birchC", "birchB"];
  const out: Primitive[] = [
    ...longBody(cell, [[1.04, 0], [1.02, 0.014]], SIDES * 2, () => "sand"),
    ...longBody(cell, WALL, SIDES * 4, (i) => i % 2 ? "wattle" : "wattleB"),
    ...level(cell, 0.93, 0.2, 0.024, "barkB", SIDES * 4), ...level(cell, 0.9, 0.38, 0.024, "barkB", SIDES * 4),
    ...longBody(cell, LOW, SIDES * 2, (i, k) => k ? pale[(i * 2 + cell) % 3] : "birchD"),
    ...longBody(cell, HIGH, SIDES, (i, k) => k ? pale[(i + cell + 1) % 3] : "birchD"),
    // the poles that hold the bark, on every edge, and the lath across them
    ...longRibs(cell, [0, 0.5, 1], [[1.06, 0.57], [0.6, 0.98]], 0.025, 0.03, 0.026, "bark"),
    ...longRibs(cell, [0, 0.5, 1], [[0.7, 1.05], [0.26, 1.3]], 0.025, 0.028, 0.024, "bark"),
    ...level(cell, 0.83, 0.79, 0.022, "barkB", SIDES * 2),
  ];
  // the ridge of a long house: a beam
  if (cell === 4 || cell === 5) out.push(rod([-0.5, 0.47, 1.36], [0.5, 0.47, 1.36], 0.035, 0.035, "bark", 6));
  if (cell === 7) out.push(rod([-0.5, 0.47, 1.36], [0.47, 0.47, 1.36], 0.035, 0.035, "bark", 6), rod([0.47, -0.5, 1.36], [0.47, 0.47, 1.36], 0.035, 0.035, "bark", 6));
  if (DOORS.includes(cell)) out.push(...porch());
  if (cell === 0) out.push(...crown(0.5, 0.5), ...jar(-0.4, -0.4, 1.1), rock("stone", -0.22, -0.46, 0.05, 0.08, 0.07, 0.07, rng, 0.14, 1));
  if (cell === 2) out.push(...logs(-0.36, -0.38, 2));
  if (cell === 3) out.push(...stump(0.4, -0.4));
  if (cell === 6) out.push(rock("stoneB", -0.38, -0.38, 0.08, 0.13, 0.12, 0.12, rng, 0.14, 1));
  return out;
}
/** The way in: a flat roof of bark that leans on the house, two posts with horns, a painted hide pulled aside. */
function porch(): Primitive[] {
  const slope = (1.02 - 0.7) / 0.6, top = 0.7 + 0.56 * slope;
  const out: Primitive[] = [
    box("wattle", 0.5, 0.42, 0.68, 0, -0.24, 0), box("dark", 0.33, 0.03, 0.58, 0, -0.455, 0), box("ochre", 0.11, 0.03, 0.56, 0.12, -0.475, 0.02),
    ...[-1, 0, 1].map((i): Primitive => ({ shape: "hull", role: i ? "birch" : "birchC", planes: [[0, -slope, 1, top + 0.02 * (i ? 0 : 1)], [0, slope, -1, -(top - 0.08)], [-1, 0, 0, 0.115 - i * 0.23], [1, 0, 0, 0.115 + i * 0.23], [0, -1, 0, 0.56], [0, 1, 0, 0.1]] })),
    rod([-0.38, -0.5, 0.67], [0.38, -0.5, 0.67], 0.034, 0.034, "bark", 6),
  ];
  for (const s of [-1, 1]) out.push(rod([s * 0.27, -0.49, 0], [s * 0.27, -0.49, 0.82], 0.042, 0.036, "bark", 7), ...bent([[s * 0.27, -0.49, 0.8], [s * 0.38, -0.49, 0.9], [s * 0.39, -0.49, 1.06]], 0.036, 0.01, "bone"));
  return out;
}
/** The smoke hole over the fire: a collar of stakes and rope on the roof, the glow inside, great crossed poles. */
function crown(x: number, y: number): Primitive[] {
  const out: Primitive[] = [], n = 12, at = (a: number, r: number, z: number): Vec3 => [x + r * Math.cos(a), y + r * Math.sin(a), z];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Q * 4, w = (Q * 4) / n;
    // a ring, not a drum: each piece stops at its inner face
    const m = a + w / 2, inner = 0.23 * Math.cos(w / 2);
    out.push(facet(i % 2 ? "bark" : "barkB", [x, y], a, a + w, [0.34, 1.2], [0.3, 1.54], [[-Math.cos(m), -Math.sin(m), 0, -(inner + x * Math.cos(m) + y * Math.sin(m))]]));
    out.push(rod(at(a, 0.325, 1.44), at(a + w, 0.325, 1.44), 0.024, 0.024, "rope", 5));
  }
  out.push(cyl("glow", 0.24, 0.05, x, y, 1.36, 12), cyl("fire", 0.13, 0.2, x, y, 1.4, 7, 0.01), cyl("flame", 0.07, 0.15, x + 0.04, y - 0.05, 1.4, 6, 0.005));
  // four poles that stand on the roof outside the collar and cross high over it
  for (let i = 0; i < 4; i++) { const a = i * Q + 0.5; out.push(rod(at(a, 0.42, 1.14), at(a + 2 * Q, 0.13, 2.22 + (i % 2) * 0.06), 0.042, 0.026, "bark", 6)); }
  out.push(cyl("rope", 0.075, 0.1, x, y, 1.94, 8));
  return out;
}
