/**
 * The river camp (age 1) as cut shapes: the long house (low walls of branches, a long roof of overlapping bark with its
 * ridge poles) and the smoke house (standing logs under a roof of green boughs). Ends, rows, bends and Ts as the shell
 * lays them (outpostsCutShell.ts, cutKit.ts). Fronts to -y. Pure.
 */
import { box, cyl, rock, rod, type Vec3 } from "../../homes/homesTools.ts";
import { dot, F, face, H, type P, range, shellOf, type Style } from "./outpostsCutShell.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";

const rng = () => 0.5;
const fish = (x: number, y: number, z: number, role = "rvFish"): P => [rock(role, x, y, z, 0.04, 0.025, 0.1, rng, 0.05, 1), rod([x, y, z + 0.08], [x, y, z + 0.16], 0.007, 0.007, "rope", 4)];
/** A rack along x: two forked posts, poles, the fish hung from them. */
const rack = (x: number, y: number, w: number, zs: readonly number[]): P => [...[-1, 1].flatMap((k) => [rod([x + k * w / 2, y, 0], [x + k * w / 2, y, zs.at(-1)! + 0.06], 0.028, 0.024, "rvWood", 5), rod([x + k * w / 2, y, zs.at(-1)!], [x + k * (w / 2 + 0.08), y, zs.at(-1)! + 0.16], 0.018, 0.012, "rvWood", 4)]),
  ...zs.flatMap((z, j) => [rod([x - w / 2 - 0.04, y, z], [x + w / 2 + 0.04, y, z], 0.016, 0.016, "rvDriftB", 4), ...range(Math.floor(w / 0.13)).flatMap((i) => fish(x - w / 2 + 0.09 + i * 0.13, y - 0.01, z - 0.15, (i + j) % 3 ? "rvFish" : "rvPink"))])];
/** A doorway: an arch of two bent boughs, a mat of bark tied back. */
const door = (x: number, w: number, h: number): P => {
  const at = (i: number): Vec3 => [x - Math.cos(i / 8 * Math.PI) * (w / 2 + 0.05), F - 0.06, h - 0.14 + Math.sin(i / 8 * Math.PI) * 0.24];
  return [box("dark", w, 0.04, h, x, F - 0.005, 0), ...[-1, 1].map((k) => rod([x + k * (w / 2 + 0.05), F - 0.06, 0], [x + k * (w / 2 + 0.05), F - 0.06, h - 0.13], 0.045, 0.045, "rvDrift", 6)), ...range(8).map((i) => rod(at(i), at(i + 1), 0.045, 0.045, "rvDrift", 6)), box("rvBarkC", w * 0.3, 0.02, h - 0.12, x - w * 0.34, F - 0.04, 0.03)];
};
const window = (x: number, w: number): P => [box("rvWood", w + 0.08, 0.045, 0.24, x, F - 0.01, 0.2), box("flameB", w, 0.03, 0.16, x, F - 0.028, 0.24), ...[-1, 0, 1].map((k) => rod([x + k * w / 3, F - 0.05, 0.22], [x + k * w / 3 + 0.04, F - 0.05, 0.42], 0.012, 0.012, "rvBarkB", 4))];
const bundle = (x: number, y: number): P => [...range(5).map((i) => rod([x - 0.17 + (i % 3) * 0.04, y + (i % 2) * 0.05, 0.05 + Math.floor(i / 3) * 0.08], [x + 0.17 + (i % 3) * 0.04, y + (i % 2) * 0.05, 0.05 + Math.floor(i / 3) * 0.08], 0.042, 0.042, i % 2 ? "rvWood" : "rvDriftB", 6))];
const basket = (x: number, y: number, fill = "rvFish"): P => [cyl("rvWood", 0.1, 0.17, x, y, 0, 9, 0.13), cyl(fill, 0.1, 0.035, x, y, 0.17, 9, 0.05)];

