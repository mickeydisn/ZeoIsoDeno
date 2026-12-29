/**
 * What stands alone in the age-4 dungeon, of the same stone as dungeonsRich.ts: the great annexes, what plugs into the
 * ruins, the black needle, the wall, its gate, the rock, what lies on the ground and the forecourts. Front to -y, about
 * the middle of their place. Pure.
 */
import type { DungeonStyle } from "./dungeons.ts";
import type { Forecourt } from "./dungeonsCourts.ts";
import { arch, brazier, COURSE, face, heap, lancet, masonry, mossAt, move, pick, range, roots, skull, STONES, stump, torn } from "./dungeonsRich.ts";
import { box, cyl, flat, type Primitive, Q, type Rng, rock, rod, spun, turned, type Vec3 } from "./homesTools.ts";

type P = Primitive[];
type Draw = (rng: Rng, w: number) => P;

/** The broken paving under a thing of side `w`, and the stones about it. */
function base(w: number, rng: Rng): P {
  const out: P = [box("dMortar", w - 0.2, w - 0.2, 0.08, 0, 0, 0)], n = Math.round((w - 0.2) / 0.56), s = (w - 0.2) / n;
  for (const i of range(n)) for (const j of range(n)) {
    if (rng() < 0.14 && (!i || !j || i === n - 1 || j === n - 1)) continue;
    out.push(box(pick(rng, ["dFloorB", "dSD", "dSD", "dFloor"]), s - 0.035, s - 0.035, 0.08 + rng() * 0.04, -(w - 0.2) / 2 + (i + 0.5) * s, -(w - 0.2) / 2 + (j + 0.5) * s, 0.02));
  }
  for (let i = 0; i < w; i++) out.push(...mossAt((rng() - 0.5) * (w - 0.9), (rng() - 0.5) * (w - 0.9), 0.1, 0.35, 0.3, rng));
  return out;
}

// ---------- the great annexes ----------

