/**
 * The things of the outings (game/outings.ts), in pieces of the building kits: the smoking wreck, the
 * deer (body and legs apart, to walk), its tracks, the glittering seam, the lost citizen, the heaps to
 * cover before the storm, the fallen star. Each is round (0, 0), x to the front, z up.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import type { Material } from "../materials.ts";
import { log, rock, rod } from "./camp.ts";
import { box, cyl, type Rng } from "./hameauOutils.ts";

/** Dark and worn, like the buildings. */
export const OUTING_PALETTE: Record<string, string> = {
  hull: "#6d6a63", rust: "#7a4a30", scorch: "#2a2622", glass: "#39525c", ember: "#ff8a2a", smoke: "#4b4844",
  fur: "#6f4c31", belly: "#b39a78", hoof: "#2a211b", horn: "#8d7a5c", eye: "#14100d", print: "#2e241c",
  stone: "#55524d", stoneB: "#66625a", glint: "#ffd36b", ore: "#c6863c",
  coat: "#59613f", trousers: "#3b332c", skin: "#b98560", hair: "#3a2a1e", pack: "#7a5c3a",
  wood: "#6b4a2e", cut: "#a8835a", sackA: "#8a7350", sackB: "#6f5c41", tarp: "#4f5a4a", rope: "#a58f63",
  star: "#ffb347", starCore: "#fff1c4", crust: "#3c2f2a",
};

export const OUTING_MATERIALS: Record<string, Material> = {
  hull: "metal", rust: "metal", scorch: "soil", glass: "glass", ember: "lit", fur: "hide", belly: "hide", horn: "bone",
  stone: "rock", stoneB: "rock", glint: "lit", ore: "metal", coat: "skin", trousers: "skin", pack: "hide",
  wood: "wood", cut: "stripped", sackA: "skin", sackB: "skin", tarp: "skin", rope: "twine", star: "lit", starCore: "lit", crust: "rock", print: "soil",
};

export type OutingModel = "wreck" | "crate" | "deer" | "leg" | "tracks" | "seam" | "person" | "stock" | "covered" | "star" | "crater" | "puff" | "spark";

const stones = (rng: Rng, n: number, r: number, size: number, role = "stone"): Primitive[] => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2 + rng(), far = r * (0.55 + rng() * 0.45), s = size * (0.6 + rng() * 0.8);
  return rock(i % 3 ? role : "stoneB", Math.cos(a) * far, Math.sin(a) * far, 0, s, s * 0.85, s * 0.6, rng);
});

