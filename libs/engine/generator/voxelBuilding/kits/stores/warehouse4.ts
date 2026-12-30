/**
 * The "warehouse4" kit: the storage halls of age 4 (grow_store4), four tiles deep, shaped by what they hold; nobody
 * lives there. The parameter `kind` names the part: market (an open hall on stone arches, its goods showing), archive
 * (the same hall walled up for paper and books, barred slits), salt (low walls under a huge steep roof), ware (the
 * brick warehouse: loading doors one above the other under a hoist), gear (sand bins, a quay crane, steel bars), base,
 * yard and path.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { bourg } from "../village/bourg.ts";
import { rod } from "../camp/camp.ts";
import { lookOf } from "../crafts/craft.ts";
import { beam, box, cyl, type Rng, sack, turned } from "../drawing/hameauOutils.ts";
import { type Ends, outerSides, rngOf, slab } from "../village/house3.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { angles, bin, cask, crate, crossGable, hallRoof, type HallRoof, lean, link, mound, onSides, paving, topRoof, TREES, yardGround } from "./warehouse.ts";
import { setts } from "./storeWays.ts";

const F = 0.45;

const ROOFS: Record<string, HallRoof> = {
  market: { deep: 4, z: 1.42, pitch: 0.5, eave: 0.12, role: "verdigris", course: "verdigrisC", ridge: "verdigrisR", under: "stonePale", raise: 0.42, wall: "stoneB" },
  archive: { deep: 4, z: 1.42, pitch: 0.5, eave: 0.12, role: "verdigris", course: "verdigrisC", ridge: "verdigrisR", under: "stonePale", raise: 0.42, wall: "stoneB" },
  salt: { deep: 4, z: 0.92, pitch: 1.16, eave: 0.16, role: "larch", course: "larchC", ridge: "larchR", under: "timber" },
  ware: { deep: 4, z: 2.9, pitch: 0.58, eave: 0.08, role: "zinc", course: "zincC", ridge: "zincR", under: "stonePale" },
  wareLow: { deep: 4, z: 1.75, pitch: 0.58, eave: 0.08, role: "zinc", course: "zincC", ridge: "zincR", under: "stonePale" },
};

/** A round arch along N on the face y: its ring of dressed stones, its hollow when `fill` is given. */
function arch(ring: string, ringB: string, w: number, h: number, z: number, y: number, fill?: string, deep = 0.09): Primitive[] {
  const r = w / 2, spring = z + h - r, out: Primitive[] = fill ? [box(fill, w, 0.03, spring - z, 0, y, z), rod([0, y - 0.015, spring], [0, y + 0.015, spring], r, r, fill, 18)] : [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    out.push(box(i % 2 ? ringB : ring, 0.1, deep, 0.11, -Math.cos(a) * (r + 0.035), y - 0.01, spring + Math.sin(a) * (r + 0.035) - 0.055, 0, 0, a - Math.PI / 2));
  }
  return out;
}

/** What is for sale under the arches: glass in straw, bales of paper, jars, steel tools in crates. */
const STALLS: ((rng: Rng) => Primitive[])[] = [
  (r) => [...crate(-0.24, -0.12, 0.02, 0.3), ...crate(0.12, -0.16, 0.02, 0.26), ...[-0.3, -0.2].map((x) => cyl("glassG", 0.045, 0.16, x, -0.14, 0.28, 8, 0.02)), sack("linen", 0.12, -0.14, 0.24, 0.2, r), ...cask(0.3, 0.2, 0.34, 0.12)],
  () => [box("timber", 0.8, 0.34, 0.05, 0, -0.14, 0.32), ...[-0.34, 0.34].map((x) => box("woodDark", 0.05, 0.3, 0.32, x, -0.14, 0)), ...[-0.26, -0.04, 0.18].map((x, i) => box(["paper", "bookR", "paper"][i], 0.17, 0.24, 0.1 + 0.05 * i, x, -0.14, 0.37)), box("bookB", 0.15, 0.2, 0.05, -0.26, -0.14, 0.47)],
  (r) => [...[-0.26, 0, 0.26].map((x) => box("glassG", 0.18, 0.03, 0.42, x, -0.1, 0.06, 0, 0.2)), box("timber", 0.86, 0.22, 0.06, 0, -0.1, 0), ...crate(-0.14, 0.24, 0.02, 0.28), sack("fibre", 0.2, 0.22, 0.02, 0.22, r)],
];

