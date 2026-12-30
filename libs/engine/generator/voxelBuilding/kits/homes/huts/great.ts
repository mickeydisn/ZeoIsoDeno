/**
 * The great huts two tiles wide of age 1: thatch over mud walls, the mound of earth, the dome of mammoth bones. The last
 * two have one section all along, so they may share a house. Pure.
 */
import { basket, bent, box, DOORS, foot, groundOf, jar, logs, longBody, longFoot, longRibs, type Primitive, type Profile, quarterBody, type Quarter, quartersOf, rack, type Rng, rock, rod, runsOf, stump, type Vec3 } from "./shapes.ts";

const pickOf = (roles: string[], q: Quarter, i: number, k: number) => roles[Math.floor(q.from * 3 + i * 5 + k * 3 + q.c[1] * 2) % roles.length];
/** What stands in the free corner outside the round: (-, -) for cells 0, 2, 6; (+, -) for 3; the middle of a straight wall. */
const yard = (cell: number, a: () => Primitive[], b: () => Primitive[], c: () => Primitive[], d: () => Primitive[]): Primitive[] => cell === 0 ? a() : cell === 2 ? b() : cell === 3 ? c() : cell === 6 ? d() : [];

// ---------- thatch ----------

/** Four thick layers of straw; the knot at the top is part of the round. */
const THATCH: Profile[] = [
  [[1.0, 0.5], [1.04, 0.56], [0.74, 0.96]], [[0.8, 0.86], [0.83, 0.92], [0.5, 1.3]], [[0.56, 1.2], [0.59, 1.26], [0.27, 1.62]], [[0.32, 1.54], [0.34, 1.6], [0.09, 1.92]],
];
const KNOT: Profile = [[0.09, 1.86], [0.1, 1.94], [0.17, 2.12], [0.02, 2.15]];

export function thatchHut(cell: number, rng: Rng): Primitive[] {
  const out = groundOf(cell);
  for (const q of quartersOf(cell)) {
    out.push(...quarterBody(q, [[0.84, 0], [0.82, 0.62]], (i, k) => pickOf(["mud", "mudB", "mudC"], q, i, k)));
    THATCH.forEach((layer, n) => out.push(...quarterBody(q, layer, (i, k) => k ? pickOf(["straw", "strawB", "straw", "strawC"], q, i, n) : "strawD")));
    out.push(...quarterBody(q, KNOT, (_, k) => k ? "strawC" : "rope"));
    out.push(...foot(q, 0.85, 4, (x, y, i) => [rod([x, y, 0], [x, y, 0.6], 0.032, 0.03, i % 2 ? "bark" : "barkB", 6)]));
  }
  if (DOORS.includes(cell)) out.push(...thatchDoor());
  if (cell === 4) out.push(...(rng() < 0.5 ? stump(0, -0.4) : jar(0, -0.41, 1.1)));
  out.push(...yard(cell, () => [...jar(-0.36, -0.36, 1.5), ...jar(-0.18, -0.44, 1), ...basket(-0.44, -0.14, "berry", 0.9)], () => logs(-0.34, -0.33), () => [...basket(0.36, -0.36, "strawC", 1.4), ...stump(0.2, -0.42)], () => rack(-0.3, -0.36, "fish", rng)));
  // a bird of straw on the great hut of the house
  if (cell === 0) out.push(...bird(0.5, 0.5, 2.1));
  return out;
}
function thatchDoor(): Primitive[] {
  const out: Primitive[] = [box("mudB", 0.5, 0.42, 0.66, 0, -0.24, 0), box("dark", 0.31, 0.03, 0.58, 0, -0.455, 0), box("hideB", 0.1, 0.03, 0.54, -0.12, -0.475, 0.03)];
  for (const s of [-1, 1]) out.push(rod([s * 0.21, -0.48, 0], [s * 0.2, -0.48, 0.68], 0.036, 0.032, "bark", 6));
  // a little roof of straw over the way in
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) out.push(gableSide(s, i ? "straw" : "strawD", 0.36 + (i ? -0.03 : 0), 0.6 + i * 0.05, 0.98 + i * 0.05, -0.54, 0.05));
  return [...out, rod([0, -0.55, 1.02], [0, 0, 1.02], 0.045, 0.045, "strawB", 6), rod([-0.26, -0.5, 0.68], [0.26, -0.5, 0.68], 0.03, 0.03, "barkB", 6)];
}
/** One slope of a small roof whose ridge runs along y. */
const gableSide = (s: number, role: string, half: number, low: number, high: number, y0: number, y1: number): Primitive => {
  const k = (high - low) / half;
  return { shape: "hull", role, planes: [[s * k, 0, 1, high], [-s * k, 0, -1, -(high - 0.09)], [-s, 0, 0, 0], [s, 0, 0, half], [0, -1, 0, -y0], [0, 1, 0, y1]] };
};
function bird(x: number, y: number, z: number): Primitive[] {
  const at = (u: number, h: number): Vec3 => [x + u, y, z + h];
  return [rod(at(0, 0), at(0, 0.22), 0.026, 0.022, "bark", 6), rod(at(-0.12, 0.26), at(0.1, 0.32), 0.05, 0.095, "strawC", 7), rod(at(0.1, 0.32), at(0.16, 0.34), 0.095, 0.03, "strawC", 7), rod(at(0.13, 0.35), at(0.2, 0.52), 0.045, 0.035, "straw", 6), rod(at(0.2, 0.52), at(0.34, 0.49), 0.04, 0.008, "ochre", 6), ...[-1, 0, 1].map((i) => rod(at(-0.1, 0.27), at(-0.32, 0.36 + i * 0.09), 0.03, 0.02, i ? "strawB" : "straw", 5))];
}