// ---------- the two shells ----------

const LONG: Style = {
  h: 0.58, wall: "rvBarkB", seam: "rvDriftB", base: "rvFlintB", post: "rvWood", roof: ["rvBark", "rvBarkC", "rvBarkB", "rvBarkC", "rvBark", "rvMoss"], strakes: true, ridge: "rvDrift", rise: 0.76, profile: "pitch",
  skin: (mid, len, h) => range(3).map((i) => rod([mid - len / 2, F + 0.02, 0.1 + i * (h - 0.18) / 2], [mid + len / 2, F + 0.02, 0.14 + i * (h - 0.18) / 2], 0.038, 0.038, i % 2 ? "rvWood" : "rvBarkC", 6)),
  corner: (x, y, h) => [rod([x, y, 0], [x, y, h + 0.22], 0.085, 0.065, "rvDrift", 7), cyl("rope", 0.095, 0.06, x, y, h - 0.1, 8), dot("rvLeaf", x * 1.08, y * 1.08, 0.08, 0.15, 0.11)],
  eye: (h, top) => [...range(5).map((i) => { const u = -0.44 + i * 0.22; return rod([u, -H - 0.07, h], [u * 0.4, -H - 0.07, top - 0.2 - Math.abs(u) * 0.3], 0.024, 0.02, "rvDrift", 5); }), ...[-1, 1].map((k) => rod([k * 0.2, -H - 0.1, top - 0.12], [-k * 0.3, -H - 0.1, top + 0.3], 0.03, 0.018, "rvDrift", 5))],
  dress: (look, mid, len) => {
    if (look === "door") return door(mid, 0.44, 0.52);
    if (look === "win") return window(mid, Math.min(0.26, len - 0.4));
    if (look === "tech") return rack(mid, F - 0.14, Math.min(0.66, len - 0.2), [0.34, 0.6]);
    return [...bundle(mid - 0.12, F - 0.13), ...basket(mid + 0.24, F - 0.13)];
  },
};
const SMOKE: Style = {
  h: 0.82, wall: "rvWood", seam: "rvBarkB", base: "rvFlint", post: "rvDriftB", roof: ["rvLeaf", "rvBarkB", "rvLeafB", "rvMoss", "rvBark"], ridge: "rvBarkB", rise: 0.7, profile: "vault",
  skin: (mid, len, h) => range(Math.max(1, Math.round(len / 0.15))).map((i, _, all) => rod([mid - len / 2 + (i + 0.5) * len / all.length, F + 0.06, 0], [mid - len / 2 + (i + 0.5) * len / all.length, F + 0.06, h - 0.02 - (i % 3) * 0.03], 0.065, 0.058, i % 2 ? "rvWood" : "rvBarkC", 7)),
  corner: (x, y, h) => [rod([x, y, 0], [x, y, h + 0.12], 0.13, 0.11, "rvBarkB", 8), cyl("rvDrift", 0.1, 0.05, x, y, h + 0.12, 8)],
  eye: (h) => [rod([-0.66, -H - 0.09, h + 0.12], [0.66, -H - 0.09, h + 0.12], 0.025, 0.025, "rvDrift", 5), ...range(5).flatMap((i) => fish(-0.4 + i * 0.2, -H - 0.1, h - 0.05, i % 2 ? "rvPink" : "rvFish"))],
  dress: (look, mid, len) => {
    if (look === "door") return door(mid, 0.46, 0.58);
    if (look === "win") return window(mid, Math.min(0.3, len - 0.4));
    if (look === "tech") return [...basket(mid - 0.22, F - 0.14, "rvPink"), ...basket(mid + 0.06, F - 0.14), ...rack(mid, F - 0.07, Math.min(0.6, len - 0.25), [0.66])];
    return [...bundle(mid, F - 0.13), ...bundle(mid, F - 0.09).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.16] as Vec3 }))];
  },
};
const long = shellOf(LONG), smoky = shellOf(SMOKE);
/** Loose boughs thrown over the green roof, their tips past the eaves. */
const boughs = (y: number): P => [-1, 1].flatMap((k) => range(3).flatMap((i) => { const v = y - 0.3 + i * 0.3; return [rod([k * 0.15, v, smoky.zr(0.15) + 0.09], [k * 0.75, v + 0.12, smoky.zr(0.75) + 0.1], 0.028, 0.022, "rvDrift", 4), rod([k * 0.75, v + 0.12, smoky.zr(0.75) + 0.1], [k * 1.42, v + 0.2, smoky.zr(1.3) + 0.12], 0.022, 0.01, "rvWood", 4)]; }));