/** One bay of the arcade: a pier on each tile's edge, the arch between, the wall over it up to the eaves. */
function arcade(ends: Ends, closed: boolean, door: boolean, v: number): Primitive[] {
  const h = ROOFS.market.z, w = 0.64, spring = 1.12 - w / 2, out: Primitive[] = [];
  // the piers: a base, a shaft, a capital
  const x0 = ends.w ? -F + 0.06 : -0.5, x1 = ends.e ? F - 0.06 : 0.5;
  for (const x of [x0, x1]) out.push(box("stoneB", 0.3, 0.2, spring, x, -F + 0.06, 0), box("stonePale", 0.34, 0.25, 0.12, x, -F + 0.06, 0), box("stonePale", 0.34, 0.25, 0.06, x, -F + 0.06, spring - 0.03));
  // the spandrels, stepped round the arch
  for (let i = 0; i < 4; i++) {
    const z = spring + (i * (w / 2)) / 4, half = Math.sqrt(Math.max(0, (w / 2) ** 2 - (z - spring) ** 2)), side = 0.5 - half;
    for (const s of [-1, 1]) out.push(box("stoneB", side, 0.16, w / 8 + 0.005, s * (0.5 - side / 2), -F + 0.07, z));
  }
  out.push(slab("stoneB", spring + w / 2, h, F - 0.0, ends, 0.16), slab("stonePale", h - 0.13, h - 0.02, F + 0.05, ends, 0.2), ...arch("stonePale", "stoneB", w, 1.12, 0, -F + 0.02));
  if (!closed) {
    // an awning before one bay of three
    if (v === 2) for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "linen" : "awning", 0.128, 0.46, 0.025, -0.256 + i * 0.128, -F - 0.2, 0.93, 0, 0.42));
    return out;
  }
  out.push(...arch("stonePale", "stoneB", w, 1.12, 0, -F + 0.07, door ? "doorOak" : "stoneC", 0.05));
  if (door) out.push(box("dark", 0.018, 0.02, 1.08, 0, -F + 0.045, 0), ...[0.18, 0.5, 0.8].map((z) => box("wIron", 0.58, 0.025, 0.045, 0, -F + 0.045, z)), box("stonePale", 0.8, 0.24, 0.05, 0, -F - 0.12, 0));
  // blank but for a barred slit in one bay of three; ledgers waiting in another
  else if (v === 1) out.push(box("stonePale", 0.16, 0.04, 0.44, 0, -F + 0.045, 0.4), box("dark", 0.07, 0.05, 0.36, 0, -F + 0.04, 0.44), ...[0.52, 0.62, 0.72].map((z) => box("wIron", 0.09, 0.06, 0.016, 0, -F + 0.035, z)));
  else if (v === 2) out.push(...crate(-0.08, -F - 0.12, 0, 0.26), box("paper", 0.2, 0.17, 0.07, -0.08, -F - 0.12, 0.24), box("bookB", 0.18, 0.15, 0.05, -0.07, -F - 0.12, 0.31), box("bookR", 0.17, 0.14, 0.05, -0.09, -F - 0.12, 0.36));
  return out;
}

function hall(closed: boolean) {
  return (shape: TileShape, v: number, rng: Rng): Primitive[] => [
    ...paving(v, 3), ...onSides(shape, (ends, s) => arcade(ends, closed, shape.sides[s] === "door", (v + s) % 3)), ...angles(shape, () => [box("stoneB", 0.22, 0.22, ROOFS.market.z, F - 0.02, -F + 0.02, 0), box("stonePale", 0.27, 0.27, 0.12, F - 0.02, -F + 0.02, 0)]),
    ...(closed ? [box("dark", 1, 1, 0.02, 0, 0, 0.02)] : shape.sides.includes("door") ? [] : turned(STALLS[v](rng), ((outerSides(shape)[0] ?? 0) * Math.PI) / 2)),
  ];
}

