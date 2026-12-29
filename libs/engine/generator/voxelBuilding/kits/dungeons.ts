/**
 * The drawings of the dungeons (building/grow/dungeonGraph.ts): their palette, their small places of two tiles by two
 * (front to -y, x and y from -1 to 1), their landmarks (same, at their own size), their walls, gates and what lies on
 * the ground. Age 1: barrows and bone under a grey sky (dark heath, moss, lichen stone, bone, ochre). Age 2: a camp
 * left in the sand (orange sand, grey-brown wood, faded red and indigo cloth). Age 3: pale ruins (ivory limestone,
 * lapis, gold, green water). Ages 4 to 7 are in dungeonsLate.ts. Pure.
 */
import { box, cyl, flat, moved, type Primitive, rock, rod, type Rng, sheet, turned, type Vec3 } from "./homesTools.ts";
import { LATE_PALETTE, LATE_STYLES, LATE_THINGS, type Ruin, RUINS } from "./dungeonsLate.ts";
import type { DungeonId } from "../../building/grow/dungeonGraph.ts";

export const DUNGEON_PALETTE: Record<string, string> = {
  // age 1
  heath: "#a39b6c", heathB: "#9a9265", heathC: "#aaa273", peat: "#4a3d31", trod: "#c2ab82", trodB: "#cbb58c", rockDark: "#3f423f", rockTop: "#565a55",
  turf: "#6f8440", turfB: "#5c7036", turfC: "#849a4c", lichen: "#9a9c8e", lichenB: "#7f8278", lichenC: "#b4b5a4", granite: "#62645f",
  bone: "#ece3c8", boneB: "#cfc4a4", ochre: "#b34a2a", hide: "#a9845a", hideB: "#8a6644", wood: "#6b4a30", woodB: "#523823", void: "#14100e", ember: "#ff8a2a", emberB: "#ffd060",
  // age 2
  dune: "#e6bc77", duneB: "#dfb36d", duneC: "#ecc584", track: "#c99c62", trackB: "#d2a76e", mesa: "#5e2f20", mesaB: "#713b27", mesaTop: "#8a4a30", stake: "#8c6a48", stakeB: "#735438", stakeC: "#a5825c",
  red: "#a8442f", redF: "#c4806a", cream: "#e8d6ae", creamB: "#cdb98e", indigo: "#44507e", indigoF: "#7079a0", rust: "#8a4a2c", iron: "#4c4a4a", rope: "#c2a06a", clay: "#b36a3c", pitA: "#a9703f", pitB: "#80502e", pitC: "#56341f", pitD: "#2e1b10",
  // age 3
  ash: "#d2c5a5", ashB: "#cbbd9d", ashC: "#d9ccad", basalt: "#35394a", basaltB: "#454a5e", basaltTop: "#545a70", flag: "#d8ccae", flagB: "#c8bb9b", lime: "#e8dfc6", limeB: "#d3c6a6", limeC: "#f4ecd8", limeD: "#a99b7d",
  lapis: "#2f5a9a", lapisB: "#4478b8", gold: "#e3b13f", goldB: "#f4d069", water: "#3f8a86", waterB: "#5aa8a0", waterD: "#2a646a", weed: "#5d7a46", palm: "#4f7f3e",
  ...LATE_PALETTE,
};

/** `w`: the side of its place in tiles; the great works have their own size and do not read it. */
type Draw = (rng: Rng, w: number) => Primitive[];
type Turned = Primitive[];

const face = (role: string, pts: Vec3[], thick = 0.04): Primitive[] => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

// ---------- shared ----------

const skull = (x: number, y: number, z: number, k = 1, horns = false): Turned => [
  { shape: "blob", detail: 1, role: "bone", jitter: 0.08, seed: 3, pos: [x, y, z + 0.09 * k], scale: [0.11 * k, 0.11 * k, 0.1 * k] },
  box("boneB", 0.1 * k, 0.07 * k, 0.06 * k, x - 0.02 * k, y - 0.07 * k, z - 0.01),
  box("void", 0.035 * k, 0.03, 0.035 * k, x - 0.05 * k, y - 0.11 * k, z + 0.08 * k), box("void", 0.035 * k, 0.03, 0.035 * k, x + 0.04 * k, y - 0.11 * k, z + 0.08 * k),
  ...(horns ? [-1, 1].flatMap((s) => [rod([x + s * 0.08 * k, y, z + 0.14 * k], [x + s * 0.3 * k, y, z + 0.26 * k], 0.04 * k, 0.028 * k, "boneB", 5), rod([x + s * 0.3 * k, y, z + 0.26 * k], [x + s * 0.36 * k, y, z + 0.48 * k], 0.028 * k, 0.004, "bone", 5)]) : []),
];
/** A curved bone or tusk through some points, thinner to its end. */
const tusk = (pts: Vec3[], r: number, role = "bone"): Turned => pts.slice(1).map((p, i) => rod(pts[i], p, r * (1 - i / pts.length), r * (1 - (i + 1) / pts.length), role, 6));
const boneLie = (x: number, y: number, rng: Rng): Turned => {
  const a = rng() * 3.2, l = 0.1 + rng() * 0.1, c = Math.cos(a) * l, s = Math.sin(a) * l;
  return [rod([x - c, y - s, 0.02], [x + c, y + s, 0.02], 0.018, 0.018, "boneB", 5), rock("bone", x - c, y - s, 0.025, 0.03, 0.03, 0.025, rng, 0.1, 0), rock("bone", x + c, y + s, 0.025, 0.03, 0.03, 0.025, rng, 0.1, 0)];
};
/** A standing stone: a leaning, tapering slab. */
function menhir(x: number, y: number, h: number, r: number, rng: Rng, role = "lichen"): Turned {
  const lx = (rng() - 0.5) * 0.12 * h, ly = (rng() - 0.5) * 0.12 * h, phase = rng() * 6;
  return [
    { shape: "frustum", r0: r, r1: r * 0.72, h: h * 0.62, sides: 5, role, pos: [x, y, 0], phase, scale: [1, 0.65, 1] },
    rod([x, y, h * 0.6], [x + lx, y + ly, h], r * 0.68, r * 0.3, pick(rng, [role, "lichenB"]), 5),
    rock("lichenC", x + lx * 0.4, y + ly * 0.4 - r * 0.4, h * 0.7, r * 0.35, r * 0.15, r * 0.5, rng, 0.3, 0), rock("turfB", x, y, 0.03, r * 1.2, r * 0.9, 0.07, rng, 0.3, 0),
  ];
}

/** The footing of a large piece: a dark curb over the whole of its place, so that one sees where one cannot go. */
const footing = (w: number, edge: string, top: string): Turned => [box(edge, w - 0.06, w - 0.06, 0.16, 0, 0, 0), box(top, w - 0.34, w - 0.34, 0.04, 0, 0, 0.16)];
/** Points along the four sides of a square of half side `r`, `n` steps a side. */
const around = (r: number, n: number): [number, number][] => Array.from({ length: n * 4 }, (_, i): [number, number] => { const t = -r + (i % n) * 2 * r / n, k = Math.floor(i / n); return k === 0 ? [t, -r] : k === 1 ? [r, t] : k === 2 ? [-t, r] : [-r, -t]; });

// ---------- age 1: barrows ----------