/** A pair of poles crossed over the bark, holding it down. */
const poles = (y: number, z: number): P => [...[-1, 1].map((k) => rod([k * 0.9, y, z - 0.5], [-k * 0.16, y, z + 0.2], 0.032, 0.022, "rvDrift", 5))];
/** A smoke hole under its raised flap of bark. */
const flap = (y: number, z: number): P => [box("dark", 0.26, 0.3, 0.03, 0, y, z), ...face("rvBarkC", [[-0.2, y - 0.2, z + 0.02], [0.2, y - 0.2, z + 0.02], [0.2, y + 0.1, z + 0.26], [-0.2, y + 0.1, z + 0.26]], 0.04), ...range(3).map((i) => rock("steamB", 0.08 * i, y + 0.05 * i, z + 0.34 + i * 0.18, 0.07 + i * 0.03, 0.07 + i * 0.03, 0.055 + i * 0.02, rng, 0.1, 1))];
const stones = (y: number, sh: typeof long): P => [-1, 1].map((k) => rock("rvFlintB", k * 0.62, y, sh.zr(0.62) + 0.08, 0.11, 0.1, 0.07, rng, 0.2, 1));
const longParts: CutParts = long.parts({
  rows: [["win", "tech"], ["door", "plain"], ["tech", "win"]],
  row: (at) => at === 0 ? poles(0, long.top) : at === 1 ? flap(0, long.top) : stones(0, long),
  lone: () => [...poles(-0.55, long.top), ...poles(0.55, long.top), ...flap(0, long.top)],
  end: () => [...poles(-0.45, long.top), ...stones(0.3, long)],
  knot: () => flap(0, long.top),
});
const smokeParts: CutParts = smoky.parts({
  rows: [["tech", "win"], ["door", "win"], ["plain", "tech"]],
  row: (at) => at === 0 ? flap(0, smoky.top) : at === 1 ? boughs(0) : [],
  lone: () => [...flap(0.3, smoky.top), ...boughs(-0.45)],
  end: () => flap(-0.1, smoky.top),
  knot: () => flap(0, smoky.top),
});

// ---------- the joined: the arched porch, the drying tower, the bird post; the canoe shed, the loft, the great smoker ----------