/** The low wall of the salt store: stone, buttresses, air holes; the great door open on the salt. */
function saltSide(v: number, door: boolean, ends: Ends, rng: Rng): Primitive[] {
  const h = ROOFS.salt.z, at = ends.w ? -F + 0.02 : -0.5;
  const out: Primitive[] = [slab("stoneB", 0, h, F, ends, 0.12), slab("stoneDark", 0, 0.14, F + 0.03, ends, 0.14), slab("timber", h - 0.1, h, F + 0.04, ends, 0.14)];
  out.push(box("stonePale", 0.2, 0.26, 0.46, at, -F - 0.05, 0), box("stonePale", 0.16, 0.14, 0.3, at, -F, 0.46));
  if (door) {
    out.push(box("timber", 0.76, 0.06, 0.82, 0, -F - 0.02, 0), box("dark", 0.62, 0.07, 0.76, 0, -F - 0.03, 0), mound("salt", 0, -F - 0.06, 0, 0.29, 0.44), mound("saltB", 0.12, -F - 0.2, 0, 0.17, 0.18));
    out.push(...crossGable(ROOFS.salt, "larchDark", 0.94, 0.98, 0.72, F + 0.1), box("dark", 0.2, 0.03, 0.26, 0, -F - 0.225, 1.08));
    for (const s of [-1, 1]) out.push(box("doorOak", 0.05, 0.32, 0.76, s * 0.37, -F - 0.17, 0), box("wIron", 0.06, 0.3, 0.035, s * 0.37, -F - 0.17, 0.55));
  } else if (v === 0) out.push(...[-0.2, 0.2].map((x) => box("dark", 0.1, 0.03, 0.1, x, -F - 0.01, 0.52)));
  else if (v === 1) out.push(sack("linen", -0.14, -F - 0.16, 0, 0.23, rng), sack("linen", 0.08, -F - 0.17, 0, 0.22, rng), sack("linen", -0.03, -F - 0.16, 0.2, 0.2, rng));
  else out.push(...cask(-0.08, -F - 0.16, 0.34, 0.12), ...cask(0.18, -F - 0.17, 0.3, 0.11));
  return out;
}
const salt = (shape: TileShape, v: number, rng: Rng): Primitive[] => [box("mortar", 1, 1, 0.02, 0, 0, 0), ...onSides(shape, (ends, s) => saltSide((v + s) % 3, shape.sides[s] === "door", ends, rng)), ...angles(shape, () => [box("stonePale", 0.18, 0.18, ROOFS.salt.z - 0.05, F, -F, 0)])];

/**
 * The wall of the brick warehouse: pilasters from the ground to the eaves, blind arches, iron ties, an open bay at the
 * foot of some; the loading doors one above the other under a stepped gable and its hoist. `low`: one floor less.
 */