/** A great bell tower: one face torn down, the bell fallen at its foot, half its spire left. */
const steeple: Draw = (rng) => {
  const out: P = [...base(3, rng)], R = 0.95;
  const faces = [torn(-R, R, 3.0, 0.5, rng), torn(-R, R, 4.9, 0.35, rng), torn(-R, R, 4.9, 0.3, rng), torn(-R, R, 4.0, 0.5, rng)];
  faces.forEach((top, s) => {
    const side: P = masonry(s % 2 ? -R + 0.15 : -R - 0.15, s % 2 ? R - 0.15 : R + 0.15, -R, 0.3, s ? top : (x) => x > -0.2 ? Math.min(top(x), 1.9 + Math.floor((0.9 - x) * 2) * COURSE) : top(x), rng);
    for (const z of [2.5, 3.6]) if (s && z < top(0) - 0.8) side.push(...lancet(0, -R - 0.15, z, 0.46, 0.85));
    if (!s) side.push(...lancet(0, -R - 0.15, 0.1, 0.62, 1.35));
    out.push(...turned(side, s * Q));
  });
  // corner piers in two set-offs
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1]]) out.push(...move(masonry(-0.17, 0.17, 0, 0.34, () => x > 0 ? 1.5 : 2.4, rng), x * (R + 0.14), y * (R + 0.14)), box("dTrimB", 0.42, 0.42, 0.1, x * (R + 0.14), y * (R + 0.14), x > 0 ? 1.5 : 2.4));
  // the point of its spire lies in the rubble
  out.push(rod([-1.0, -1.02, 0.42], [-0.1, -1.3, 0.14], 0.42, 0.03, "dVerdB", 8));
  // the bell lies where it fell, among the stones
  out.push(rod([0.45, -1.08, 0.34], [0.95, -0.98, 0.4], 0.2, 0.32, "dVerd", 10), rod([0.94, -0.981, 0.4], [1.02, -0.965, 0.41], 0.33, 0.35, "dVerdB", 10), rod([1.021, -0.965, 0.41], [1.04, -0.961, 0.41], 0.25, 0.25, "dVoid", 10),
    ...heap(0.3, -1.1, 0.7, 0.25, 0.45, rng, 16), ...heap(0.1, 0, 0.6, 0.6, 1.2, rng, 16), ...roots(-0.6, -R - 0.18, 2.9, rng, 3));
  return out;
};
/** A round chapel, half fallen in: its curve of windows, the ribs of its dome, its flying buttresses. */
const apse: Draw = (rng) => {
  const out: P = [...base(3, rng), cyl("dFloor", 0.95, 0.04, 0, 0, 0.1, 12)], R = 1.08, side = 2 * R * Math.tan(Math.PI / 10);
  // ten faces; the three to the eye are low
  for (const i of range(10)) {
    const a = i * (Math.PI / 5), gone = i === 0 || i === 9 || i === 1, h = gone ? 0.3 + (i === 1 ? 0.6 : 0) + rng() * 0.3 : 2.75;
    const wall = masonry(-side / 2, side / 2, -R, 0.26, torn(-side / 2, side / 2, h, gone ? 0.9 : 0.25, rng), rng);
    if (!gone && i % 2 === 0) wall.push(...lancet(0, -R - 0.13, 0.75, 0.3, 1.35));
    out.push(...turned(wall, a));
    if (!gone && i % 2 === 1) out.push(...turned([...masonry(-0.12, 0.12, -R - 0.27, 0.28, () => 1.8, rng), ...face("dTrimB", [[-0.12, -R - 0.41, 1.78], [0.12, -R - 0.41, 1.78], [0.12, -R - 0.12, 2.1], [-0.12, -R - 0.12, 2.1]], 0.06)], a));
  }
  // the ribs of the dome: the far ones meet, one stops in the air
  const rib = (a: number, upTo: number): P => range(upTo).map((i) => {
    const at = (u: number): Vec3 => { const t = (u / 6) * (Math.PI / 2); return [Math.sin(a) * R * Math.cos(t), -Math.cos(a) * R * Math.cos(t), 2.65 + 1.15 * Math.sin(t)]; };
    return rod(at(i), at(i + 1), 0.09, 0.09, i % 2 ? "dTrim" : "dTrimB", 4);
  });
  out.push(...rib(Math.PI, 6), ...rib(Math.PI * 0.6, 6), ...rib(Math.PI * 1.4, 4), ...rib(Math.PI * 1.75, 2), rock("dVerd", 0, 0, 3.85, 0.14, 0.14, 0.18, () => 0.5, 0.1, 1));
  out.push(box("dTrimB", 0.7, 0.45, 0.5, 0.1, 0.35, 0.14), box("dTrim", 0.82, 0.55, 0.1, 0.1, 0.35, 0.64), ...brazier(0.1, 0.35, 0.74, 1.1), ...heap(0, -0.75, 0.8, 0.45, 0.45, rng, 18), rod([-0.5, -1.2, 0.2], [0.55, -0.85, 0.55], 0.14, 0.14, "dTrimB", 8));
  return out;
};

// ---------- what plugs into a ruin ----------

/** An arc of the machine of the people before, come up through the paving. */
const relic: Draw = (rng) => {
  const out: P = [...base(3, rng), cyl("dVoid", 0.95, 0.03, 0, 0, 0.12, 9)];
  const at = (t: number, r: number): Vec3 => [Math.cos(t) * r, 0.15 - Math.cos(t) * r * 0.25, 0.1 + Math.sin(t) * r * 1.25];
  for (const i of range(9)) {
    const t0 = (i / 12) * Math.PI, t1 = ((i + 1) / 12) * Math.PI;
    out.push(rod(at(t0, 1.15), at(t1, 1.15), 0.22, 0.22, i % 2 ? "alloy" : "alloyB", 6));
    if (i % 3 === 1) out.push(rod(at(t0 + 0.05, 0.9), at(t1 - 0.05, 0.9), 0.05, 0.05, "dGlow", 4));
  }
  out.push(rock("alloyD", -0.85, 0.35, 0.35, 0.45, 0.4, 0.4, rng, 0.35, 0), rod([0.35, -0.95, 0.25], [1.05, -0.5, 0.3], 0.2, 0.2, "alloy", 6), ...heap(0.1, -0.2, 1.0, 0.8, 0.3, rng, 18), rod([-1.2, -0.5, 0.15], [-0.3, 0.3, 1.2], 0.08, 0.04, "dRoot", 5));
  return out;
};
// ---------- the black needle ----------