/** A pole of skulls, horns and hides. */
function totemPole(x: number, y: number, h: number, rng: Rng): Turned {
  const out: Turned = [rod([x, y, 0], [x, y, h], 0.08, 0.055, "wood", 7), rock("lichenB", x, y, 0.06, 0.18, 0.18, 0.11, rng, 0.3, 0)];
  for (let z = h * 0.42; z < h - 0.3; z += 0.34) out.push(...skull(x, y - 0.08, z, 1.05), box("ochre", 0.17, 0.17, 0.05, x, y, z - 0.06));
  out.push(...skull(x, y, h - 0.04, 1.5, true), rod([x - 0.28, y, h - 0.2], [x + 0.28, y, h - 0.2], 0.03, 0.03, "woodB", 5));
  for (const s of [-1, 1]) out.push(rod([x + s * 0.25, y, h - 0.2], [x + s * 0.25, y, h - 0.55], 0.008, 0.008, "rope", 4), ...tusk([[x + s * 0.25, y, h - 0.55], [x + s * 0.27, y, h - 0.7], [x + s * 0.2, y, h - 0.8]], 0.04));
  return out;
}
/** A long barrow: a mound as wide as its place, a kerb of stones, a passage of great slabs into the dark. */
const barrow: Draw = (rng, w) => {
  const R = w / 2 - 0.08, H = 0.5 + w * 0.22, out: Turned = [...footing(w, "granite", "peat")];
  [[1, 0.9, 0, 0.3, "turfB"], [0.9, 0.72, 0.3, 0.3, "turf"], [0.72, 0.46, 0.6, 0.25, "turfC"], [0.46, 0.14, 0.85, 0.15, "turf"]].forEach(([a, b, z, h, role]) => out.push({ shape: "frustum", r0: R * (a as number), r1: R * (b as number), h: H * (h as number), sides: 16, role: role as string, pos: [0, R * 0.12, 0.2 + H * (z as number)], scale: [1, 0.86, 1], phase: 0.2 }));
  const n = w * 4;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = Math.cos(a) * R, y = R * 0.12 + Math.sin(a) * R * 0.86; if (y > -R * 0.55) out.push(rock(i % 2 ? "lichen" : "lichenB", x, y, 0.32, 0.2, 0.18, 0.24, rng, 0.25, 0)); }
  // the passage
  const dw = w * 0.22, dh = 0.3 + w * 0.15, y0 = -R + 0.3;
  out.push(box("void", dw, 0.5, dh, 0, y0 + 0.3, 0.2), ...[-1, 1].flatMap((s) => [box("lichen", 0.28, 0.85, dh + 0.08, s * (dw / 2 + 0.14), y0 + 0.18, 0.2), box("lichenB", 0.32, 0.3, dh * 1.25, s * (dw / 2 + 0.52), y0 + 0.2, 0.2), ...menhir(s * (R - 0.22), -R + 0.24, dh + 0.55, 0.2, rng)]));
  out.push(box("lichenC", dw + 0.85, 0.75, 0.24, 0, y0 + 0.16, 0.26 + dh, 0.03), box("ochre", dw * 0.7, 0.03, 0.09, 0, y0 - 0.23, 0.33 + dh), ...skull(0, y0, 0.5 + dh, 0.45 + w * 0.3, true));
  if (w >= 4) out.push(...menhir(0, R * 0.12, H + 1.1, 0.24, rng, "lichenC"));
  return out;
};
/** A great dolmen: a ring of slabs under a capstone as broad as its place. */
const dolmen: Draw = (rng, w) => {
  const R = w / 2 - 0.35, H = 0.55 + w * 0.2, out: Turned = [...footing(w, "granite", "peat"), box("void", R * 1.3, R * 1.3, H * 0.9, 0, 0.1, 0.2)];
  for (const [i, [x, y]] of around(R, Math.max(2, w - 2)).entries()) if (!(y < -R * 0.9 && Math.abs(x) < R * 0.6)) out.push(box(i % 2 ? "lichen" : "lichenB", 0.5 + rng() * 0.15, 0.5 + rng() * 0.15, H * (0.9 + rng() * 0.2), x * 0.9, y * 0.9, 0.16, rng() * 0.4));
  out.push({ shape: "blob", detail: 1, role: "lichen", jitter: 0.16, seed: Math.floor(rng() * 999), pos: [0, 0.1, H + 0.4], scale: [R * 1.2, R * 1.08, 0.24 + w * 0.05], rot: [0.06, -0.04, rng()] }, rock("turf", -R * 0.3, R * 0.2, H + 0.6 + w * 0.04, R * 0.5, R * 0.4, 0.14, rng, 0.3, 1), ...skull(0, -R * 0.75, 0.2, w * 0.55, true), ...boneLie(R * 0.6, -R, rng), ...boneLie(-R * 0.6, -R, rng));
  return out;
};
/** A shrine of idols: a stone terrace, a great horned post and lesser ones at its corners. */
const totem: Draw = (rng, w) => {
  const R = w / 2 - 0.45, out: Turned = [...footing(w, "granite", "lichenB"), box("lichen", w * 0.62, w * 0.62, 0.3, 0, 0, 0.2), box("peat", w * 0.42, w * 0.42, 0.26, 0, 0, 0.5)];
  out.push(...moved(totemPole(0, 0, 1.3 + w * 0.45, rng), 0, 0, 0.76));
  for (const s of [-1, 1]) out.push(...tusk([[s * R * 0.75, 0, 0.5], [s * R, 0, 0.6 + w * 0.3], [s * R * 0.55, 0, 0.8 + w * 0.5]], 0.08 + w * 0.025));
  for (const [x, y] of [[-R, -R], [R, -R], [-R, R], [R, R]]) out.push(...moved(totemPole(0, 0, 0.8 + w * 0.2 + rng() * 0.4, rng), x, y, 0.2));
  out.push(...skull(0, -w * 0.34, 0.5, w * 0.5, true), cyl("ember", 0.14, 0.3, -w * 0.18, -w * 0.34, 0.5, 6, 0.02), cyl("ember", 0.14, 0.3, w * 0.18, -w * 0.34, 0.5, 6, 0.02));
  return out;
};
/** A stepped cairn with its door. */
const cairn: Draw = (rng, w) => {
  const R = w / 2 - 0.2, out: Turned = [...footing(w, "granite", "peat")], tiers = w >= 5 ? 4 : 3;
  for (let k = 0; k < tiers; k++) {
    const r = R * (1 - k * 0.22), z = 0.16 + k * 0.45;
    out.push(box("granite", r * 1.65, r * 1.65, 0.45, 0, 0, z));
    for (const [x, y] of around(r * 0.86, Math.max(2, Math.round(r * 2.6)))) out.push(rock(pick(rng, ["lichen", "lichenB", "lichenC"]), x, y, z + 0.24, 0.27, 0.27, 0.25, rng, 0.2, 0));
  }
  out.push(box("void", 0.55, 0.16, 0.62, 0, -R - 0.02, 0.16), box("lichenC", 1, 0.34, 0.2, 0, -R + 0.02, 0.78), ...menhir(0, 0, 0.16 + tiers * 0.45 + 1.1, 0.24, rng), ...skull(0, -R * 0.45, 0.16 + tiers * 0.45, 2, true));
  return out;
};
/** The meeting of the standing stones: a raised round, tall stones and an altar. */
const menhirs: Draw = (rng, w) => {
  const R = w / 2 - 0.4, out: Turned = [...footing(w, "granite", "peat"), flat("trodB", R + 0.2, 0.21, 0.04, 18), flat("ochre", R * 0.55, 0.25, 0.01, 16), flat("trodB", R * 0.45, 0.26, 0.01, 16)];
  const n = w * 2;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + 0.3; out.push(...moved(menhir(0, 0, 0.8 + w * 0.25 + rng() * 0.6, 0.2 + w * 0.025, rng, i % 2 ? "lichen" : "lichenB"), Math.cos(a) * R, Math.sin(a) * R, 0.2)); }
  out.push(box("granite", w * 0.3, w * 0.18, 0.4, 0, 0, 0.24), box("lichenC", w * 0.36, w * 0.22, 0.14, 0, 0, 0.64), ...skull(0, 0, 0.78, w * 0.5, true));
  return out;
};
/** A charnel yard: a wall of stakes about a black pit, the ribs of a great beast over it. */
const ossuary: Draw = (rng, w) => {
  const R = w / 2 - 0.2, out: Turned = [...footing(w, "granite", "trodB"), box("void", R * 1.45, R * 1.45, 0.02, 0, 0, 0.2)];
  for (const [i, [x, y]] of around(R, w * 3).entries()) out.push(rod([x, y, 0.16], [x * 1.03, y * 1.03, 0.9 + rng() * 0.35], 0.085, 0.015, i % 3 ? "wood" : "bone", 5));
  for (let i = 0; i < w * 9; i++) out.push(...moved(boneLie(0, 0, rng), (rng() - 0.5) * R * 1.3, (rng() - 0.5) * R * 1.3, 0.22));
  for (let x = -R * 0.55; x <= R * 0.56; x += R * 0.36) for (const s of [-1, 1]) out.push(...tusk([[x, s * R * 0.8, 0.2], [x, s * R * 0.62, 0.6 + w * 0.22], [x, s * R * 0.08, 0.8 + w * 0.3]], 0.12));
  out.push(rod([-R * 0.7, 0, 0.8 + w * 0.3], [R * 0.7, 0, 0.8 + w * 0.3], 0.1, 0.1, "boneB", 6), ...skull(R * 0.6, 0, 0.55 + w * 0.3, w * 0.65, true), ...skull(-R * 0.3, -R * 0.3, 0.22, 1.8), ...skull(R * 0.35, R * 0.1, 0.22, 1.5));
  return out;
};
/** The long house of the one who speaks to the dead: hides over the ribs of great beasts. */
const bonehut: Draw = (rng, w) => {
  const L = w / 2 - 0.3, D = w / 2 - 0.35, H = 0.5 + w * 0.28, out: Turned = [...footing(w, "granite", "trod")];
  const prof: [number, number][] = [[1, 0.2], [0.9, 0.2 + H * 0.5], [0.55, 0.2 + H * 0.85], [0, 0.2 + H]];
  const n = w + 1;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x0 = -L + i * 2 * L / n, x1 = x0 + 2 * L / n, [a, za] = prof[k], [b, zb] = prof[k + 1];
    out.push(...face((i + k) % 3 ? "hide" : "hideB", [[x0, s * D * a, za], [x1, s * D * a, za], [x1, s * D * b, zb], [x0, s * D * b, zb]]));
  }
  for (const x of [-L, L]) out.push(...face("hideB", [[x, -D, 0.2], [x, D, 0.2], [x, D * 0.9, 0.2 + H * 0.5], [x, D * 0.55, 0.2 + H * 0.85], [x, 0, 0.2 + H], [x, -D * 0.55, 0.2 + H * 0.85], [x, -D * 0.9, 0.2 + H * 0.5]]));
  for (let i = 0; i <= 3; i++) { const x = -L + i * 2 * L / 3; for (const s of [-1, 1]) out.push(...tusk([[x, s * (D + 0.14), 0.16], [x, s * D * 0.95, 0.3 + H * 0.55], [x, s * D * 0.5, 0.35 + H * 0.92], [x, -s * D * 0.1, 0.4 + H * 1.12]], 0.1 + w * 0.012)); }
  out.push(rod([-L - 0.15, 0, 0.2 + H], [L + 0.15, 0, 0.2 + H], 0.08, 0.08, "boneB", 6), box("void", w * 0.18, 0.1, H * 0.6, 0, -D - 0.02, 0.2));
  for (const s of [-1, 1]) out.push(...tusk([[s * w * 0.16, -D - 0.12, 0.16], [s * w * 0.2, -D - 0.24, 0.2 + H * 0.55], [s * 0.05, -D - 0.16, 0.2 + H * 0.82]], 0.13), ...moved(totemPole(0, 0, 1 + w * 0.15, rng), s * (L - 0.2), -D - 0.1, 0.16));
  out.push(...skull(0, -D - 0.2, 0.2 + H * 0.72, w * 0.55, true));
  return out;
};
const greatTotem: Draw = (rng, w) => [...totem(rng, w), ...tusk([[-1.25, -0.4, 0.2], [-1.45, -0.4, 2], [-0.6, -0.4, 3.3]], 0.2), ...tusk([[1.25, -0.4, 0.2], [1.45, -0.4, 2], [0.6, -0.4, 3.3]], 0.2)];

/** The mouth of the cave, 10 by 6: a hill of rock with a black maw and two great tusks. */
const cave: Draw = (rng) => {
  const out: Turned = [flat("peat", 1.4, 0.004, 0.008, 16, 0, -1.6)];
  const boulder = (x: number, y: number, z: number, sx: number, sy: number, sz: number, role: string) => out.push(rock(role, x, y, z, sx, sy, sz, rng, 0.2, 1));
  for (let i = 0; i < 46; i++) {
    const x = -4 + rng() * 8, y = -0.3 + rng() * 2.1, top = 2.9 * Math.max(0.12, 1 - (x / 5) ** 2);
    if (Math.abs(x) < 1.5 && y < 0.6) continue;
    boulder(x, y, rng() * top * 0.7, 0.55 + rng() * 0.55, 0.5 + rng() * 0.45, 0.45 + rng() * top * 0.25, pick(rng, ["granite", "lichenB", "granite", "lichen"]));
  }
  for (const [x, z] of [[-1.9, 0.6], [1.9, 0.6], [-1.8, 1.6], [1.8, 1.7]]) boulder(x, 0, z, 0.8, 0.8, 0.85, "lichenB");
  boulder(0, 0.3, 2.55, 2.1, 1, 0.65, "granite");
  boulder(-0.6, 1.2, 3.1, 1.4, 1, 0.8, "lichenB");
  boulder(-0.7, 1.1, 3.75, 0.9, 0.7, 0.25, "turf");
  out.push(box("void", 2.5, 0.3, 1.9, 0, -0.1, 0), box("void", 1.7, 0.3, 0.35, 0, -0.1, 1.85));
  for (const s of [-1, 1]) out.push(...tusk([[s * 1.85, -1.1, 0], [s * 2.15, -1.3, 0.9], [s * 1.7, -1.4, 1.75], [s * 0.85, -1.4, 2.2], [s * 0.2, -1.35, 2.15]], 0.24), ...totemPole(s * 3.2, -1.8, 2.3, rng), cyl("ember", 0.18, 0.34, s * 1.3, -1.7, 0.2, 6, 0.02), cyl("lichenB", 0.28, 0.2, s * 1.3, -1.7, 0, 8));
  for (let i = 0; i < 5; i++) out.push(box("bone", 0.14, 0.14, 0.001, 0, 0, 0), ...tusk([[-1 + i * 0.5, -0.3, 1.95], [-1 + i * 0.5, -0.32, 1.55 - (i % 2) * 0.2]], 0.09));
  out.push(...skull(0, -0.75, 2.45, 3.6, true), ...Array.from({ length: 16 }, () => boneLie((rng() - 0.5) * 3, -1.2 - rng() * 1.6, rng)).flat());
  return out;
};
/** The great round, 10 by 10: twelve stones with lintels here and there, the eldest stone in the middle. */
const circle: Draw = (rng) => {
  const out: Turned = [flat("trod", 4.9, 0.004, 0.006, 30), flat("peat", 3.7, 0.011, 0.006, 26), flat("trodB", 2.1, 0.018, 0.006, 20), flat("ochre", 1.55, 0.025, 0.004, 18), flat("trodB", 1.35, 0.03, 0.004, 18)];
  // four pairs of stones under a lintel, each on two tiles by two
  for (const [x, y] of [[0, -4], [0, 4], [-4, 0], [4, 0]]) {
    const [ux, uy] = x ? [0, 0.6] : [0.6, 0];
    out.push(flat("peat", 0.95, 0.04, 0.02, 10, x, y), ...menhir(x - ux, y - uy, 1.9, 0.42, rng), ...menhir(x + ux, y + uy, 1.9, 0.42, rng), rod([x - ux * 1.3, y - uy * 1.3, 1.95], [x + ux * 1.3, y + uy * 1.3, 1.95], 0.22, 0.22, "lichenB", 4));
  }
  out.push({ shape: "frustum", r0: 0.95, r1: 0.62, h: 2.5, sides: 6, role: "granite", pos: [0, 0, 0], scale: [1, 0.7, 1] }, rod([0, 0, 2.45], [0.18, 0, 3.9], 0.55, 0.12, "granite", 6));
  for (const z of [0.9, 1.5, 2.1]) out.push(box("ochre", 0.6, 0.06, 0.1, 0, -0.62 + z * 0.08, z, 0.1), box("emberB", 0.12, 0.06, 0.3, 0.18, -0.65 + z * 0.08, z + 0.15));
  out.push(...skull(0, -0.55, 2.55, 2.2, true));
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; out.push(...skull(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0.02, 0.9), cyl("ember", 0.06, 0.16, Math.cos(a + 0.39) * 0.95, Math.sin(a + 0.39) * 0.95, 0, 5, 0.01)); }
  return out;
};
// ---------- age 2: the camp ----------