// ---------- the round of the mound and of the bone dome ----------

const R = 0.97, H = 1.12;
const DOME: Profile = [...[0, 0.26, 0.54, 0.82, 1.1, 1.34].map((f) => [R * Math.cos(f), H * Math.sin(f)] as const), [0.02, H]];

/** A low mound of turf over a dug floor: stones at its foot, a way in between two walls of stone, a smoke hole. */
const longGround = (cell: number): Primitive[] => longBody(cell, [[1.03, 0], [1.0, 0.014]], 4, (i) => i % 3 ? "sand" : "sandB");

export function earthHut(cell: number, rng: Rng): Primitive[] {
  const out = [...longGround(cell), ...longBody(cell, DOME, 4, (i, k) => k ? ["turf", "turfB", "turf", "turfC"][(i * 3 + k * 5 + cell) % 4] : ["soil", "soilB"][(i + cell) % 2])];
  out.push(...longFoot(cell, 0.955, 7, (x, y, i) => [rock(["stone", "stoneB", "stoneC"][i % 3], x, y, 0.08, 0.085, 0.075, 0.1 + (i % 2) * 0.035, rng, 0.16, 0)]));
  // tufts and flowers on the turf
  for (const [r, z, n] of [[0.86, 0.55, 3], [0.6, 0.91, 2]]) out.push(...longFoot(cell, r, n, (x, y, i, a) => [0, 1, 2].map((j) => rod([x, y, z - 0.03], [x + 0.07 * Math.cos(a + (j - 1) * 1.1), y + 0.07 * Math.sin(a + (j - 1) * 1.1), z + 0.11], 0.022, 0.004, j % 2 ? "turfC" : "turfB", 4)).concat(i % 2 ? [] : [rock("flower", x + 0.05 * Math.cos(a + 2), y + 0.05 * Math.sin(a + 2), z + 0.05, 0.028, 0.028, 0.025, rng, 0, 0)])));
  if (DOORS.includes(cell)) out.push(...earthDoor(rng));
  if (cell === 4) out.push(rock("stone", 0.02, -0.4, 0.07, 0.13, 0.09, 0.1, rng, 0.14, 1));
  out.push(...yard(cell, () => [rock("stoneC", -0.34, -0.34, 0.16, 0.13, 0.11, 0.24, rng, 0.12, 1), rock("stoneB", -0.14, -0.43, 0.07, 0.09, 0.07, 0.09, rng, 0.14, 1)], () => [...basket(-0.36, -0.34, "berry", 1.3), ...stump(-0.18, -0.42)], () => logs(0.33, -0.34), () => [rock("turfC", -0.34, -0.34, 0.1, 0.13, 0.12, 0.14, rng, 0.2, 1), rock("berry", -0.28, -0.42, 0.14, 0.03, 0.03, 0.03, rng, 0, 0)]));
  // the tree that grows on the roof, by the smoke hole
  if (cell === 0) out.push(...tree(0.5, 0.5, H - 0.08, rng));
  return out;
}
const tree = (x: number, y: number, z: number, rng: Rng): Primitive[] => [
  ...bent([[x, y, z], [x - 0.03, y + 0.03, z + 0.24], [x + 0.03, y - 0.03, z + 0.46]], 0.055, 0.03, "bark"), rod([x - 0.02, y + 0.02, z + 0.26], [x - 0.15, y + 0.15, z + 0.42], 0.028, 0.018, "bark", 5),
  rock("leaf", x + 0.03, y - 0.03, z + 0.62, 0.22, 0.22, 0.19, rng, 0.16, 1), rock("leafB", x - 0.16, y + 0.16, z + 0.48, 0.14, 0.14, 0.12, rng, 0.16, 1), rock("leafC", x + 0.13, y - 0.13, z + 0.52, 0.12, 0.12, 0.1, rng, 0.16, 1),
  ...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "stone" : "stoneB", x + 0.13 * Math.cos(i * 1.26), y + 0.13 * Math.sin(i * 1.26), z + 0.06, 0.07, 0.06, 0.05, rng, 0.14, 0)),
];
function earthDoor(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("soilB", 0.62, 0.5, 0.6, 0, -0.2, 0), box("turf", 0.7, 0.5, 0.08, 0, -0.21, 0.66), box("turfB", 0.6, 0.44, 0.05, 0, -0.2, 0.74), box("dark", 0.32, 0.03, 0.54, 0, -0.46, 0)];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out.push(rock(["stone", "stoneC", "stoneB"][(i + (s > 0 ? 1 : 0)) % 3], s * 0.255, -0.44, 0.08 + i * 0.155, 0.1, 0.085, 0.085, rng, 0.1, 1));
  return [...out, rod([-0.38, -0.48, 0.64], [0.38, -0.48, 0.64], 0.055, 0.05, "bark", 8), rod([-0.39, -0.48, 0.64], [0.39, -0.48, 0.64], 0.04, 0.036, "cut", 8)];
}