const MODELS: Record<OutingModel, (rng: Rng) => Primitive[]> = {
  // a broken hull nose down in its scorched furrow, plates torn around it
  wreck: (rng) => [
    cyl("scorch", 0.95, 0.015, 0, 0, 0, 16),
    rod([-0.7, 0.1, 0.45], [0.35, 0, 0.18], 0.3, 0.24, "hull", 10), rod([0.35, 0, 0.18], [0.68, -0.03, 0.05], 0.24, 0.05, "rust", 10),
    rod([-0.72, 0.1, 0.46], [-0.66, 0.1, 0.44], 0.26, 0.26, "scorch", 10), box("glass", 0.2, 0.26, 0.04, 0.05, 0.02, 0.5, 0, 0, 0.25),
    box("rust", 0.55, 0.5, 0.035, -0.3, 0.45, 0.28, 0.2, 0.45), box("hull", 0.4, 0.34, 0.035, -0.35, -0.42, 0.04, -0.5, -0.1),
    box("hull", 0.25, 0.18, 0.03, 0.75, 0.45, 0.02, 0.9), box("rust", 0.2, 0.12, 0.03, 0.5, -0.6, 0.02, 2),
    rod([-0.55, 0.05, 0.6], [-0.85, -0.1, 1.05], 0.018, 0.012, "rust", 5), ...stones(rng, 7, 1.05, 0.13),
    ...[0, 1, 2].map((i) => box("ember", 0.05, 0.05, 0.03, -0.62 + i * 0.12, 0.3 - i * 0.2, 0.08, i)),
  ],
  crate: () => [box("wood", 0.3, 0.24, 0.2, 0, 0, 0), box("rust", 0.31, 0.04, 0.21, 0, 0, 0), box("hull", 0.14, 0.14, 0.08, 0, 0, 0.2, 0.4)],
  // a deer: long low body, neck up, head with antlers; the legs are apart ("leg")
  deer: () => [
    rod([-0.3, 0, 0.56], [0.22, 0, 0.58], 0.15, 0.17, "fur", 9), rod([-0.4, 0, 0.55], [-0.3, 0, 0.56], 0.08, 0.15, "fur", 9),
    rod([-0.24, 0, 0.48], [0.18, 0, 0.49], 0.09, 0.11, "belly", 8), rod([0.2, 0, 0.6], [0.42, 0, 0.9], 0.11, 0.065, "fur", 8),
    rod([0.4, 0, 0.9], [0.52, 0, 0.9], 0.075, 0.06, "fur", 8), rod([0.52, 0, 0.9], [0.63, 0, 0.85], 0.055, 0.03, "belly", 7),
    box("eye", 0.03, 0.135, 0.028, 0.49, 0, 0.93), box("hoof", 0.03, 0.045, 0.03, 0.63, 0, 0.84),
    rod([-0.42, 0, 0.6], [-0.49, 0, 0.66], 0.045, 0.015, "belly", 6),
    ...[-1, 1].flatMap((s) => [
      rod([0.4, s * 0.05, 0.95], [0.36, s * 0.11, 1.03], 0.025, 0.006, "fur", 5),
      rod([0.44, s * 0.035, 0.96], [0.38, s * 0.13, 1.16], 0.016, 0.012, "horn", 5), rod([0.38, s * 0.13, 1.16], [0.46, s * 0.2, 1.28], 0.012, 0.006, "horn", 5),
      rod([0.4, s * 0.09, 1.08], [0.5, s * 0.1, 1.14], 0.01, 0.005, "horn", 5), rod([0.39, s * 0.12, 1.14], [0.3, s * 0.19, 1.24], 0.01, 0.005, "horn", 5),
    ]),
  ],
  // hangs from its hip at z 0: thigh, thin shin, hoof
  leg: () => [rod([0, 0, 0], [0.03, 0, -0.24], 0.06, 0.03, "fur", 7), rod([0.03, 0, -0.24], [0, 0, -0.47], 0.028, 0.02, "fur", 6), rod([0, 0, -0.47], [0.02, 0, -0.52], 0.024, 0.032, "hoof", 6)],
  // two cloven prints, to the front
  tracks: () => [-1, 1].flatMap((s) => [-1, 1].map((t) => box("print", 0.13, 0.042, 0.012, s * 0.14, s * 0.09 + t * 0.03, 0.01, t * 0.18))),
  seam: (rng) => [
    rock("stone", 0, 0, 0, 0.75, 0.6, 0.45, rng), rock("stoneB", -0.3, 0.2, 0, 0.4, 0.35, 0.35, rng),
    ...[[0.16, 0.1, 0.34], [-0.05, -0.18, 0.4], [0.28, -0.1, 0.22], [-0.3, 0.22, 0.32]].map(([x, y, z]) => rod([x, y, z], [x * 1.35, y * 1.35, z + 0.2], 0.055, 0.004, "ore", 5)),
    ...stones(rng, 6, 0.75, 0.12),
  ],
  person: () => [
    ...[-1, 1].flatMap((s) => [rod([0, s * 0.07, 0], [0, s * 0.06, 0.34], 0.045, 0.06, "trousers", 7), box("hoof", 0.12, 0.08, 0.04, 0.02, s * 0.07, 0)]),
    rod([0, 0, 0.32], [0.02, 0, 0.66], 0.115, 0.13, "coat", 9), rod([0.02, 0, 0.66], [0.02, 0, 0.72], 0.13, 0.045, "coat", 9),
    cyl("skin", 0.085, 0.14, 0.02, 0, 0.71, 9), cyl("hair", 0.095, 0.06, 0.015, 0, 0.83, 9, 0.05), box("pack", 0.11, 0.2, 0.23, -0.14, 0, 0.4),
    rod([0, -0.15, 0.62], [0.04, -0.2, 0.34], 0.035, 0.028, "coat", 6), rod([0, 0.15, 0.62], [0.02, 0.27, 0.9], 0.035, 0.028, "coat", 6),
  ],
  stock: (rng) => [
    ...[0, 1, 2].flatMap((i) => log([-0.45, -0.25 + i * 0.16, 0.08], [0.25, -0.25 + i * 0.16, 0.08], 0.075, "wood", "cut")),
    ...log([-0.4, -0.1, 0.21], [0.2, -0.1, 0.21], 0.07, "wood", "cut"),
    ...[[0.4, -0.2], [0.45, 0.12], [0.1, 0.3], [-0.25, 0.28]].map(([x, y], i) => rock(i % 2 ? "sackA" : "sackB", x, y, 0, 0.27, 0.25, 0.28, rng, 0.1)),
  ],
  covered: (rng) => [
    rock("tarp", 0, 0, 0, 1.1, 0.85, 0.48, rng, 0.08), rod([-0.5, 0, 0.16], [0, 0, 0.47], 0.015, 0.015, "rope", 5), rod([0, 0, 0.47], [0.5, 0, 0.16], 0.015, 0.015, "rope", 5),
    ...[-1, 1].flatMap((s) => [cyl("wood", 0.02, 0.14, s * 0.58, s * 0.3, 0, 6), rod([s * 0.58, s * 0.3, 0.12], [s * 0.3, 0, 0.3], 0.01, 0.01, "rope", 4)]),
  ],
  star: (rng) => [rock("star", 0, 0, 0.02, 0.34, 0.32, 0.3, rng, 0.3), rock("starCore", 0.03, 0.02, 0.2, 0.2, 0.18, 0.18, rng, 0.3), rock("crust", -0.08, -0.06, 0, 0.3, 0.26, 0.18, rng, 0.3)],
  crater: (rng) => [cyl("scorch", 0.8, 0.012, 0, 0, 0, 16), ...stones(rng, 10, 0.68, 0.2, "crust")],
  puff: (rng) => [rock("smoke", 0, 0, 0, 0.2, 0.2, 0.18, rng, 0.2)],
  spark: () => [cyl("glint", 0.001, 0.05, 0, 0, 0, 4, 0.03), cyl("glint", 0.03, 0.05, 0, 0, 0.05, 4, 0.001)],
};

export const outingModel = (name: OutingModel, rng: Rng): Primitive[] => MODELS[name](rng);