/** A lookout on four legs, a torn awning over it. */
function towerAt(rng: Rng, h: number, k: number): Turned {
  const out: Turned = [], w = 0.62 * k, t = 0.4 * k;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(rod([sx * w, sy * w, 0], [sx * t, sy * t, h], 0.07 * k, 0.055 * k, "stakeB", 6), rod([sx * t * 1.2, sy * t * 1.2, h], [sx * t * 1.2, sy * t * 1.2, h + 0.8 * k], 0.045, 0.04, "stake", 5));
  for (const z of [h * 0.3, h * 0.65]) {
    const r = w + (t - w) * z / h, c: Vec3[] = [[-r, -r, z], [r, -r, z], [r, r, z], [-r, r, z]];
    c.forEach((p, i) => out.push(rod(p, c[(i + 1) % 4], 0.03, 0.03, "stake", 4), rod(p, [c[(i + 1) % 4][0], c[(i + 1) % 4][1], z + h * 0.3], 0.02, 0.02, "stakeC", 4)));
  }
  out.push(box("stake", t * 3, t * 3, 0.09, 0, 0, h));
  for (let i = 0; i < 12; i++) { const s = -t * 1.4 + (i % 4) * t * 0.93, side = Math.floor(i / 4); out.push(side === 2 ? box("stakeC", 0.06, t * 0.7, 0.28, -t * 1.45, s, h + 0.09) : box(side ? "stakeB" : "stakeC", t * 0.7, 0.06, 0.28, s, side ? t * 1.45 : -t * 1.45, h + 0.09)); }
  const z = h + 0.8 * k, e = t * 1.7, roof = pick(rng, ["red", "rust"]);
  out.push(...face(roof, [[-e, -e, z], [e, -e, z], [0, 0, z + 0.55 * k]]), ...face("cream", [[e, -e, z], [e, e, z], [0, 0, z + 0.55 * k]]), ...face(roof, [[e, e, z], [-e, e, z], [0, 0, z + 0.55 * k]]), ...face("creamB", [[-e, e, z], [-e, -e * 0.1, z], [0, 0, z + 0.55 * k]]));
  out.push(rod([0, 0, z + 0.5 * k], [0, 0, z + 1.1 * k], 0.02, 0.015, "iron", 4), ...face("redF", [[0, 0, z + 1.1 * k], [0.5 * k, 0, z + k], [0.3 * k, 0, z + 0.92 * k], [0.45 * k, 0, z + 0.8 * k], [0, 0, z + 0.85 * k]]), rod([-w, -w - 0.12, 0], [-t, -t - 0.12, h], 0.022, 0.022, "rope", 4), rod([-w + 0.25, -w - 0.12, 0], [-t + 0.25, -t - 0.12, h], 0.022, 0.022, "rope", 4));
  for (let zz = 0.2; zz < h; zz += 0.22) { const y = -w + (w - t) * zz / h - 0.12, x = y + 0.12; out.push(rod([x, y, zz], [x + 0.25, y, zz], 0.018, 0.018, "rope", 4)); }
  return out;
}
const wheel = (x: number, y: number, z: number, r: number): Turned => {
  const out: Turned = [], at = (i: number): Vec3 => [x + Math.cos(i / 10 * 6.283) * r, y, z + Math.sin(i / 10 * 6.283) * r];
  for (let i = 0; i < 10; i++) out.push(rod(at(i), at(i + 1), 0.045, 0.045, "stakeB", 4));
  for (let i = 0; i < 4; i++) out.push(rod(at(i * 1.25), at(i * 1.25 + 5), 0.022, 0.022, "stake", 4));
  return out;
};
const cart: Draw = (rng) => {
  const out: Turned = [box("stake", 1.55, 0.8, 0.12, 0, 0, 0.34, 0, 0, 0.1), box("stakeB", 1.55, 0.07, 0.3, 0, -0.4, 0.42, 0, 0, 0.1), box("stakeC", 1.55, 0.07, 0.3, 0, 0.4, 0.42, 0, 0, 0.1), ...wheel(-0.45, -0.52, 0.36, 0.34), ...wheel(-0.45, 0.52, 0.36, 0.34), ...wheel(0.5, 0.52, 0.34, 0.32)];
  // the lost wheel flat on the sand
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, b = (i + 1) / 9 * 6.28; out.push(rod([0.6 + Math.cos(a) * 0.3, -0.65 + Math.sin(a) * 0.3, 0.04], [0.6 + Math.cos(b) * 0.3, -0.65 + Math.sin(b) * 0.3, 0.04], 0.04, 0.04, "stakeB", 4)); }
  for (const x of [-0.65, -0.15, 0.35]) {
    const arch: Vec3[] = [[x, -0.4, 0.5], [x, -0.36, 1], [x, 0, 1.22], [x, 0.36, 1], [x, 0.4, 0.5]];
    arch.slice(1).forEach((p, i) => out.push(rod(arch[i], p, 0.025, 0.025, "stake", 4)));
    if (x < 0.3) for (let i = 1; i < 4; i++) out.push(...face(x < -0.3 || i === 2 ? "cream" : "creamB", [arch[i], arch[i + 1], [x + 0.5, arch[i + 1][1], arch[i + 1][2]], [x + 0.5, arch[i][1], arch[i][2]]]));
  }
  out.push(box("rust", 0.28, 0.28, 0.24, 0.45, 0, 0.46, rng()), rod([0.75, 0, 0.35], [1, -0.15, 0.04], 0.035, 0.035, "stake", 5));
  return out;
};
const crateHeap: Draw = (rng) => {
  const out: Turned = [];
  for (const [x, y, z, s] of [[-0.5, 0.35, 0, 0.52], [0.08, 0.45, 0, 0.44], [-0.42, 0.34, 0.52, 0.36]]) out.push(box("stake", s, s, s, x, y, z, (rng() - 0.5) * 0.3), box("stakeB", s + 0.03, s + 0.03, 0.05, x, y, z + s * 0.45, 0));
  for (const [x, y] of [[0.55, -0.15], [0.3, -0.45], [0.72, 0.3]]) out.push(cyl("clay", 0.14, 0.2, x, y, 0, 9, 0.2), cyl("clay", 0.2, 0.18, x, y, 0.2, 9, 0.1), cyl("pitB", 0.11, 0.05, x, y, 0.37, 9));
  out.push(cyl("rust", 0.2, 0.42, -0.6, -0.4, 0, 10), cyl("iron", 0.21, 0.04, -0.6, -0.4, 0.1, 10), cyl("iron", 0.21, 0.04, -0.6, -0.4, 0.3, 10), rock("creamB", -0.1, -0.5, 0.14, 0.24, 0.18, 0.17, rng, 0.15, 1), rod([0.85, 0.7, 0], [0.85, 0.7, 1.1], 0.03, 0.025, "stakeB", 5), ...face("indigoF", [[0.85, 0.7, 1.1], [0.85, 0.2, 0.95], [0.85, 0.35, 0.8], [0.85, 0.15, 0.65], [0.85, 0.7, 0.62]]));
  return out;
};
/** A great war tent, torn: two rows of poles, the near slope holed, its guy ropes and its stores. */
const tent: Draw = (rng, w) => {
  const L = w / 2 - 0.3, D = w / 2 - 0.45, E = 0.45, H = 0.6 + w * 0.3, out: Turned = [...footing(w, "rust", "track"), box("void", L * 1.7, D * 1.5, E, 0, 0, 0.2)];
  const [a, b] = pick(rng, [["redF", "red"], ["cream", "creamB"], ["indigoF", "indigo"]]);
  const n = w + 2, holes = new Set([2 + Math.floor(rng() * (n - 3)), 100]);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const x0 = -L + i * 2 * L / n, x1 = x0 + 2 * L / n, role = i % 2 ? a : b, mid = E + (H - E) * 0.5 - 0.06;
    out.push(...face(role, [[x0, s * D, 0.2], [x1, s * D, 0.2], [x1, s * D, E + 0.2], [x0, s * D, E + 0.2]]), ...face(role, [[x0, s * (D + 0.12), E + 0.2], [x1, s * (D + 0.12), E + 0.2], [x1, s * D / 2, mid + 0.2], [x0, s * D / 2, mid + 0.2]]));
    if (s < 0 && holes.has(i)) out.push(rod([x0 + L / n, -D / 2, mid + 0.2], [x0 + L / n, 0, H + 0.2], 0.05, 0.05, "stake", 5));
    else out.push(...face(role, [[x0, s * D / 2, mid + 0.2], [x1, s * D / 2, mid + 0.2], [x1, 0, H + 0.2], [x0, 0, H + 0.2]]));
  }
  for (const x of [-L, L]) out.push(...face(b, [[x, -D, 0.2], [x, D, 0.2], [x, D, E + 0.2], [x, D / 2, E + (H - E) * 0.5 + 0.14], [x, 0, H + 0.2], [x, -D / 2, E + (H - E) * 0.5 + 0.14], [x, -D, E + 0.2]]), rod([x, 0, H], [x, 0, H + 0.8], 0.06, 0.045, "stakeB", 6), ...face("redF", [[x, 0, H + 0.8], [x + 0.55, 0, H + 0.68], [x + 0.35, 0, H + 0.56], [x + 0.5, 0, H + 0.4], [x, 0, H + 0.45]]));
  out.push(rod([-L, 0, H + 0.2], [L, 0, H + 0.2], 0.06, 0.06, "stake", 6), box("void", w * 0.2, 0.08, E + 0.25, 0, -D - 0.1, 0.2), ...face(a, [[-w * 0.1, -D - 0.14, E + 0.5], [-w * 0.2, -D - 0.3, 0.2], [-w * 0.1, -D - 0.16, 0.2]]), ...skull(0, -D - 0.16, E + 0.55, w * 0.4, true));
  for (const x of [-L, -L / 2, L / 2, L]) out.push(rod([x, -D - 0.1, E + 0.2], [x, -w / 2 + 0.08, 0.16], 0.02, 0.02, "rope", 4), cyl("stakeB", 0.06, 0.2, x, -w / 2 + 0.1, 0.16, 6));
  return out;
};
/** A great round tent: striped wall and cone, a part of its roof gone to the poles. */
const roundTent: Draw = (rng, w) => {
  const R = w / 2 - 0.32, E = 0.4 + w * 0.08, H = E + 0.35 + w * 0.22, N = w * 3 + 2, a = pick(rng, ["red", "indigo", "rust"]), out: Turned = [...footing(w, "rust", "track"), flat("pitD", R * 0.92, 0.22, 0.02, N)];
  const at = (i: number, z: number, r: number): Vec3 => [Math.cos(i / N * 6.283 + 0.2) * r, Math.sin(i / N * 6.283 + 0.2) * r, z];
  const gone = Math.round(N * 0.72);
  for (let i = 0; i < N; i++) {
    const role = i % 2 ? "cream" : a;
    out.push(...face(role, [at(i, 0.2, R), at(i + 1, 0.2, R), at(i + 1, E + 0.2, R), at(i, E + 0.2, R)]));
    if (i !== gone && i !== gone + 1) out.push(...face(role, [at(i, E + 0.2, R + 0.2), at(i + 1, E + 0.2, R + 0.2), at(i + 1, H, R * 0.42), at(i, H, R * 0.42)]));
    else out.push(rod(at(i + 0.5, E + 0.2, R), at(i + 0.5, H, R * 0.42), 0.05, 0.05, "stake", 4));
    out.push(...face(i % 2 ? a : "creamB", [at(i, H, R * 0.42), at(i + 1, H, R * 0.42), [0, 0, H + 0.3 + w * 0.12]]));
  }
  out.push(rod([0, 0, H], [0, 0, H + 1 + w * 0.15], 0.06, 0.04, "stakeB", 6), ...face("redF", [[0, 0, H + 1 + w * 0.15], [0.7, 0.05, H + 0.85 + w * 0.15], [0.45, 0.03, H + 0.72 + w * 0.15], [0.65, 0.05, H + 0.55 + w * 0.15], [0, 0, H + 0.62 + w * 0.15]]), box("void", w * 0.2, 0.2, E * 1.1, 0, -R - 0.02, 0.2), rod([-w * 0.14, -R - 0.14, 0.2], [-w * 0.14, -R - 0.14, E + 0.45], 0.06, 0.05, "stake", 5), rod([w * 0.14, -R - 0.14, 0.2], [w * 0.14, -R - 0.14, E + 0.45], 0.06, 0.05, "stake", 5), ...skull(0, -R - 0.18, E + 0.35, w * 0.4, true));
  return out;
};
/** A blockhouse of logs with a lookout on it. */
const tower: Draw = (rng, w) => {
  const R = w / 2 - 0.2, out: Turned = [...footing(w, "rust", "track")];
  for (const [i, [x, y]] of around(R, w * 4).entries()) if (!(y < -R * 0.9 && Math.abs(x) < 0.4)) out.push(cyl(i % 2 ? "stake" : "stakeB", 0.13, 0.75 + rng() * 0.2, x, y, 0.16, 6, 0.11), cyl("stakeC", 0.11, 0.25, x, y, 0.95, 6, 0.005));
  out.push(box("void", 0.7, 0.12, 0.6, 0, -R + 0.06, 0.2), box("stakeB", R * 1.3, R * 1.3, 0.8, 0, 0, 0.2), box("stakeC", R * 1.42, R * 1.42, 0.1, 0, 0, 1), ...moved(towerAt(rng, 0.7 + w * 0.22, w * 0.28), 0, 0, 1.1));
  return out;
};
const greatTower: Draw = (rng, w) => [...footing(w, "rust", "track"), ...moved(towerAt(rng, 4.4, 1.9), 0, 0, 0.18), ...skull(0, -0.95, 4.5, 2.8, true), ...moved(crateHeap(rng, 2), 0, -0.2, 0.2)];
/** The wagons drawn up in a ring about their fire: the last stand of the camp. */
const wagon: Draw = (rng, w) => {
  const R = w / 2 - 0.55, out: Turned = [...footing(w, "rust", "track")];
  const k = w >= 4 ? 1 : 0.8;
  const one = (x: number, y: number, a: number) => out.push(...moved(turned(cart(rng, 2), a), x, y, 0.2));
  if (w < 4) one(0, R * 0.6, 0), one(-R * 0.6, -R * 0.4, Math.PI / 2);
  else one(0, R * k, 0), one(-R, 0, Math.PI / 2), one(R, 0.1, -Math.PI / 2), one(-R * 0.25, -R, 0.15);
  out.push(...moved(fire(rng, 2), 0, 0, 0.2), ...moved(crateHeap(rng, 2), R * 0.7, -R * 0.7, 0.2));
  return out;
};
/** The pens of the captives: a great cage of bone and wood, roofed with beams. */
const cage: Draw = (rng, w) => {
  const R = w / 2 - 0.2, H = 1.25 + w * 0.08, out: Turned = [...footing(w, "rust", "stakeB")];
  for (const [i, [x, y]] of around(R, w * 4).entries()) if (!(y < -R * 0.9 && Math.abs(x) < R * 0.25)) out.push(rod([x, y, 0.16], [x + (rng() - 0.5) * 0.06, y, H], 0.055, 0.045, i % 3 ? "bone" : "boneB", 5));
  for (const [x, y] of around(R, 1)) out.push(cyl("stakeB", 0.14, H + 0.35, x, y, 0.16, 7, 0.11), ...skull(x, y, H + 0.5, 1, true));
  for (const [a, b] of [[[-R, -R], [R, -R]], [[R, -R], [R, R]], [[R, R], [-R, R]], [[-R, R], [-R, -R]]]) out.push(rod([a[0], a[1], H], [b[0], b[1], H], 0.1, 0.1, "stakeB", 5));
  for (let x = -R + 0.45; x < R; x += 0.45) out.push(rod([x, -R, H + 0.06], [x, R, H + 0.06], 0.05, 0.05, "stake", 5));
  out.push(box("stakeC", 0.12, R * 1.8, H - 0.3, 0, 0, 0.2));
  for (let i = 0; i < w * 3; i++) out.push(...moved(boneLie(0, 0, rng), (rng() - 0.5) * R * 1.7, (rng() - 0.5) * R * 1.7, 0.2));
  out.push(...skull(-R * 0.45, -R * 0.2, 0.2, 1.8), ...skull(R * 0.5, R * 0.2, 0.2, 1.6));
  return out;
};
/** The stores: a plank floor piled with crates, barrels and jars under a torn awning. */
const crates: Draw = (rng, w) => {
  const R = w / 2 - 0.45, out: Turned = [...footing(w, "rust", "stake")];
  for (let x = -R; x <= R + 0.01; x += 2 * R / (w - 1)) for (let y = -R; y <= R + 0.01; y += 2 * R / (w - 1)) out.push(...rng() < 0.6 ? [box("stake", 0.68, 0.68, 0.6, x, y, 0.2, (rng() - 0.5) * 0.3), box("stakeB", 0.72, 0.72, 0.07, x, y, 0.47), ...(rng() < 0.45 ? [box("stakeC", 0.5, 0.5, 0.45, x, y, 0.8, rng())] : [])] : [cyl("rust", 0.27, 0.6, x, y, 0.2, 10), cyl("iron", 0.29, 0.06, x, y, 0.34, 10), cyl("iron", 0.29, 0.06, x, y, 0.62, 10)]);
  const z = 1.75, roof = pick(rng, ["red", "indigo"]);
  for (const [x, y] of [[-R, 0], [R, 0], [-R, R], [R, R]]) out.push(rod([x, y, 0.16], [x, y, y ? z + 0.35 : z], 0.07, 0.055, "stakeB", 6));
  for (let i = 0; i < w * 2; i++) if (i !== 2) out.push(...face(i % 2 ? "cream" : roof, [[-R + i * R / w, 0, z], [-R + (i + 1) * R / w, 0, z], [-R + (i + 1) * R / w, R, z + 0.35], [-R + i * R / w, R, z + 0.35]]));
  return out;
};
/** The kitchens: a long hearth with its spits and cauldrons, log benches and a rack of hides. */
const fire: Draw = (rng, w) => {
  if (w < 3) return [flat("pitD", 0.35, 0.012, 0.01, 10), ...Array.from({ length: 9 }, (_, i) => rock(i % 2 ? "iron" : "rust", Math.cos(i * 0.7) * 0.4, Math.sin(i * 0.7) * 0.4, 0.08, 0.11, 0.11, 0.1, rng, 0.2, 0)), cyl("ember", 0.22, 0.45, 0, 0, 0, 7, 0.02)];
  const R = w / 2 - 0.35, out: Turned = [...footing(w, "rust", "pitB"), box("iron", R * 1.5, 0.8, 0.14, 0, 0, 0.2), box("pitD", R * 1.4, 0.65, 0.04, 0, 0, 0.34)];
  for (const x of [-R * 0.5, 0, R * 0.5]) out.push(cyl("ember", 0.16, 0.4, x, 0, 0.36, 6, 0.02), cyl("iron", 0.26, 0.34, x, 0, 0.75, 10, 0.34));
  for (const x of [-R * 0.8, R * 0.8]) out.push(rod([x, -0.3, 0.2], [x, 0, 1.5], 0.06, 0.05, "stakeB", 5), rod([x, 0.3, 0.2], [x, 0, 1.5], 0.06, 0.05, "stakeB", 5));
  out.push(rod([-R * 0.85, 0, 1.45], [R * 0.85, 0, 1.45], 0.05, 0.05, "stake", 5));
  for (const y of [-R, R]) out.push(rod([-R * 0.8, y, 0.36], [R * 0.8, y, 0.36], 0.2, 0.2, y < 0 ? "stake" : "stakeB", 8));
  for (let i = 0; i < w; i++) { const x = -R + i * 2 * R / w; out.push(...face(i % 2 ? "redF" : "creamB", [[x, R - 0.3, 1.4], [x + R * 1.4 / w, R - 0.3, 1.4], [x + R * 1.4 / w, R - 0.3, 0.7], [x, R - 0.3, 0.8]])); }
  out.push(rod([-R, R - 0.3, 1.45], [R, R - 0.3, 1.45], 0.05, 0.05, "stakeB", 5), ...[-R, R].map((x) => rod([x, R - 0.3, 0.2], [x, R - 0.3, 1.5], 0.06, 0.05, "stakeB", 5)));
  return out;
};