/** The needle of the people before out of the drowned earth: a moat, a broken causeway, fallen rings, four pylons. */
const needle: Draw = (rng) => {
  const out: P = [cyl("dSD", 4.75, 0.14, 0, 0, 0, 16), cyl("dWater", 4.0, 0.03, 0, 0, 0.14, 16), cyl("dSD", 2.3, 0.36, 0, 0, 0.14, 8, 2.1), cyl("dFloor", 2.0, 0.08, 0, 0, 0.5, 8)];
  // the kerb of the moat, stones lost
  for (const i of range(16)) if (rng() < 0.85) out.push(...turned(masonry(-0.8, 0.8, -4.45, 0.34, torn(-0.8, 0.8, 0.6, 0.6, rng), rng), (i + 0.5) * (Math.PI / 8)));
  // the causeway to the front, broken in its middle
  for (const [y, w] of [[-4.0, 1.1], [-3.45, 1.1], [-2.45, 0.9]]) out.push(box("dSB", w, 0.52, 0.42, 0, y, 0.04), box("dTrimB", w + 0.14, 0.52, 0.07, 0, y, 0.46));
  out.push(...heap(0.1, -2.95, 0.55, 0.3, 0.3, rng, 9));
  // the needle: a black shaft of four sides, one seam of light
  out.push(cyl("alloyD", 1.35, 0.5, 0, 0, 0.55, 8, 1.15), { shape: "frustum", r0: 1.05, r1: 0.5, h: 4.4, sides: 4, role: "alloyD", pos: [0, 0, 1.0], phase: Math.PI / 4 }, { shape: "frustum", r0: 0.5, r1: 0.02, h: 0.85, sides: 4, role: "alloyB", pos: [0, 0, 5.4], phase: Math.PI / 4 });
  for (const i of range(9)) {
    const z = 1.25 + i * 0.44, half = (1.05 - ((z - 1) / 4.4) * 0.55) * 0.707;
    out.push(box("dGlow", i % 3 === 2 ? 0.42 : 0.1, 0.04, i % 3 === 2 ? 0.07 : 0.36, 0, -half - 0.015, z));
  }
  out.push(rock("dGlowB", 0, 0, 6.45, 0.17, 0.17, 0.3, () => 0.5, 0.05, 0));
  // one ring still half up, the rest of it in the water
  const at = (t: number): Vec3 => [Math.cos(t) * 1.75, Math.sin(t) * 1.75, 3.2 + Math.cos(t) * 0.45];
  for (let i = 0; i < 11; i++) out.push(rod(at(i * 0.34 + 0.2), at((i + 1) * 0.34 + 0.2), 0.14, 0.14, i % 3 ? "alloy" : "alloyB", 6));
  for (const [x, y, a] of [[-2.9, -1.5, 0.4], [2.6, -2.2, 2.2], [3.0, 1.0, 1.4]]) out.push(rod([x, y, 0.22], [x + Math.cos(a) * 1.1, y + Math.sin(a) * 1.1, 0.55], 0.15, 0.15, "alloy", 6), ...heap(x, y, 0.6, 0.6, 0.25, rng, 8));
  // four pylons of the city, each torn at its own height, their chains to the shaft
  [[-2.95, -2.95, 1.9], [2.95, -2.95, 1.3], [2.95, 2.95, 3.3], [-2.95, 2.95, 2.7]].forEach(([x, y, h], n) => {
    out.push(...stump(x, y, 0.5, h, rng, 0.8), cyl("dSD", 0.62, 0.34, x, y, 0, 8, 0.56));
    if (n > 1) for (const i of range(9)) {
      const p = (t: number): Vec3 => [x * (1 - t * 0.83), y * (1 - t * 0.83), h * 0.8 + (3.6 - h * 0.8) * t - 2.4 * t * (1 - t)];
      out.push(rod(p(i / 9), p((i + 0.82) / 9), i % 2 ? 0.05 : 0.03, i % 2 ? 0.05 : 0.03, "dIron", 4));
    }
    else out.push(...brazier(x * 0.99, y * 0.99, 0.34, 1.9));
  });
  return out;
};