function wareSide(v: number, door: boolean, ends: Ends, rng: Rng, low: boolean): Primitive[] {
  const r = low ? ROOFS.wareLow : ROOFS.ware, h = r.z, at = ends.w ? -F + 0.02 : -0.5, y = -F - 0.012, floors = low ? [1.12] : [1.12, 1.98];
  const out: Primitive[] = [slab("brick", 0, h, F, ends, 0.12), slab("stoneB", 0, 0.3, F + 0.035, ends, 0.15), slab("stonePale", 0.3, 0.35, F + 0.05, ends, 0.15), slab("stonePale", h - 0.1, h, F + 0.07, ends, 0.18), slab("brickB", h - 0.24, h - 0.1, F + 0.03, ends, 0.15), slab("brickC", 1.0, 1.05, F + 0.015, ends, 0.13)];
  // the corner in dressed stones, a pilaster between two bays
  if (ends.w) for (let i = 0; i * 0.2 < h - 0.4; i++) out.push(box(i % 2 ? "stoneB" : "stonePale", i % 2 ? 0.2 : 0.26, i % 2 ? 0.26 : 0.2, 0.17, -F + 0.05, -F + 0.05, 0.35 + i * 0.2));
  else out.push(box("brickB", 0.17, 0.17, h - 0.24, at, -F + 0.02, 0));
  // patches: older and newer bricks, a stain under the eaves
  for (let i = 0; i < 9; i++) out.push(box(i % 2 ? "brickC" : "brickB", 0.12, 0.012, 0.045, rng() * 0.7 - 0.35, -F - 0.004, 0.42 + rng() * (h - 0.8)));
  const patch = 0.4 + rng() * (h - 1.1);
  out.push(box(v === 1 ? "brickC" : "brickD", 0.3, 0.01, 0.3, rng() * 0.3 - 0.15, -F - 0.002, patch), box(v === 1 ? "brickC" : "brickD", 0.2, 0.01, 0.42, rng() * 0.4 - 0.2, -F - 0.0025, patch - 0.05));
  if (!door) {
    if (v === 0) {
      out.push(...arch("brickC", "brickB", 0.5, h - 0.85, 0.5, y, "brickB", 0.045));
      for (const z of floors) out.push(box("wIron", 0.2, 0.03, 0.03, 0, y - 0.02, z), box("wIron", 0.03, 0.03, 0.2, 0, y - 0.02, z - 0.085));
    } else if (v === 1) {
      // a store open at the foot, its goods in the shade; slits for air above
      out.push(...arch("stonePale", "stoneB", 0.6, 0.8, 0, y, "dark"), ...crate(-0.12, -F - 0.16, 0, 0.26), ...cask(0.18, -F - 0.14, 0.3, 0.1), ...crate(-0.1, -F - 0.16, 0.22, 0.18));
      for (const z of floors) for (const x of [-0.18, 0, 0.18]) out.push(box("dark", 0.05, 0.03, 0.32, x, y, z + 0.06), box("stonePale", 0.09, 0.04, 0.03, x, y, z + 0.03));
    } else {
      out.push(...floors.flatMap((z) => arch("brickC", "stoneB", 0.34, 0.5, z, y, "brickD", 0.045)), box("zincC", 0.05, 0.05, h - 0.15, 0.36, -F - 0.03, 0), box("zinc", 0.11, 0.1, 0.09, 0.36, -F - 0.04, h - 0.2), ...floors.map((z) => box("wIron", 0.09, 0.07, 0.03, 0.36, -F - 0.03, z)));
    }
    return out;
  }
  out.push(...arch("stonePale", "stoneB", 0.54, 0.86, 0, y, "doorOak"), box("dark", 0.018, 0.03, 0.8, 0, y - 0.015, 0), ...[0.16, 0.5].map((z) => box("wIron", 0.5, 0.03, 0.04, 0, y - 0.015, z)));
  floors.forEach((z, i) => {
    const open = i === floors.length - 1;
    out.push(...arch("stonePale", "brickC", 0.4, 0.62, z, y, open ? "dark" : "doorOak"), box("stonePale", 0.58, 0.18, 0.055, 0, -F - 0.07, z - 0.055));
    if (open) out.push(...crate(-0.02, -F - 0.06, z, 0.22), ...[-0.3, 0.3].map((x) => box("doorOak", 0.17, 0.03, 0.52, x, y - 0.03, z)));
    else out.push(...[0.12, 0.34].map((d) => box("wIron", 0.36, 0.03, 0.03, 0, y - 0.015, z + d)));
  });
  // the stepped gable over the loading doors, its roof running back, the hoist
  out.push(...crossGable(r, "brick", 0.8, h - 0.02, 0.62, F - 0.02), box("dark", 0.2, 0.03, 0.26, 0, -F - 0.03, h + 0.08));
  for (const [x, z] of [[0.41, 0.2], [0.27, 0.42], [0.12, 0.64]]) for (const s of [-1, 1]) out.push(box("brick", 0.16, 0.12, z, s * x, -F + 0.01, h - 0.02), box("stonePale", 0.19, 0.16, 0.045, s * x, -F + 0.01, h - 0.02 + z));
  out.push(box("stonePale", 0.17, 0.16, 0.06, 0, -F + 0.01, h + 0.76), box("brick", 0.13, 0.12, 0.14, 0, -F + 0.01, h + 0.62));
  const hang = floors[floors.length - 1] - (v === 1 ? 0.75 : 0.3);
  out.push(box("timber", 0.08, 0.5, 0.09, 0, -F - 0.24, h + 0.42), rod([0, -F - 0.44, h + 0.42], [0, -F - 0.44, hang + 0.2], 0.013, 0.013, "rope", 4), ...crate(0, -F - 0.44, hang, 0.24));
  return out;
}
const wareHall = (low: boolean) => (shape: TileShape, v: number, rng: Rng): Primitive[] => [
  box("mortar", 1, 1, 0.02, 0, 0, 0), ...onSides(shape, (ends, s) => wareSide((v + s) % 3, shape.sides[s] === "door", ends, rng, low)),
  ...angles(shape, () => [box("brickB", 0.15, 0.15, (low ? ROOFS.wareLow : ROOFS.ware).z - 0.05, F, -F, 0), box("stoneB", 0.18, 0.18, 0.34, F, -F, 0)]),
];