/** The great pit, 10 by 10: rings of earth going down, a rim of stakes, ladders and a hoist. Flat: the dark says how deep. */
const pit: Draw = (rng) => {
  const out: Turned = [];
  for (const [r, z, role] of [[4.6, 0.004, "pitA"], [3.7, 0.012, "pitB"], [2.7, 0.02, "pitC"], [1.7, 0.028, "pitD"], [0.8, 0.036, "void"]] as const) {
    const off = (4.6 - r) * 0.18;
    out.push(flat(role, r, z, 0.006, 28, off, off));
    if (r > 1.7) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + r; out.push(rock(r > 4 ? (i % 2 ? "duneB" : "track") : role === "pitB" ? "pitA" : "pitB", off + Math.cos(a) * r, off + Math.sin(a) * r, r > 4 ? 0.16 : 0.06, 0.28, 0.24, r > 4 ? 0.22 : 0.09, rng, 0.3, 0)); }
  }
  for (let i = 0; i < 28; i++) { const a = i / 28 * 6.28; if (i % 7 > 1) out.push(rod([Math.cos(a) * 4.85, Math.sin(a) * 4.85, 0], [Math.cos(a) * 4.75, Math.sin(a) * 4.75, 0.75], 0.055, 0.035, "stakeB", 5), rod([Math.cos(a) * 4.77, Math.sin(a) * 4.77, 0.55], [Math.cos(a + 0.22) * 4.77, Math.sin(a + 0.22) * 4.77, 0.55], 0.015, 0.015, "rope", 4)); }
  for (const a of [3.9, 5.2]) for (const s of [-0.14, 0.14]) {
    const c = Math.cos(a), d = Math.sin(a);
    out.push(rod([c * 4.6 - d * s, d * 4.6 + c * s, 0.6], [c * 1.6 - d * s, d * 1.6 + c * s, 0.06], 0.04, 0.04, "stakeC", 5));
    for (let t = 1.9; t < 4.5; t += 0.3) out.push(rod([c * t + d * 0.14, d * t - c * 0.14, 0.04 + (t - 1.6) * 0.18], [c * t - d * 0.14, d * t + c * 0.14, 0.04 + (t - 1.6) * 0.18], 0.022, 0.022, "stake", 4));
  }
  out.push(rod([4, 4, 0], [2.5, 2.5, 3.4], 0.16, 0.11, "stakeB", 6), rod([4.3, 2.4, 0], [2.5, 2.5, 3.4], 0.12, 0.09, "stake", 6), rod([2.4, 4.3, 0], [2.5, 2.5, 3.4], 0.12, 0.09, "stake", 6), rod([2.5, 2.5, 3.4], [0.6, 0.6, 3.7], 0.11, 0.08, "stakeB", 6), rod([0.6, 0.6, 3.7], [0.6, 0.6, 1.1], 0.025, 0.025, "rope", 4));
  out.push(cyl("stake", 0.36, 0.45, 0.6, 0.6, 0.65, 10, 0.44), cyl("iron", 0.46, 0.06, 0.6, 0.6, 1.02, 10), ...skull(0.6, 0.6, 1.1, 2));
  return out;
};
/** The bones of a beast as long as a street, 14 by 6, half in the sand. */
const beast: Draw = (rng) => {
  const out: Turned = [], spine = (x: number): number => 1.9 * Math.max(0.1, 1 - ((x - 0.4) / 6.2) ** 2);
  for (let x = -6.2; x < 3.4; x += 0.45) out.push(rock("bone", x, 0, spine(x), 0.28, 0.3, 0.24, rng, 0.25, 0), rod([x, 0, spine(x)], [x - 0.12, 0, spine(x) + 0.5], 0.09, 0.02, "boneB", 5));
  for (let x = -3.6; x < 3; x += 0.9) {
    const top = spine(x), r = 2.5 * (1 - (x / 6) ** 2);
    for (const s of [-1, 1]) {
      const broke = rng() < 0.18;
      out.push(...tusk(broke ? [[x, s * 0.2, top], [x, s * r * 0.55, top + 0.45], [x, s * r * 0.85, top + 0.1]] : [[x, s * 0.2, top], [x, s * r * 0.6, top + 0.5], [x, s * r, top * 0.75], [x, s * r * 1.05, top * 0.25], [x, s * r * 0.85, 0]], 0.2));
    }
  }
  // the skull
  out.push({ shape: "blob", detail: 1, role: "bone", jitter: 0.1, seed: 11, pos: [4.9, 0, 1], scale: [1.35, 1.1, 0.9] }, box("boneB", 1.4, 0.9, 0.55, 5.9, 0, 0.15, 0, 0, 0.12), box("void", 0.45, 0.2, 0.42, 4.7, -1, 1.05), box("void", 0.2, 0.45, 0.42, 3.62, -0.45, 1.05));
  for (const s of [-1, 1]) out.push(...tusk([[4.5, s * 0.9, 1.5], [4.2, s * 2, 2.1], [4.8, s * 2.6, 3], [5.8, s * 2.3, 3.5]], 0.34), ...tusk([[5.9, s * 0.45, 0.5], [6.7, s * 0.8, 0.2], [7, s * 0.6, 0.8]], 0.16, "boneB"));
  for (let i = 0; i < 26; i++) out.push(rock(i % 2 ? "dune" : "duneC", -6 + rng() * 11, (rng() - 0.5) * 4.6, 0, 0.6, 0.45, 0.16, rng, 0.2, 1));
  return out;
};
/** The chief's pavilion, 7 by 7: a great striped tent, torn, with its banners. */
const pavilion: Draw = (rng) => {
  const out: Turned = [flat("track", 3.4, 0.003, 0.008, 24)];
  const N = 16, at = (i: number, z: number, r: number): Vec3 => [Math.cos(i / N * 6.283) * r, Math.sin(i / N * 6.283) * r, z];
  for (let i = 0; i < N; i++) {
    const role = i % 2 ? "cream" : "red", torn = i === 10 || i === 13;
    out.push(...face(role, [at(i, 0, 2.5), at(i + 1, 0, 2.5), at(i + 1, 1.3, 2.5), at(i, 1.3, 2.5)]), ...face(role, [at(i, 1.3, 2.8), at(i + 1, 1.3, 2.8), at(i + 1, 1.12, 2.82), at(i + 0.5, 1, 2.84), at(i, 1.12, 2.82)]));
    if (!torn) out.push(...face(role, [at(i, 1.3, 2.8), at(i + 1, 1.3, 2.8), at(i + 1, 2.15, 1.3), at(i, 2.15, 1.3)]));
    else out.push(rod(at(i + 0.5, 1.3, 2.8), at(i + 0.5, 2.15, 1.3), 0.05, 0.05, "stake", 4));
    out.push(...face(i % 2 ? "indigo" : "cream", [at(i, 2.15, 1.3), at(i + 1, 2.15, 1.3), [0, 0, 3.4]]));
  }
  out.push(rod([0, 0, 2], [0, 0, 4.6], 0.09, 0.06, "stakeB", 6), ...face("redF", [[0, 0, 4.6], [1.2, 0.2, 4.35], [0.7, 0.1, 4.15], [1.05, 0.2, 3.85], [0, 0, 4]]), box("void", 0.9, 0.3, 1.1, -0.1, -2.45, 0), ...skull(0, -2.65, 1.2, 2.6, true));
  for (const [x, y] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) out.push(rod([x, y, 0], [x, y, 2.2], 0.07, 0.05, "stake", 6), ...face("indigoF", [[x, y, 2.2], [x + 0.6, y, 2.05], [x + 0.4, y, 1.7], [x + 0.55, y, 1.35], [x, y, 1.25]]), rod([x, y, 2], [x * 0.62, y * 0.62, 1.3], 0.015, 0.015, "rope", 4));
  out.push(...moved(crateHeap(rng, 2), -2.4, -2.6), ...moved(crateHeap(rng, 2), 2.5, -2.5));
  return out;
};