export const RICH_ANNEXES: Record<"steeple" | "apse", Draw> = { steeple, apse };
export const RICH_THINGS: Record<"relic" | "needle", Draw> = { relic, needle };

// ---------- the wall, the gate, the rock ----------

/** One tower of the gate: a square shell, torn as `h` says. */
const gateTower = (h: number, rng: Rng, lit: boolean): P => [
  ...[0, 1, 2, 3].flatMap((s) => turned(masonry(s % 2 ? -0.3 : -0.55, s % 2 ? 0.3 : 0.55, -0.4, 0.22, torn(-0.55, 0.55, s === 2 || lit ? h : h * 0.85, 0.5, rng), rng), s * Q)).map((p): Primitive => p),
  box("dVoid", 0.7, 0.6, 0.3, 0, 0, 0), ...lancet(0, -0.51, 0.9, 0.3, 0.75), ...(lit ? [box("dTrimB", 1.2, 1.04, 0.1, 0, 0, Math.floor(h * 0.6 / COURSE) * COURSE - 0.02)] : []),
];

export const RICH_STYLE: DungeonStyle = {
  ground: ["marsh", "marshB", "marshC"], path: ["dS", "dSC"], plaza: "#788190", cliff: ["dSB", "dSD", "dMortar"],
  wall: (rng) => {
    const h = rng() < 0.18 ? 0.6 : rng() < 0.4 ? 0.9 : 1.2, out: P = masonry(0, 0.5, 0, 0.42, (x) => h - (x > 0.25 && rng() < 0.4 ? COURSE : 0), rng);
    if (h > 1) out.push(box("dTrimB", 0.5, 0.52, 0.08, 0.25, 0, 1.19));
    else out.push(rock(pick(rng, STONES), 0.25, rng() < 0.5 ? -0.32 : 0.32, 0.1, 0.17, 0.14, 0.12, rng, 0.4, 0), ...(rng() < 0.5 ? mossAt(0.25, 0, Math.round(h / COURSE) * COURSE - 0.018, 0.3, 0.44, rng) : []));
    return out;
  },
  post: (rng, n) => {
    const h = n % 5 === 0 ? 1.8 : rng() < 0.3 ? 0.6 : 1.2, z = Math.round(h / COURSE) * COURSE;
    return [...masonry(-0.26, 0.26, 0, 0.52, () => h, rng), ...(h > 1 ? [box("dTrimB", 0.62, 0.62, 0.1, 0, 0, z), ...(n % 15 === 0 ? brazier(0, 0, z + 0.1, 1.2) : [])] : [rock("dS", 0, 0, z + 0.08, 0.3, 0.28, 0.15, rng, 0.45, 0)])];
  },
  gate: (rng) => {
    const out: P = [...move(gateTower(3.3, rng, true), -1.6, 0), ...move(gateTower(2.3, rng, false), 1.6, 0)];
    // the great arch still spans, the wall above it fallen
    out.push(...arch(0, -0.1, 1.55, 2.3, 1.15, 0.19), ...arch(0, 0.2, 1.55, 2.3, 1.15, 0.13, "dSB", 5));
    out.push(...move(masonry(-1.1, -0.25, 0, 0.34, (x) => 0.95 - (x + 1.1) * 0.6, rng), 0, 0, 2.3));
    // what is left of the portcullis, hung high
    for (const i of range(7)) { const x = -0.78 + i * 0.26, low = 1.6 + (i % 3) * 0.16 + rng() * 0.12, high = 2.45 - ((i - 3) * (i - 3)) * 0.085; out.push(rod([x, 0.02, low], [x, 0.02, high], 0.03, 0.03, "dIron", 4), rod([x, 0.02, low - 0.13], [x, 0.02, low], 0.003, 0.045, "dIron", 4)); }
    out.push(box("dIron", 1.7, 0.05, 0.07, 0, 0.02, 2.02), ...skull(0, -0.3, 2.62, 2.4), ...brazier(-1.05, -0.52, 0, 1.4), ...heap(1.25, -0.42, 0.45, 0.12, 0.4, rng, 9), ...roots(1.5, -0.53, 2.0, rng, 3), ...roots(-1.55, -0.53, 1.4, rng, 2));
    return out;
  },
  mass: (rng, deep) => {
    const z = 1.05 + deep * 0.4, out: P = [box("dSD", 1.02, 1.02, z * 0.55, 0, 0, 0), box("dSB", 1.02, 1.02, z * 0.45, 0, 0, z * 0.55), box("dS", 1.02, 1.02, 0.07, 0, 0, z)];
    if (deep || rng() < 0.35) out.push(rock(pick(rng, ["dSB", "dSD", "dS"]), (rng() - 0.5) * 0.2, (rng() - 0.5) * 0.2, z + 0.12, 0.44, 0.42, 0.2 + deep * 0.2 + rng() * 0.3, rng, 0.35, 0));
    if (rng() < 0.22) out.push(...mossAt((rng() - 0.5) * 0.4, (rng() - 0.5) * 0.4, z + 0.07, 0.45, 0.4, rng));
    return out;
  },
  litter: (rng) => {
    const r = rng();
    if (r < 0.25) return [flat("dWater", 0.22 + rng() * 0.18, 0.002, 0.006, 9)];
    if (r < 0.5) return heap(0, 0, 0.2, 0.2, 0.08, rng, 3);
    if (r < 0.6) return [...skull(0, 0, 0, 1.1), rod([-0.2, -0.1, 0.02], [0.15, 0.12, 0.02], 0.018, 0.018, "dBone", 4)];
    return [0, 1, 2, 3].map(() => rod([0, 0, 0], [(rng() - 0.5) * 0.25, (rng() - 0.5) * 0.25, 0.12 + rng() * 0.18], 0.014, 0.002, "dMoss", 4));
  },
};