/** The end of a wing: a porch of bent boughs before the door, fish racks on both sides. */
function porch(): P {
  const out: P = [...long.wing()];
  for (const y of [-1.45, -1.22]) {
    const at = (i: number): Vec3 => [-Math.cos(i / 10 * Math.PI) * 0.46, y, 0.34 + Math.sin(i / 10 * Math.PI) * 0.62];
    out.push(...range(10).map((i) => rod(at(i), at(i + 1), 0.055, 0.055, "rvDrift", 6)), ...[-1, 1].map((k) => rod([k * 0.46, y, 0], [k * 0.46, y, 0.36], 0.06, 0.055, "rvDrift", 6)));
  }
  out.push(...rack(-0.98, -1.38, 0.62, [0.5, 0.86]), ...rack(0.98, -1.38, 0.62, [0.5, 0.86]), ...poles(-0.9, long.top));
  return out;
}
/** The bend: the drying tower, three floors of fish in the wind, whole in the corner tile. */
function dryTower(): P {
  const c = -1, out: P = [...long.bend()], w = (z: number) => 0.43 - z * 0.07;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([c + i * w(0), c + j * w(0), 0], [c + i * w(2.6), c + j * w(2.6), 2.6], 0.055, 0.032, "rvDrift", 6));
  for (const z of [0.8, 1.45, 2.1]) for (const k of [-1, 1]) {
    const a = w(z);
    out.push(rod([c - a, c + k * a, z], [c + a, c + k * a, z], 0.024, 0.024, "rvWood", 5), rod([c + k * a, c - a, z], [c + k * a, c + a, z], 0.024, 0.024, "rvWood", 5), ...range(4).flatMap((i) => fish(c - a * 0.7 + i * a * 0.47, c + k * a, z - 0.17, i % 2 ? "rvPink" : "rvFish")));
  }
  out.push(...[-1, 1].flatMap((k) => face("rvBark", [[c + k * 0.46, c - 0.4, 2.52], [c + k * 0.46, c + 0.4, 2.52], [c, c + 0.4, 2.92], [c, c - 0.4, 2.92]], 0.05)), rod([c, c - 0.48, 2.94], [c, c + 0.48, 2.94], 0.035, 0.035, "rvDrift", 5));
  return out;
}
/** The T: a bare driftwood post through the roof, its carved bird spreading its wings. */
function birdPost(): P {
  const z = long.top - 0.25, out: P = [...long.fork()];
  out.push(rod([0, 0, z], [0.05, 0, z + 1.6], 0.11, 0.07, "rvDrift", 7), cyl("rvPink", 0.1, 0.08, 0.02, 0, z + 0.7, 8), cyl("rvWaterB", 0.09, 0.08, 0.03, 0, z + 1.0, 8), rock("rvDrift", 0.05, -0.02, z + 1.72, 0.15, 0.19, 0.13, rng, 0.1, 1), rod([0.05, -0.18, z + 1.74], [0.05, -0.42, z + 1.66], 0.05, 0.008, "rvPink", 5),
    ...[-1, 1].flatMap((k) => face("rvDriftB", [[0.05 + k * 0.1, 0, z + 1.74], [0.05 + k * 0.72, 0, z + 2.14], [0.05 + k * 0.58, 0, z + 1.82], [0.05 + k * 0.1, 0, z + 1.56]], 0.06)));
  return out;
}
/** A canoe along x. */
export function dugout(x: number, y: number, z: number, len: number, role = "rvWood"): P {
  const e = len / 2;
  return [box("rvBarkB", len * 0.66, 0.22, 0.05, x, y, z), ...[-1, 1].flatMap((k) => [rod([x - e * 0.66, y + k * 0.13, z + 0.1], [x + e * 0.66, y + k * 0.13, z + 0.1], 0.065, 0.065, role, 7),
    rod([x + k * e * 0.62, y - 0.13, z + 0.1], [x + k * e, y, z + 0.2], 0.065, 0.03, role, 6), rod([x + k * e * 0.62, y + 0.13, z + 0.1], [x + k * e, y, z + 0.2], 0.065, 0.03, role, 6)])];
}
/** The end of a wing: the canoe shed, a lean roof of bark on two posts over a dugout. */
function boat(): P {
  const out: P = [...smoky.wing("plain")];
  for (const k of [-1, 1]) out.push(rod([k * 1.02, -1.45, 0], [k * 1.02, -1.45, 0.66], 0.065, 0.055, "rvDrift", 6));
  out.push(...face("rvBark", [[-1.16, -1.49, 0.66], [0.1, -1.49, 0.66], [0.1, -1.14, 0.96], [-1.16, -1.14, 0.96]], 0.05), ...face("rvBarkC", [[0.1, -1.49, 0.68], [1.16, -1.49, 0.68], [1.16, -1.14, 0.98], [0.1, -1.14, 0.98]], 0.05), ...dugout(0, -1.34, 0.04, 1.7), rod([0.5, -1.3, 0.2], [0.86, -1.46, 0.6], 0.018, 0.018, "rvDrift", 5));
  return out;
}
/** The bend: the loft of bark on tall legs, out of reach of the floods, whole in the corner tile. */
function loft(): P {
  const c = -1, out: P = [...smoky.bend()];
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([c + i * 0.38, c + j * 0.38, 0], [c + i * 0.34, c + j * 0.34, 1.55], 0.055, 0.045, "rvDrift", 6));
  out.push(box("rvDriftB", 0.92, 0.92, 0.08, c, c, 1.5), box("rvBarkC", 0.74, 0.7, 0.55, c, c, 1.58), box("dark", 0.22, 0.03, 0.3, c, c - 0.36, 1.66), ...[-1, 1].flatMap((k) => face("rvBark", [[c + k * 0.48, c - 0.46, 2.08], [c + k * 0.48, c + 0.46, 2.08], [c, c + 0.46, 2.55], [c, c - 0.46, 2.55]], 0.06)),
    ...[-1, 1].flatMap((j) => face("rvBarkB", [[c - 0.37, c + j * 0.35, 2.1], [c + 0.37, c + j * 0.35, 2.1], [c, c + j * 0.35, 2.47]])), rod([c, c - 0.52, 2.57], [c, c + 0.52, 2.57], 0.04, 0.04, "rvDrift", 5), ...[-0.08, 0.08].map((d) => rod([c + d, c - 0.47, 0], [c + d, c - 0.44, 1.52], 0.018, 0.018, "rvWood", 5)), ...range(7).map((i) => rod([c - 0.08, c - 0.46, 0.18 + i * 0.2], [c + 0.08, c - 0.46, 0.18 + i * 0.2], 0.012, 0.012, "rvWood", 4)));
  return out;
}
/** The T: the great smoker over the roofs, a square chimney of bark and its thick smoke. */
function smoker(): P {
  const z = smoky.top - 0.3, out: P = [...smoky.fork()];
  out.push(box("rvBarkC", 0.66, 0.66, 0.72, 0, 0, z), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => rod([i * 0.35, j * 0.35, z], [i * 0.2, j * 0.2, z + 1.35], 0.045, 0.035, "rvDrift", 6)), box("rvBark", 0.44, 0.44, 0.42, 0, 0, z + 0.72), box("rvBarkB", 0.52, 0.52, 0.07, 0, 0, z + 1.14),
    ...range(4).map((i) => rock(i % 2 ? "steam" : "steamB", 0.1 * i, 0.06 * i, z + 1.42 + i * 0.26, 0.14 + i * 0.05, 0.14 + i * 0.05, 0.11 + i * 0.035, rng, 0.15, 1)));
  return out;
}

export const RIVER_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    riverlong: { kind: "rvbark", head: "rvdoor", bend: "rvdry", fork: "rvpost", name: "La maison longue", looks: ["aux perches", "à la fumée", "aux pierres"] },
    riversmoke: { kind: "rvbough", head: "rvboat", bend: "rvloft", fork: "rvsmoke", name: "La maison à fumer", looks: ["à la fumée", "à la faîtière", "nue"] },
  },
  names: { rvbark: "Maison longue", rvdoor: "Porche aux branches", rvdry: "Tour à poisson", rvpost: "Poteau à l’oiseau", rvbough: "Maison à fumer", rvboat: "Abri à pirogue", rvloft: "Grenier sur pieds", rvsmoke: "Grand fumoir" },
  own: { rvbark: longParts, rvbough: smokeParts },
  joined: { rvdoor: { Head: porch }, rvdry: { Turn: dryTower }, rvpost: { Fork: birdPost }, rvboat: { Head: boat }, rvloft: { Turn: loft }, rvsmoke: { Fork: smoker } },
};