/** What waits beside each kind of hall; its back is to the wall (S). */
const GOODS: Record<string, ((rng: Rng) => Primitive[])[]> = {
  market: [
    (r) => [...[-0.38, 0.38].flatMap((x) => [box("timber", 0.05, 0.05, 0.86, x, 0.26, 0), box("timber", 0.05, 0.05, 0.7, x, -0.22, 0)]), ...[0, 1, 2, 3, 4, 5].map((i) => box(i % 2 ? "linen" : "awning", 0.15, 0.62, 0.025, -0.375 + i * 0.15, 0.01, 0.78, 0, 0.3)), ...STALLS[1](r).slice(0, 6)],
    () => [...[-0.24, 0, 0.24].map((x) => box("glassG", 0.18, 0.03, 0.42, x, 0.12, 0.06, 0, -0.2)), box("timber", 0.86, 0.24, 0.06, 0, 0.12, 0), ...crate(0.2, -0.2, 0, 0.26)],
    (r) => [...crate(-0.22, 0.12, 0, 0.32), ...crate(0.14, 0.16, 0, 0.28), box("paper", 0.26, 0.24, 0.12, -0.22, 0.12, 0.29), sack("linen", 0.12, -0.18, 0, 0.22, r), ...cask(-0.18, -0.2, 0.3, 0.1)],
  ],
  salt: [
    (r) => [mound("salt", -0.08, 0.1, 0, 0.34, 0.4), mound("saltB", 0.24, -0.1, 0, 0.2, 0.2), sack("linen", -0.3, -0.24, 0, 0.2, r), rod([0.1, -0.2, 0.05], [0.0, 0.12, 0.62], 0.016, 0.016, "timber", 5)],
    (r) => [0, 1, 2, 3, 4].map((i) => sack("linen", -0.24 + (i % 3) * 0.24 + (i > 2 ? 0.12 : 0), 0.14, i > 2 ? 0.2 : 0, 0.24, r)), () => [...cask(-0.2, 0.14, 0.38, 0.14), ...cask(0.14, 0.16, 0.38, 0.14), ...cask(0, -0.14, 0.34, 0.12)],
  ],
  ware: [
    () => [...[0, 1, 2].flatMap((j) => Array.from({ length: 5 - j }, (_, i) => box(j % 2 ? "steelB" : "steel", 0.88, 0.075, 0.06, 0, -0.1 + j * 0.04 + i * 0.09, 0.05 + j * 0.065))), ...[-0.3, 0.3].map((x) => box("woodDark", 0.07, 0.48, 0.05, x, 0.08, 0))],
    () => [...crate(-0.2, 0.12, 0, 0.36), ...crate(0.18, 0.14, 0, 0.32), ...crate(-0.12, 0.14, 0.31, 0.28), ...crate(0.12, -0.22, 0, 0.22)], (r) => [...bin(["sand", "sandB"], 0, 0.1, 0.72, 0.5, 0.26, r), mound("sand", 0, 0.1, 0.2, 0.26, 0.24)],
  ],
};
const LEAN: ((rng: Rng) => Primitive[])[] = [() => [...crate(-0.2, 0.14, 0, 0.32), ...crate(0.16, 0.16, 0, 0.28), ...crate(-0.18, 0.14, 0.275, 0.24)], () => [...cask(-0.24, 0.18, 0.36, 0.13), ...cask(0.04, 0.18, 0.36, 0.13), ...cask(0.3, 0.16, 0.32, 0.11)], (r) => [0, 1, 2].map((i) => sack("linen", -0.26 + i * 0.26, 0.12, 0, 0.26, r))];