// ---------- the forecourts ----------

const bed = (rng: Rng): P => [box("dMortar", 0.98, 0.9, 0.1, 0, 0, 0), ...mossAt((rng() - 0.5) * 0.2, (rng() - 0.5) * 0.2, 0.1, 0.6, 0.5, rng)];
export const RICH_FORECOURT: Forecourt = {
  joint: "dMortar", slab: "dSD", mark: "dSB", wide: 0.5,
  decor: [
    // old tombs leaning, one broken
    (rng) => [...bed(rng), ...[-0.22, 0.22].flatMap((x, i): P => { const h = 0.32 + rng() * 0.3, y = (rng() - 0.5) * 0.3, lean = (rng() - 0.5) * 0.3; return rng() < 0.25 ? [box("dTrimB", 0.24, 0.12, 0.14, x, y, 0.1, 0, 0, lean), box("dTrimB", 0.22, 0.3, 0.09, x, y - 0.2, 0.12, lean)] : [box(i ? "dTrim" : "dTrimB", 0.24, 0.1, h, x, y, 0.1, 0, 0, lean), rod([x + Math.sin(lean) * h, y - 0.05, 0.1 + h], [x + Math.sin(lean) * h, y + 0.05, 0.1 + h], 0.12, 0.12, i ? "dTrim" : "dTrimB", 8)]; })],
    // a drum of a column in black water
    (rng) => [box("dSD", 0.96, 0.96, 0.14, 0, 0, 0), box("dWater", 0.76, 0.76, 0.02, 0, 0, 0.14), rod([-0.28, (rng() - 0.5) * 0.3, 0.26], [0.22, (rng() - 0.5) * 0.3, 0.24], 0.16, 0.16, "dTrimB", 8), ...(rng() < 0.5 ? [cyl("dTrim", 0.13, 0.3 + rng() * 0.2, 0.22, 0.24, 0.14, 8)] : skull(-0.2, -0.25, 0.14, 1.2))],
  ],
};