// ---------- age 3: the necropolis ----------

/** A column of drums, whole with its capital or snapped. */
function column(x: number, y: number, h: number, rng: Rng, whole = false, r = 0.14): Turned {
  const out: Turned = [box("limeD", r * 3, r * 3, 0.1, x, y, 0)];
  const n = Math.max(1, Math.round(h / 0.3));
  for (let i = 0; i < n; i++) out.push(cyl(i % 2 ? "lime" : "limeB", r - i * r * 0.03, h / n - 0.015, x + (rng() - 0.5) * 0.025, y + (rng() - 0.5) * 0.025, 0.1 + i * h / n, 10));
  if (whole) out.push(cyl("lapis", r * 1.05, 0.07, x, y, h * 0.86, 10), cyl("limeC", r, 0.14, x, y, 0.1 + h, 10, r * 1.6), box("limeC", r * 3.2, r * 3.2, 0.08, x, y, 0.24 + h));
  else out.push(rock("limeC", x, y, 0.1 + h, r * 0.8, r * 0.8, r * 0.6, rng, 0.45, 0));
  return out;
}
const fallen = (x: number, y: number, rng: Rng, n = 4): Turned => Array.from({ length: n }, (_, i) => i % 2 ? box(pick(rng, ["lime", "limeB", "limeD"]), 0.14 + rng() * 0.18, 0.12 + rng() * 0.12, 0.1 + rng() * 0.08, x + (rng() - 0.5) * 0.6, y + (rng() - 0.5) * 0.4, 0, rng() * 3) : rod([x + (rng() - 0.5) * 0.6, y + (rng() - 0.5) * 0.4, 0.11], [x + (rng() - 0.5) * 0.6, y + (rng() - 0.5) * 0.4, 0.11], 0.11, 0.11, "limeB", 9));
/** The fallen head of a great statue. */
const fallenHead: Draw = (rng) => {
  const tilt = 0.18;
  return [box("limeD", 1.3, 1.2, 0.14, 0, 0.1, 0), box("lime", 0.95, 0.9, 1.05, 0, 0.1, 0.1, 0, 0, tilt), box("lapis", 1.1, 1.05, 0.22, 0.1, 0.12, 1.1, 0, 0, tilt), box("gold", 1.12, 1.07, 0.06, 0.09, 0.12, 1.08, 0, 0, tilt), box("lapisB", 0.14, 0.9, 0.95, -0.55, 0.15, 0.12, 0, 0, tilt), box("lapisB", 0.14, 0.9, 0.95, 0.55, 0.15, 0.12, 0, 0, tilt),
    box("void", 0.2, 0.05, 0.08, -0.2, -0.36, 0.78, 0, 0, tilt), box("void", 0.2, 0.05, 0.08, 0.24, -0.36, 0.7, 0, 0, tilt), box("limeB", 0.16, 0.18, 0.32, 0, -0.4, 0.42, 0, 0, tilt), box("limeD", 0.36, 0.05, 0.07, -0.05, -0.37, 0.28, 0, 0, tilt), ...fallen(-0.6, -0.65, rng, 3), ...fallen(0.65, -0.55, rng, 3)];
};
/** Three great steps of stone: the footing of the works of the dead. Its top is at 0.48. */
const stepped = (w: number): Turned => [box("limeD", w - 0.06, w - 0.06, 0.16, 0, 0, 0), box("limeB", w - 0.36, w - 0.36, 0.16, 0, 0, 0.16), box("lime", w - 0.66, w - 0.66, 0.16, 0, 0, 0.32)];
/** A house of the dead: a cella in its colonnade under a drum and a dome of lapis. */
const mausoleum: Draw = (rng, w) => {
  const R = w / 2 - 0.55, H = 0.8 + w * 0.2, out: Turned = [...stepped(w), box("lime", R * 1.4, R * 1.4, H, 0, 0.1, 0.48), box("void", R * 0.45, 0.08, H * 0.7, 0, 0.1 - R * 0.7, 0.48)];
  for (const [x, y] of around(R, Math.max(2, w - 2))) if (!(y < -R * 0.9 && Math.abs(x) < R * 0.3)) out.push(...moved(column(0, 0, H - 0.34, rng, true, 0.09 + w * 0.012), x, y, 0.48));
  out.push(box("limeC", R * 2 + 0.55, R * 2 + 0.55, 0.22, 0, 0, H + 0.48), box("lapis", R * 2 + 0.6, R * 2 + 0.6, 0.07, 0, 0, H + 0.52), box("limeB", R * 1.3, R * 1.3, 0.35, 0, 0, H + 0.7));
  const r = R * 0.72, z = H + 1.05;
  for (const [a, b, dz, h] of [[1, 0.92, 0, 0.32], [0.92, 0.68, 0.32, 0.36], [0.68, 0.24, 0.68, 0.28]]) out.push(cyl("lapis", r * a, r * h, 0, 0, z + r * dz, 14, r * b));
  out.push(cyl("gold", 0.11, 0.6, 0, 0, z + r * 0.95, 7, 0.01), ...fallen(R, -R - 0.2, rng, 3));
  return out;
};
/** A small temple: columns all about, a pediment of gold, a part of its roof fallen. */
const shrine: Draw = (rng, w) => {
  const R = w / 2 - 0.55, H = 1 + w * 0.17, out: Turned = [...stepped(w), box("limeB", R * 1.3, R * 1.3, H, 0, 0.15, 0.48), box("void", R * 0.4, 0.08, H * 0.72, 0, 0.15 - R * 0.65, 0.48)];
  for (const [x, y] of around(R, Math.max(2, w - 1))) if (!(y < -R * 0.9 && Math.abs(x) < R * 0.3)) out.push(...moved(column(0, 0, H - 0.34, rng, true, 0.09 + w * 0.012), x, y, 0.48));
  const z = H + 0.48, e = R + 0.28, top = z + 0.3 + w * 0.17;
  out.push(box("limeC", e * 2, e * 2, 0.24, 0, 0, z), box("lapis", e * 2 + 0.04, e * 2 + 0.04, 0.07, 0, 0, z + 0.06));
  const a: Vec3 = [-e, -e, z + 0.24], b: Vec3 = [e, -e, z + 0.24], c: Vec3 = [e, e, z + 0.24], d: Vec3 = [-e, e, z + 0.24], f: Vec3 = [0, -e, top], g: Vec3 = [0, e, top];
  out.push(...face("limeC", [a, b, f], 0.14), ...face("gold", [[-e * 0.45, -e - 0.1, z + 0.34], [e * 0.45, -e - 0.1, z + 0.34], [0, -e - 0.1, z + 0.24 + (top - z) * 0.6]], 0.03), ...face("lime", [a, f, g, d]), ...face("limeD", [b, c, [0, e * 0.1, top], f]), ...face("limeD", [a, b, c, d]), ...fallen(R * 0.8, -e, rng, 4));
  return out;
};
/** A hall of columns, half down. */
const columns: Draw = (rng, w) => {
  const R = w / 2 - 0.5, n = Math.max(2, w - 2), H = 1.2 + w * 0.2, out: Turned = [...stepped(w)];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const x = -R + i * 2 * R / n, y = -R + j * 2 * R / n, whole = j === n || (i === 0 && j > 0);
    out.push(...moved(column(0, 0, whole ? H : 0.35 + rng() * H * 0.6, rng, whole, 0.14 + w * 0.01), x, y, 0.48));
  }
  out.push(box("limeC", R * 2 + 0.5, 0.45, 0.24, 0, R, H + 0.86), box("lapis", R * 2 + 0.52, 0.48, 0.06, 0, R, H + 0.9), box("limeC", 0.45, R * 2 + 0.5, 0.24, -R, 0, H + 0.86), rod([-R * 0.3, -R * 0.5, 0.68], [R * 0.9, -R * 0.1, 0.68], 0.2, 0.2, "lime", 10), ...fallen(R * 0.4, R * 0.2, rng, 6), ...fallen(-R * 0.4, -R * 0.6, rng, 4));
  return out;
};
/** A stele of kings: a great obelisk, four lesser ones about it. */
const obelisk: Draw = (rng, w) => {
  const R = w / 2 - 0.55, h = 1.6 + w * 0.55, out: Turned = [...stepped(w), box("limeB", w * 0.34, w * 0.34, 0.35, 0, 0, 0.48)];
  const one = (x: number, y: number, z: number, h: number, r: number) => out.push({ shape: "frustum", r0: r, r1: r * 0.62, h, sides: 4, role: "limeC", pos: [x, y, z], phase: Math.PI / 4 }, { shape: "frustum", r0: r * 0.62, r1: 0.004, h: r * 1.2, sides: 4, role: "gold", pos: [x, y, z + h], phase: Math.PI / 4 }, box("lapis", r * 1.45, r * 1.45, 0.14, x, y, z + h * 0.18), box("lapis", r * 1.25, r * 1.25, 0.1, x, y, z + h * 0.55));
  one(0, 0, 0.83, h, 0.18 + w * 0.05);
  for (const [x, y] of [[-R, -R], [R, -R], [-R, R], [R, R]]) one(x, y, 0.48, h * (0.3 + rng() * 0.15), 0.17);
  out.push(...fallen(0, -R, rng, 4));
  return out;
};
/** A crypt open to the sky: low walls, rows of tombs. */
const sarcophagi: Draw = (rng, w) => {
  const R = w / 2 - 0.25, out: Turned = [...footing(w, "limeD", "ash")], n = w - 1;
  out.push(box("limeB", w - 0.3, 0.26, 0.9, 0, R, 0.16), box("limeB", 0.26, w - 0.3, 0.7, -R, 0, 0.16), box("limeB", 0.26, w - 0.3, 0.5, R, 0, 0.16), box("lapis", w - 0.28, 0.3, 0.09, 0, R, 1.06));
  for (let i = 0; i < n; i++) {
    const x = -R + 0.55 + i * (2 * R - 1.1) / Math.max(1, n - 1), d = Math.min(1.8, w * 0.42), open = rng() < 0.3;
    out.push(box("limeC", 0.6, d, 0.45, x, 0.1, 0.2), box("lapis", 0.63, 0.14, 0.14, x, -d * 0.3, 0.36), ...(open ? [box("void", 0.46, d * 0.85, 0.02, x, 0.1, 0.65), ...skull(x, -d * 0.25, 0.62, 1.1)] : [box("lime", 0.68, d + 0.08, 0.14, x, 0.1, 0.65), box("gold", 0.24, d * 0.55, 0.1, x, 0.1, 0.79), rock("goldB", x, 0.1 + d * 0.34, 0.86, 0.15, 0.15, 0.12, rng, 0.05, 1)]));
  }
  for (const x of [-R, R]) out.push(...column(x, -R, 1.3, rng, true, 0.17), ...column(x, R, 1.5, rng, true, 0.17));
  return out;
};
/** A gate of triumph that leads nowhere now: two massive piers and their vault. */
const arch: Draw = (rng, w) => {
  const R = w / 2 - 0.3, pw = R * 0.7, H = 0.9 + w * 0.28, out: Turned = [...footing(w, "limeD", "flagB"), box("void", w * 0.4, R * 0.7, 0.03, 0, 0, 0.2)];
  for (const s of [-1, 1]) out.push(box("lime", pw, R * 1.1, H, s * (R - pw / 2), 0, 0.2), box("limeC", pw + 0.14, R * 1.1 + 0.14, 0.14, s * (R - pw / 2), 0, H * 0.72), box("gold", pw * 0.3, 0.04, H * 0.45, s * (R - pw / 2), -R * 0.55 - 0.02, 0.45), ...column(s * (R - pw / 2), -R * 0.8, H * 0.75, rng, true, 0.16));
  out.push(box("limeB", R * 2, R * 1.1, 0.45, 0, 0, H + 0.2), box("lapis", R * 2 + 0.06, R * 1.16, 0.12, 0, 0, H + 0.34), box("limeC", R * 1.6, R * 0.95, 0.4, -R * 0.2, 0, H + 0.65), box("goldB", R * 0.7, 0.05, 0.22, -R * 0.2, -R * 0.49, H + 0.74), ...fallen(R * 0.55, -R * 0.75, rng, 4), ...fallen(-R * 0.4, R * 0.75, rng, 3));
  return out;
};
/** The head of a fallen king, on the steps where it came to rest, its hand beside it. */
const head: Draw = (rng, w) => {
  const k = w * 0.5, t = 0.14, y = w * 0.06, out: Turned = [...stepped(w)];
  out.push(box("lime", k, k * 0.9, k * 1.05, 0, y, 0.48, 0, 0, t), box("lapis", k * 1.18, k * 1.06, k * 0.24, k * 0.08, y, 0.48 + k * 1.02, 0, 0, t), box("gold", k * 1.2, k * 1.08, k * 0.07, k * 0.08, y, 0.48 + k, 0, 0, t));
  for (const s of [-1, 1]) out.push(box("lapisB", k * 0.17, k * 0.85, k, s * k * 0.58, y + k * 0.06, 0.48, 0, 0, t), box("limeC", k * 0.26, 0.05, k * 0.14, s * k * 0.22, y - k * 0.47, 0.48 + k * 0.68, 0, 0, t), box("void", k * 0.18, 0.06, k * 0.08, s * k * 0.22, y - k * 0.49, 0.48 + k * 0.7, 0, 0, t));
  out.push(box("limeB", k * 0.17, k * 0.2, k * 0.34, 0, y - k * 0.5, 0.48 + k * 0.38, 0, 0, t), box("limeD", k * 0.4, 0.06, k * 0.08, 0, y - k * 0.47, 0.48 + k * 0.22, 0, 0, t));
  for (let i = 0; i < 4; i++) out.push(rod([w * 0.2 + i * w * 0.07, -w * 0.38, 0.6], [w * 0.23 + i * w * 0.07, -w * 0.2, 0.6], w * 0.028, w * 0.022, "limeC", 6));
  out.push(box("limeC", w * 0.3, w * 0.12, 0.2, w * 0.31, -w * 0.17, 0.48), ...fallen(-w * 0.3, -w * 0.32, rng, 5));
  return out;
};