/** The quay crane: a mast on a stone drum, its jib and stay, the hook with a bale. */
const crane = (): Primitive[] => [
  cyl("stoneB", 0.34, 0.2, 0, 0.1, 0, 14), cyl("stonePale", 0.36, 0.05, 0, 0.1, 0.2, 14), box("timber", 0.13, 0.13, 1.5, 0, 0.1, 0.2), beam("timber", [0, 0.1, 0.6], [0.24, -0.36, 1.72], 0.09), beam("wIron", [0, 0.1, 1.68], [0.24, -0.36, 1.74], 0.03),
  rod([-0.12, 0.1, 0.5], [0.12, 0.1, 0.5], 0.09, 0.09, "wood", 10), ...[-0.15, 0.15].map((x) => box("wIron", 0.02, 0.26, 0.03, x, 0.1, 0.48)), rod([0.24, -0.36, 1.7], [0.24, -0.36, 0.62], 0.013, 0.013, "rope", 4), ...crate(0.24, -0.34, 0.4, 0.24),
];
const GEAR: ((rng: Rng) => Primitive[])[] = [
  () => [...[-0.24, 0.24].flatMap((x) => [box("stoneB", 0.05, 0.76, 0.3, x - 0.22, 0.04, 0), box("stoneB", 0.46, 0.06, 0.34, x, 0.42, 0)]), box("stoneB", 0.05, 0.76, 0.3, 0.46, 0.04, 0), mound("sand", -0.23, 0.08, 0.01, 0.24, 0.36), mound("salt", 0.23, 0.08, 0.01, 0.23, 0.3)],
  () => crane(),
  (r) => [...[0, 1, 2].flatMap((j) => Array.from({ length: 5 - j }, (_, i) => box(j % 2 ? "steelB" : "steel", 0.86, 0.075, 0.06, 0, -0.28 + j * 0.04 + i * 0.085, 0.06 + j * 0.065))), ...[-0.3, 0.3].map((x) => box("woodDark", 0.07, 0.46, 0.05, x, -0.1, 0.012)), ...bin(["steelB", "steel"], 0.02, 0.33, 0.5, 0.24, 0.2, r)],
];

/** The gate office: a stone kiosk, its counter, a copper roof. */
const kiosk = (): Primitive[] => [
  box("stoneB", 0.66, 0.6, 0.98, 0, 0.06, 0), box("stonePale", 0.74, 0.68, 0.1, 0, 0.06, 0), box("stonePale", 0.76, 0.7, 0.07, 0, 0.06, 0.95), box("dark", 0.4, 0.04, 0.38, 0, -0.245, 0.46), box("timber", 0.54, 0.22, 0.05, 0, -0.32, 0.42),
  { shape: "lathe", sides: 4, phase: Math.PI / 4, role: "verdigris", pos: [0, 0.06, 1.02], profile: [[0.58, 0], [0.34, 0.2], [0.1, 0.46], [0, 0.5]] } as Primitive, cyl("brass", 0.04, 0.12, 0, 0.06, 1.5, 8, 0.01),
];