/** Dark hides over an arch of bones: ribs from the foot to the top, jaws round the foot, the tusks at the door. */
export function mammothHut(cell: number, rng: Rng): Primitive[] {
  const out = [...longGround(cell), ...longBody(cell, DOME, 4, (i, k) => ["furB", "fur", "furC", "fur"][(i * 3 + (k >> 1) * 5 + cell) % 4])];
  // the ribs stand off the hides, thick at the foot; at the ends they stop below the smoke hole, on a long house they go over it
  out.push(...longRibs(cell, [0.25, 0.75], runsOf(cell).length ? DOME : DOME.slice(0, 6), 0.035, 0.05, 0.026, "bone"));
  out.push(...longFoot(cell, 0.965, 6, (x, y, i, a) => i % 2 ? [rock("stone", x, y, 0.05, 0.08, 0.065, 0.07, rng, 0.16, 0)] : [rod([x, y, 0], [x + 0.03 * Math.cos(a), y + 0.03 * Math.sin(a), 0.2], 0.045, 0.034, "boneB", 6), rock("bone", x + 0.03 * Math.cos(a), y + 0.03 * Math.sin(a), 0.22, 0.062, 0.062, 0.045, rng, 0.08, 1)]));
  if (DOORS.includes(cell)) {
    out.push(box("furB", 0.44, 0.42, 0.62, 0, -0.23, 0), box("dark", 0.32, 0.03, 0.56, 0, -0.45, 0), box("hide", 0.12, 0.03, 0.5, 0.11, -0.47, 0.05));
    for (const s of [-1, 1]) out.push(...bent([[s * 0.24, -0.47, 0], [s * 0.36, -0.49, 0.36], [s * 0.3, -0.5, 0.72], [s * 0.05, -0.5, 0.94]], 0.055, 0.016, "bone"));
    out.push(rock("boneB", 0, -0.47, 0.72, 0.1, 0.07, 0.09, rng, 0.05, 1), ...[-1, 1].map((s) => rock("dark", s * 0.045, -0.53, 0.73, 0.022, 0.015, 0.026, rng, 0, 0)));
  }
  if (cell === 4) out.push(...bent([[-0.16, -0.42, 0.03], [0, -0.46, 0.05], [0.18, -0.4, 0.05]], 0.04, 0.015, "bone"));
  out.push(...yard(cell, () => [...bent([[-0.42, -0.18, 0], [-0.46, -0.3, 0.4], [-0.38, -0.38, 0.72], [-0.24, -0.36, 0.86]], 0.055, 0.012, "bone"), rock("stone", -0.4, -0.18, 0.05, 0.1, 0.09, 0.07, rng, 0.14, 1), ...basket(-0.2, -0.43, "meat", 0.8)], () => rack(-0.3, -0.36, "meat", rng), () => [rock("boneB", 0.33, -0.35, 0.11, 0.14, 0.12, 0.13, rng, 0.08, 1), ...[-1, 1].map((s) => rock("dark", 0.33 + s * 0.06, -0.46, 0.12, 0.028, 0.02, 0.03, rng, 0, 0))], () => [...stump(-0.34, -0.34), rock("stoneB", -0.17, -0.43, 0.05, 0.08, 0.07, 0.07, rng, 0.14, 1)]));
  // two great tusks that close over the smoke hole, a painted hide between them
  if (cell === 0) {
    for (const s of [-1, 1]) {
      out.push(...bent([[0.5 + s * 0.3, 0.5, H - 0.12], [0.5 + s * 0.47, 0.5, H + 0.16], [0.5 + s * 0.45, 0.5, H + 0.46], [0.5 + s * 0.26, 0.5, H + 0.7], [0.5 + s * 0.05, 0.5, H + 0.78]], 0.075, 0.02, "bone"));
      for (const i of [0, 1, 2]) out.push(rock(i ? "stone" : "stoneB", 0.5 + s * 0.31 + (i - 1) * 0.09, 0.5 + (i % 2) * 0.09 - 0.04, H - 0.06, 0.07, 0.065, 0.06, rng, 0.14, 0));
    }
    out.push(rod([0.08, 0.5, H + 0.44], [0.92, 0.5, H + 0.44], 0.022, 0.022, "bark", 6), box("ochre", 0.34, 0.03, 0.3, 0.5, 0.5, H + 0.14), box("tentC", 0.34, 0.036, 0.05, 0.5, 0.5, H + 0.25));
  }
  return out;
}