/** The temple that sinks, 14 by 12: a basin of green water, the temple leaning into it, steps going under. */
const temple: Draw = (rng) => {
  const out: Turned = [box("waterD", 13.2, 11.2, 0.02, 0, 0, 0), box("water", 12.2, 10.2, 0.012, 0, 0, 0.02)];
  for (let i = 0; i < 30; i++) out.push(flat(i % 3 ? "waterB" : "weed", 0.18 + rng() * 0.5, 0.034 + i * 0.0002, 0.003, 9, (rng() - 0.5) * 11, (rng() - 0.5) * 9));
  // the edge of the basin, broken
  for (let i = 0; i < 26; i++) { const x = -6.5 + i * 0.52; for (const y of [-5.7, 5.7]) if (rng() > 0.14) out.push(box(i % 2 ? "lime" : "limeB", 0.5, 0.42, 0.18 + rng() * 0.14, x, y, 0)); }
  for (let i = 0; i < 22; i++) { const y = -5.45 + i * 0.52; for (const x of [-6.7, 6.7]) if (rng() > 0.14) out.push(box(i % 2 ? "limeB" : "lime", 0.42, 0.5, 0.18 + rng() * 0.14, x, y, 0)); }
  for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "lime" : "limeB", 2.6, 0.55, 0.4 - i * 0.08, 0, -1.9 - i * 0.55, 0));
  out.push(box("limeD", 8.2, 5.4, 0.3, 0, 1.2, 0), box("limeB", 7.6, 4.8, 0.25, 0, 1.2, 0.3), box("lime", 5.2, 2.8, 2.1, 0, 1.9, 0.55), box("void", 1, 0.1, 1.45, 0, 0.47, 0.55), box("gold", 1.4, 0.12, 0.18, 0, 0.45, 2), box("lapis", 5.3, 2.9, 0.3, 0, 1.9, 2.25));
  const col = (x: number, y: number, h: number, whole: boolean) => out.push(...moved(column(0, 0, h, rng, whole, 0.26), x, y, 0.5));
  [-3.3, -2.2, -1.1, 1.1, 2.2, 3.3].forEach((x, i) => col(x, -0.6, i === 5 ? 0.8 : 2.2, i !== 5));
  for (const y of [0.6, 1.8, 3]) col(-3.3, y, 2.2, true), col(3.3, y, y > 2 ? 1.2 : 2.2, y < 2);
  out.push(box("limeC", 5.9, 0.75, 0.35, -0.55, -0.6, 2.98), box("lapis", 5.9, 0.78, 0.09, -0.55, -0.6, 2.98), box("limeC", 0.75, 3, 0.35, -3.3, 1.1, 2.98));
  const a: Vec3 = [-3.55, -1, 3.33], b: Vec3 = [2.45, -1, 3.33], e: Vec3 = [-0.55, -1, 4.5];
  out.push(...face("limeC", [a, b, e], 0.3), ...face("gold", [[-1.25, -1.05, 3.55], [0.15, -1.05, 3.55], [-0.55, -1.05, 4.15]], 0.05));
  for (const [r0, r1, z, h] of [[1.7, 1.55, 2.55, 0.55], [1.55, 1.1, 3.1, 0.7], [1.1, 0.35, 3.8, 0.5]]) out.push(cyl("lapisB", r0, h, 0, 1.9, z, 14, r1));
  out.push(cyl("gold", 0.18, 1, 0, 1.9, 4.3, 8, 0.01));
  for (let i = 0; i < 12; i++) out.push(...moved(fallen(0, 0, rng, 3), (rng() - 0.5) * 11, -4.6 + rng() * 2));
  out.push(rod([-5.4, -3.2, 0.3], [-3.2, -4, 0.15], 0.3, 0.3, "limeB", 10), ...moved(column(0, 0, 1.3, rng, false, 0.26), 4.9, -3.6), ...moved(column(0, 0, 2, rng, true, 0.26), -5.2, 3.8), ...moved(column(0, 0, 0.7, rng, false, 0.26), 5.2, 3.2));
  return out;
};
/** A stepped pyramid, 11 by 11, a stair up its face and a gold shrine. */
const pyramid: Draw = (rng) => {
  const out: Turned = [box("limeD", 10.8, 10.8, 0.14, 0, 0, 0)];
  for (let i = 0; i < 6; i++) {
    const s = 9.6 - i * 1.4, z = 0.14 + i * 0.62;
    out.push(box(i % 2 ? "lime" : "limeB", s, s, 0.54, 0, 0, z), box(i === 2 || i === 5 ? "lapis" : "limeC", s + 0.16, s + 0.16, 0.08, 0, 0, z + 0.54));
    for (let k = 0; k < 7 - i; k++) out.push(box("limeD", 0.2, 0.06, 0.3, (rng() - 0.5) * s * 0.9, -s / 2 - 0.02, z + 0.1), box("limeD", 0.06, 0.2, 0.3, -s / 2 - 0.02, (rng() - 0.5) * s * 0.9, z + 0.1));
  }
  for (let i = 0; i < 24; i++) out.push(box(i % 2 ? "limeC" : "flagB", 1.4, 0.19, 0.155 * (i + 1), 0, -5.35 + i * 0.17, 0.14));
  for (const s of [-1, 1]) out.push(rod([s * 0.85, -5.4, 0.3], [s * 0.85, -1.3, 4], 0.14, 0.14, "lapisB", 4), box("limeD", 0.5, 0.5, 0.7, s * 0.95, -5.3, 0), ...skull(s * 0.95, -5.3, 0.7, 1.8));
  out.push(box("limeC", 1.8, 1.5, 0.85, 0, 0.1, 3.86), box("void", 0.55, 0.1, 0.65, 0, -0.66, 3.86), box("lapis", 2, 1.7, 0.14, 0, 0.1, 4.71), { shape: "frustum", r0: 1.15, r1: 0.01, h: 1.1, sides: 4, role: "gold", pos: [0, 0.1, 4.85], phase: Math.PI / 4 });
  for (let i = 0; i < 6; i++) out.push(...moved(fallen(0, 0, rng, 4), 4.4 + rng() * 0.8, -4 + rng() * 8));
  return out;
};
/** A paved court, 8 by 8: the king's tomb in the middle, a torch of stone at each corner. */
const court: Draw = (rng) => {
  const out: Turned = [box("flagB", 7.9, 7.9, 0.03, 0, 0, 0), box("lapis", 6.2, 6.2, 0.008, 0, 0, 0.03), box("flag", 5.8, 5.8, 0.008, 0, 0, 0.036), box("gold", 3.2, 3.2, 0.008, 0, 0, 0.042), box("flagB", 2.9, 2.9, 0.008, 0, 0, 0.048)];
  for (const [x, y] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) out.push(box("limeD", 1.8, 1.8, 0.45, x, y, 0), ...moved(column(0, 0, 1.7, rng, true, 0.42), x, y, 0.45), cyl("goldB", 0.3, 0.6, x, y, 2.75, 6, 0.01));
  out.push(box("limeD", 1.95, 1.95, 0.22, 0, 0, 0), box("limeB", 1.5, 1.7, 0.2, 0, 0, 0.22), box("lapis", 1, 1.4, 0.5, 0, 0, 0.42), box("gold", 1.1, 1.5, 0.12, 0, 0, 0.92), box("goldB", 0.5, 1.1, 0.18, 0, -0.05, 1.04), rock("goldB", 0, 0.45, 1.36, 0.24, 0.24, 0.2, rng, 0.05, 1), box("lapis", 0.5, 0.3, 0.08, 0, 0.45, 1.5));
  return out;
};
const colossus: Draw = (rng) => [box("limeD", 3.8, 3.8, 0.3, 0, 0, 0), box("limeB", 3, 3, 0.35, 0, 0, 0.3),
  // the legs stand, the rest has fallen
  box("lime", 0.65, 0.7, 2.2, -0.55, 0.3, 0.65), box("lime", 0.65, 0.7, 1.5, 0.55, 0.3, 0.65), box("limeC", 0.75, 1.1, 0.3, -0.55, 0.05, 0.65), box("limeC", 0.75, 1.1, 0.3, 0.55, 0.05, 0.65), box("lapis", 1.9, 0.95, 0.5, -0.1, 0.3, 2.6, 0, 0, 0.14), box("gold", 1.92, 0.97, 0.1, -0.1, 0.3, 2.7, 0, 0, 0.14),
  ...moved(fallenHead(rng, 2), 0.9, -1.1, 0.4), rod([-1.6, -1.2, 0.85], [-0.4, -1.6, 0.85], 0.28, 0.22, "lime", 6), ...fallen(-1.4, 0.8, rng, 6), ...fallen(1.4, 1.1, rng, 5)];