export const warehouse4: BuildingArchetype = {
  id: "warehouse4",
  label: "Growing warehouses of age 4: market hall, archive, salt store, brick warehouse (kind)",
  defaults: { kind: "market", top: false, goods: false, age: 4, shade: { faceJitter: 0.03, heightAO: 0.12 } },
  palette: {
    ...bourg.palette,
    stoneB: "#c3b697", stoneC: "#a89b7f", stonePale: "#ddd3b8", stoneDark: "#8b8270", brick: "#a65f48", brickB: "#905040", brickC: "#bf7a5f", timber: "#7a5a3c", wood: "#8f6b45", woodDark: "#4a3423", woodNew: "#b88f5c", doorOak: "#6f4a2d", wIron: "#36393e", brass: "#d0a548", dark: "#201a17", rope: "#b79d6a",
    verdigris: "#7ba38f", verdigrisC: "#648a78", verdigrisR: "#4f6f60", larch: "#c2b8a4", larchC: "#a39883", larchR: "#857a67", larchDark: "#6d5f4d", zinc: "#5f7587", zincC: "#4d6071", zincR: "#8397a5",
    salt: "#f3f1ea", saltB: "#e4e1d7", sand: "#d9b978", sandB: "#c9a663", awning: "#b5644f", brickD: "#80483a", earth: "#a4977c", tuft: "#7f8f4e", leaf: "#739c4e", leafB: "#5e8643", bark: "#6a4f38", lit: "#e8c068", paper: "#efe6cf", bookR: "#9c3f35", bookB: "#3f5f86", glassG: "#8fc7b8", steel: "#8c98a3", steelB: "#6f7b87", linen: "#dccfa9", fibre: "#c9ae62",
    mortar: "#8d8574", pave: "#b9ae97", paveB: "#ada28b", paveC: "#c5baa3",
  },
  materials: {
    ...bourg.materials,
    stoneB: "rock", stoneC: "rock", stonePale: "rock", stoneDark: "rock", brick: "brickwork", brickB: "brickwork", brickC: "brickwork", brickD: "brickwork", earth: "rock", bark: "bark", timber: "wood", wood: "wood", woodDark: "wood", woodNew: "wood", doorOak: "wood", verdigris: "metal", verdigrisC: "metal", verdigrisR: "metal",
    larch: "wood", larchC: "wood", larchR: "wood", larchDark: "wood", zinc: "zinc", zincC: "zinc", zincR: "zinc", mortar: "rock", pave: "rock", paveB: "rock", paveC: "rock", glassG: "glass",
  },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const rng = rngOf(ctx.seed), v = lookOf(ctx.seed), kind = String(params.kind ?? "market");
    const halls: Record<string, typeof salt> = { market: hall(false), archive: hall(true), salt, ware: wareHall(false), warelow: wareHall(true) };
    const own = ROOFS[kind === "warelow" ? "wareLow" : kind];
    if (params.top) return topRoof(shape, own, v);
    if (params.goods) return GOODS[kind][v](rng);
    if (kind === "lean") return lean({ role: "larch", course: "larchC" }, "timber", 1.02, 0.76, LEAN[v](rng));
    if (kind === "link") return link({ role: "verdigris", course: "verdigrisC", ridge: "verdigrisR", under: "stonePale" }, "stoneB", "stonePale", 0.86, v);
    if (kind === "tree") return TREES[v](rng);
    if (halls[kind]) return [...halls[kind](shape, v, rng), ...hallRoof(shape, own)];
    const goods = kind === "gear" ? GEAR[v](rng) : kind === "base" ? kiosk() : kind === "yard" && outerSides(shape).length ? [] : kind === "yard" && v === 1 ? [...crate(-0.16, -0.1, 0.02, 0.28), ...cask(0.18, 0.02, 0.34, 0.12), ...crate(-0.12, 0.24, 0.02, 0.2)]
      : kind === "yard" && v === 2 ? [sack("linen", -0.14, 0, 0.02, 0.24, rng), sack("linen", 0.1, 0.04, 0.02, 0.22, rng), sack("linen", -0.02, 0.02, 0.2, 0.2, rng)] : [];
    return [...(kind === "yard" ? yardGround(shape, v, rng) : setts(shape, 4, v, rng)), ...goods];
  },
};