export const DUNGEON_THINGS: Record<string, Draw> = {
  barrow, dolmen, totem, cairn, ossuary, bonehut, menhirs, cave, circle, greatTotem,
  tent, roundTent, tower, greatTower, wagon, cage, crates, fire, pit, beast, pavilion,
  mausoleum, shrine, columns, obelisk, sarcophagi, arch, head, temple, pyramid, court, colossus,
  ...LATE_THINGS,
};

// ---------- composed ruins of ages 1 to 3 (cells as in dungeonsLate.ts) ----------

const EARLY_RUINS: Record<string, Ruin> = {
  // age 1: the long barrow broken open, the lodge of hides, the round of stones
  howe: { wall: "lichenB", trim: "turfB", floor: "peat", roof: "turf", h: 1.3, broken: 0.35, glass: "void", inside: (rng) => [...skull(-0.5, 0.3, 0.2, 1.6, rng() < 0.3), ...boneLie(0.4, -0.3, rng), ...boneLie(0.1, 0.5, rng), ...(rng() < 0.4 ? menhir(0.5, 0.4, 1.2, 0.2, rng) : [])] },
  lodge: {
    wall: "hide", trim: "woodB", floor: "trod", roof: "hideB", h: 1.6, broken: 0.35, glass: "void",
    inside: (rng) => rng() < 0.5 ? [cyl("lichenB", 0.45, 0.12, 0, 0, 0.2, 9), cyl("ember", 0.2, 0.4, 0, 0, 0.3, 6, 0.02)] : [box("hideB", 0.9, 0.55, 0.1, 0.2, 0.2, 0.2, rng() * 3), ...skull(-0.5, -0.3, 0.2, 1.4, true)],
    seg: (rng, x, y, h, along) => [rod([x, y, 0.14], [x, y, h + 0.35], 0.09, 0.05, "wood", 6), box(rng() < 0.3 ? "hideB" : "hide", along ? 0.56 : 0.14, along ? 0.14 : 0.56, h * 0.85, x, y, 0.14)],
  },
  henge: {
    wall: "lichen", trim: "granite", floor: "trodB", roof: "lichenB", h: 1.8, broken: 0.3, glass: "void",
    inside: (rng) => rng() < 0.5 ? [flat("ochre", 0.7, 0.2, 0.01, 14), box("lichenC", 0.8, 0.5, 0.35, 0, 0, 0.2, rng())] : totemPole(0, 0, 1.4 + rng(), rng),
    seg: (rng, x, y, h) => menhir(x, y, h, 0.24, rng, rng() < 0.5 ? "lichen" : "lichenB"),
  },
  // age 3: the colonnade, the hall of tombs, the house of the tablets
  peristyle: {
    wall: "lime", trim: "limeD", floor: "flagB", roof: "lapis", h: 2.1, broken: 0.4, glass: "void",
    inside: (rng) => rng() < 0.5 ? [box("limeC", 1.3, 1.3, 0.2, 0, 0, 0.2), box("water", 1, 1, 0.04, 0, 0, 0.38)] : fallen(0, 0, rng, 4),
    seg: (rng, x, y, h) => moved(column(0, 0, h - 0.3, rng, h > 1, 0.13), x, y, 0.14),
  },
  tombhall: { wall: "limeB", trim: "lapis", floor: "flag", roof: "limeD", h: 1.5, broken: 0.35, glass: "lapisB", inside: (rng) => [box("limeD", 0.75, 1.5, 0.45, 0, 0, 0.2), box("lapis", 0.8, 0.2, 0.14, 0, -0.4, 0.4), ...(rng() < 0.35 ? [box("void", 0.55, 1.2, 0.02, 0, 0, 0.66), ...skull(0, -0.3, 0.64, 1.3)] : [box("gold", 0.35, 0.9, 0.14, 0, 0, 0.65)])] },
  archive: { wall: "lime", trim: "gold", floor: "basaltB", roof: "lapisB", h: 1.8, broken: 0.45, glass: "lapis", inside: (rng) => rng() < 0.5 ? [box("limeC", 0.3, 1.6, 0.9, -0.5, 0, 0.2), box("limeC", 0.3, 1.6, 0.6, 0.45, 0, 0.2), box("lapis", 0.34, 1.62, 0.08, -0.5, 0, 0.75)] : [...column(0.3, 0.2, 0.6 + rng(), rng, false, 0.2), ...fallen(-0.3, -0.3, rng, 3)] },
};
export const DUNGEON_RUINS: Record<string, Ruin> = { ...RUINS, ...EARLY_RUINS };

// ---------- walls and gates ----------

export interface DungeonStyle {
  /** The tones of the ground and of the ways. */
  ground: readonly [string, string, string];
  path: readonly [string, string];
  /** The one colour of the flat plazas. */
  plaza: string;
  /** A piece of wall from the middle of its tile to the middle of the next, along +x (`to` 0.5), about (0, 0). */
  wall(rng: Rng, n: number): Primitive[];
  /** What stands on the middle of a wall tile; `n` counts them. */
  post(rng: Rng, n: number): Primitive[];
  /** A gate across x, two tiles wide: its opening from -1 to 1, its piers beyond, on the wall tiles. */
  gate(rng: Rng): Primitive[];
  /** One tile of a full mass, edge to edge; `deep`: 0 at its rim, more towards its middle. */
  mass(rng: Rng, deep: number): Primitive[];
  /** The tones of the rock of the slopes and of the land outside. */
  cliff: readonly [string, string, string];
  /** Small things lying on a free tile; they stop no one. */
  litter(rng: Rng): Primitive[];
}

export const DUNGEON_STYLES: Record<DungeonId, DungeonStyle> = {
  ...LATE_STYLES,
  barrows: {
    ground: ["heath", "heathB", "heathC"], path: ["trod", "trodB"], plaza: "#d6d3bf",
    cliff: ["granite", "peat", "rockDark"],
    mass: (rng, deep) => { const z = 1.15 + deep * 0.3; return [box("rockDark", 1.02, 1.02, z, 0, 0, 0), box("rockTop", 1.02, 1.02, 0.08, 0, 0, z), ...(deep || rng() < 0.3 ? [rock(pick(rng, ["rockDark", "granite"]), (rng() - 0.5) * 0.2, (rng() - 0.5) * 0.2, z + 0.1, 0.46, 0.44, 0.3 + deep * 0.3 + rng() * 0.3, rng, 0.3, 0)] : [])]; },
    wall: (rng) => [box("peat", 0.56, 0.72, 0.22, 0.25, 0, 0), box("turfB", 0.56, 0.5, 0.2, 0.25, 0, 0.22), ...menhir(0.3, (rng() - 0.5) * 0.1, 0.7 + rng() * 0.45, 0.2, rng, "lichenB")],
    post: (rng, n) => [cyl("peat", 0.4, 0.3, 0, 0, 0, 8, 0.3), ...menhir(0, 0, 0.95 + rng() * 0.6, 0.24, rng), ...(n % 7 === 0 ? skull(0, -0.2, 0.85, 1.5, true) : [])],
    gate: (rng) => [
      ...[-1, 1].flatMap((s) => [{ shape: "frustum", r0: 0.46, r1: 0.3, h: 2.3, sides: 6, role: "granite", pos: [s * 1.45, 0, 0] } as Primitive, ...skull(s * 1.45, -0.4, 1.4, 2), ...totemPole(s * 1.68, -0.45, 1.7, rng)]),
      box("lichenB", 3.8, 0.55, 0.42, 0, 0, 2.3, 0.02), ...skull(0, -0.3, 2.72, 2.8, true),
    ],
    litter: (rng) => { const r = rng(); return r < 0.3 ? boneLie(0, 0, rng) : r < 0.55 ? [rock("lichenB", 0, 0, 0.04, 0.14, 0.11, 0.09, rng, 0.3, 0)] : r < 0.6 ? skull(0, 0, 0, 0.9) : [0, 1, 2, 3].map(() => cyl(r < 0.8 ? "turfB" : "turfC", 0.05, 0.1 + rng() * 0.12, (rng() - 0.5) * 0.4, (rng() - 0.5) * 0.4, 0, 4, 0.004)); },
  },
  camp: {
    ground: ["dune", "duneB", "duneC"], path: ["track", "trackB"], plaza: "#f8e6c0",
    cliff: ["pitA", "mesa", "mesaB"],
    mass: (rng, deep) => { const z = 1.2 + deep * 0.3; return [box("mesa", 1.02, 1.02, z * 0.55, 0, 0, 0), box("mesaB", 1.02, 1.02, z * 0.45, 0, 0, z * 0.55), box("mesaTop", 1.02, 1.02, 0.08, 0, 0, z), ...(deep || rng() < 0.3 ? [rock(pick(rng, ["mesa", "mesaB"]), (rng() - 0.5) * 0.2, (rng() - 0.5) * 0.2, z + 0.1, 0.46, 0.44, 0.3 + deep * 0.3 + rng() * 0.3, rng, 0.3, 0)] : [])]; },
    wall: (rng) => [
      ...[0.08, 0.25, 0.42].flatMap((x) => { const h = 0.95 + rng() * 0.35, r = pick(rng, ["stake", "stakeB", "stakeC"]); return [cyl(r, 0.085, h, x, 0, 0, 6, 0.075), cyl("stakeC", 0.075, 0.22, x, 0, h, 6, 0.004)]; }),
      rod([0, -0.11, 0.62], [0.5, -0.11, 0.62], 0.035, 0.035, "stakeB", 5), rock("duneB", 0.25, 0, 0.02, 0.32, 0.26, 0.12, rng, 0.2, 0),
    ],
    post: (rng, n) => [
      cyl("stakeB", 0.12, 1.4, 0, 0, 0, 7, 0.1), cyl("stakeC", 0.1, 0.24, 0, 0, 1.4, 7, 0.004),
      ...(n % 6 === 0 ? skull(0, -0.14, 1.05, 1.3, n % 12 === 0) : []),
      ...(n % 11 === 4 ? [rod([0, 0, 1.4], [0, 0, 2.3], 0.025, 0.02, "stake", 4), ...face(pick(rng, ["red", "redF", "indigoF"]), [[0, 0, 2.3], [0.5, -0.05, 2.15], [0.35, -0.04, 1.9], [0.48, -0.05, 1.65], [0, 0, 1.6]])] : []),
      ...(n % 4 === 1 ? tusk([[0, 0.05, 0], [0, -0.45, 0.45], [0, -0.6, 1]], 0.07) : []),
    ],
    gate: (rng) => [
      ...[-1, 1].flatMap((s) => moved(towerAt(rng, 2, 0.75), s * 1.6, 0)),
      rod([-1.5, 0, 2.1], [1.5, 0, 2.1], 0.1, 0.1, "stakeB", 6), ...skull(0, -0.1, 2.15, 2.6, true),
      ...[-0.75, -0.4, 0.45, 0.8].flatMap((x) => [rod([x, 0, 2.1], [x, 0, 1.6], 0.012, 0.012, "rope", 4), ...skull(x, 0, 1.45, 0.9)]),
    ],
    litter: (rng) => { const r = rng(); return r < 0.2 ? boneLie(0, 0, rng) : r < 0.45 ? [rock("duneC", 0, 0, 0, 0.45, 0.2, 0.08, rng, 0.15, 1)] : r < 0.55 ? [cyl("clay", 0.09, 0.14, 0, 0, 0, 8, 0.05)] : r < 0.65 ? [box(pick(rng, ["stake", "creamB", "redF"]), 0.3, 0.12, 0.03, 0, 0, 0, rng() * 3)] : [0, 1, 2, 3, 4].map(() => rod([0, 0, 0], [(rng() - 0.5) * 0.3, (rng() - 0.5) * 0.3, 0.1 + rng() * 0.16], 0.012, 0.002, "stakeC", 4)); },
  },
  necropolis: {
    ground: ["ash", "ashB", "ashC"], path: ["flag", "flagB"], plaza: "#eef0f7",
    cliff: ["limeD", "basalt", "basaltB"],
    mass: (rng, deep) => { const z = 1.25 + deep * 0.35; return [box("basalt", 1.02, 1.02, z, 0, 0, 0), box("basaltTop", 1.02, 1.02, 0.1, 0, 0, z), ...(deep || rng() < 0.25 ? [box(pick(rng, ["basalt", "basaltB"]), 0.6, 0.6, 0.25 + deep * 0.3 + rng() * 0.3, (rng() - 0.5) * 0.2, (rng() - 0.5) * 0.2, z + 0.1, rng())] : [])]; },
    wall: (rng) => {
      const broken = rng() < 0.13, rows = broken ? 2 : 5, out: Primitive[] = [];
      for (let k = 0; k < rows; k++) out.push(box((k % 2) ? "limeB" : rng() < 0.2 ? "limeD" : "lime", 0.51, 0.46, 0.2, 0.25, 0, k * 0.21));
      if (broken) out.push(rock("limeB", 0.2, -0.3, 0.1, 0.22, 0.2, 0.14, rng, 0.35, 0), rock("lime", 0.3, 0, 0.55, 0.26, 0.24, 0.22, rng, 0.35, 0));
      else out.push(box("limeC", 0.52, 0.6, 0.09, 0.25, 0, 1.05), box("lapis", 0.5, 0.48, 0.09, 0.25, 0, 0.82), ...(rng() < 0.5 ? [box("lime", 0.22, 0.46, 0.2, 0.25, 0, 1.14)] : []));
      return out;
    },
    post: (rng, n) => n % 6 === 0 ? [box("limeB", 0.7, 0.7, 1.45, 0, 0, 0), box("limeC", 0.84, 0.84, 0.12, 0, 0, 1.45), { shape: "frustum", r0: 0.48, r1: 0.02, h: 0.45, sides: 4, role: n % 12 ? "lapis" : "gold", pos: [0, 0, 1.57], phase: Math.PI / 4 }] : [box("lime", 0.5, 0.5, rng() < 0.12 ? 0.6 : 1.05, 0, 0, 0)],
    gate: (rng) => [
      ...[-1, 1].flatMap((s) => [
        { shape: "frustum", r0: 0.8, r1: 0.58, h: 2.8, sides: 4, role: "lime", pos: [s * 1.6, 0, 0], phase: Math.PI / 4, scale: [1, 0.75, 1] } as Primitive,
        box("lapis", 0.96, 0.76, 0.2, s * 1.6, 0, 2.3), box("limeC", 1.1, 0.9, 0.18, s * 1.6, 0, 2.8), box("gold", 0.3, 0.05, 1.1, s * 1.6, -0.5, 0.8),
        ...moved(column(0, 0, 1.6, rng, true, 0.13), s * 1.18, -0.48),
      ]),
      box("limeC", 2.4, 0.7, 0.4, 0, 0, 2.2), box("lapis", 2.4, 0.74, 0.12, 0, 0, 2.2), box("goldB", 0.6, 0.06, 0.26, 0, -0.39, 2.36), box("gold", 1.5, 0.07, 0.07, 0, -0.39, 2.46),
    ],
    litter: (rng) => { const r = rng(); return r < 0.45 ? fallen(0, 0, rng, 2) : r < 0.6 ? [box(pick(rng, ["flag", "flagB"]), 0.7, 0.5, 0.025, 0, 0, 0, rng())] : r < 0.7 ? boneLie(0, 0, rng) : r < 0.78 ? [cyl("clay", 0.1, 0.22, 0, 0, 0, 8, 0.06), cyl("clay", 0.06, 0.08, 0, 0, 0.22, 8, 0.09)] : [rock("duneC", 0, 0, 0, 0.45, 0.3, 0.07, rng, 0.15, 1)]; },
  },
};

export const turnedThing = (prims: Primitive[], turn: 0 | 3): Primitive[] => turn ? turned(prims, -Math.PI / 2) : prims;
