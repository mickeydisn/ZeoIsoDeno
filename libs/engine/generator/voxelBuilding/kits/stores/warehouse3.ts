/**
 * The "warehouse3" kit: the storage halls of age 3 (grow_store3 and later), three tiles deep, shaped by what they
 * hold; nobody lives there. The parameter `kind` names the part: timber (an open hall on posts, beams stacked in it),
 * carts (the wheelwright's shed, low and open, wheels and carts), strong (the metal store, squat, ironbound), barn (the
 * great barn under its high roof), gear (ore bins, a treadwheel crane, scales), base, yard and path.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { bourg } from "../village/bourg.ts";
import { rod } from "../camp/camp.ts";
import { lookOf } from "../crafts/craft.ts";
import { beam, box, cyl, moved, type Rng, sack, turned } from "../drawing/hameauOutils.ts";
import { type Ends, outerSides, rngOf, slab } from "../village/house3.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { angles, beams, bin, cask, crate, crossGable, hallRoof, type HallRoof, ingots, lean, link, logPile, onSides, paving, scales, topRoof, TREES, wheel, yardGround } from "./warehouse.ts";
import { setts } from "./storeWays.ts";

const F = 0.45;

const ROOFS: Record<string, HallRoof> = {
  timber: { deep: 3, z: 1.12, pitch: 0.72, eave: 0.14, role: "tileT", course: "tileTC", ridge: "tileTR", under: "woodDark" },
  carts: { deep: 3, z: 0.92, pitch: 0.58, eave: 0.12, role: "shingle", course: "shingleC", ridge: "woodDark", under: "woodDark" },
  strong: { deep: 3, z: 0.94, pitch: 0.44, eave: 0.09, role: "flag", course: "flagC", ridge: "stonePale", under: "stonePale" },
  barn: { deep: 3, z: 1.3, pitch: 1.32, eave: 0.13, role: "moss", course: "mossC", ridge: "mossR", under: "woodDark" },
};

/** The posts of an open side along N: on stone pads, braced to the plate; the corner post once. */
function posts(h: number, ends: Ends, w = 0.1): Primitive[] {
  const out: Primitive[] = [], x0 = ends.w ? -F : -0.5, x1 = ends.e ? F : 0.5;
  out.push(box("oak", x1 - x0 + 0.06, 0.1, 0.11, (x0 + x1) / 2, -F, h - 0.13));
  for (const x of [x0, 0]) {
    out.push(box("stonePale", w + 0.09, w + 0.09, 0.1, x, -F, 0), box("oak", w, w, h - 0.1, x, -F, 0.1));
    for (const d of [-1, 1]) if (x !== x0 || !ends.w || d > 0) out.push(beam("oak", [x, -F, h - 0.42], [x + d * 0.24, -F, h - 0.1], 0.05));
  }
  return out;
}

/** The post in the angle of a wing. */
const corner = (h: number): Primitive[] => [box("stonePale", 0.18, 0.18, 0.1, F, -F, 0), box("oak", 0.1, 0.1, h - 0.1, F, -F, 0.1)];

/** What lies on the floor of the open hall: the stock along the eaves and inside. */
const STACKS: ((rng: Rng) => Primitive[])[] = [
  () => beams(0, -0.02, 0.02, 0.9, 5, 5),
  () => [...logPile(0, -0.12, 0.02, 0.92), ...beams(0, 0.26, 0.02, 0.86, 2, 3)],
  () => [...beams(0, 0.14, 0.02, 0.9, 3, 6), ...[0, 1, 2, 3].map((i) => box(i % 2 ? "timberB" : "timberNew", 0.88, 0.24, 0.035, 0, -0.2, 0.05 + i * 0.055))],
];

function timber(shape: TileShape, v: number, rng: Rng): Primitive[] {
  const outer = outerSides(shape), door = shape.sides.indexOf("door");
  const out: Primitive[] = [...paving(v), ...onSides(shape, (ends) => posts(ROOFS.timber.z, ends)), ...angles(shape, () => corner(ROOFS.timber.z))];
  // the way in: a clear bay, the crab of beams that is being unloaded
  const goods = door >= 0 ? [...moved(beams(0, 0, 0.3, 0.98, 3, 2), 0, -0.26), ...wheel(-0.2, -0.46, 0.17), ...wheel(0.22, -0.46, 0.17), ...beams(0, 0.28, 0.02, 0.9, 3, 5)] : STACKS[v](rng);
  return [...out, ...turned(goods, ((outer[0] ?? 0) * Math.PI) / 2)];
}

/** A cart on two wheels, its shafts down. */
const cart = (y: number, load: Primitive[]): Primitive[] => [
  box("wood", 0.56, 0.3, 0.05, 0, y, 0.24), ...[-0.15, 0.15].map((d) => box("woodDark", 0.58, 0.03, 0.13, 0, y + d, 0.28)), ...wheel(0, y - 0.2, 0.19), ...wheel(0, y + 0.2, 0.19),
  ...[-0.12, 0.12].map((d) => rod([0.26, y + d, 0.26], [0.5, y + d, 0.06], 0.02, 0.02, "wood", 5)), ...load,
];

function carts(shape: TileShape, v: number, rng: Rng): Primitive[] {
  const outer = outerSides(shape), door = shape.sides.indexOf("door");
  const out: Primitive[] = [...paving(v), ...onSides(shape, (ends) => posts(ROOFS.carts.z, ends, 0.085)), ...angles(shape, () => corner(ROOFS.carts.z))];
  const leaning = [-0.27, 0, 0.27].flatMap((x, i) => wheel(x, -0.3 + 0.03 * i, 0.19 - 0.02 * (i % 2)));
  const inside = [cart(-0.1, [sack("linen", -0.1, -0.1, 0.29, 0.18, rng)]), [...leaning, ...[0.02, 0.14, 0.26].map((y) => wheel(0.05, y, 0.21)).flat()], [...cart(0.02, []), ...wheel(-0.3, -0.36, 0.18)]][v];
  const goods = door >= 0 ? [...cart(-0.34, [...cask(-0.1, -0.34, 0.24, 0.09, 0.29), ...crate(0.12, -0.34, 0.29, 0.16)]), ...wheel(-0.3, 0.2, 0.22), ...wheel(0.2, 0.24, 0.22)] : inside;
  return [...out, ...turned(goods, ((outer[0] ?? 0) * Math.PI) / 2)];
}

/** The thick wall of the metal store: a battered foot, great blocks, iron cramps, its corner pier. */
function strongSide(v: number, door: boolean, ends: Ends, rng: Rng): Primitive[] {
  const h = ROOFS.strong.z, out: Primitive[] = [slab("stone", 0, h, F, ends, 0.12), slab("stoneDark", 0, 0.2, F + 0.045, ends, 0.16), slab("stoneHi", h - 0.12, h, F + 0.04, ends, 0.16)];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) out.push(box(["stoneHi", "stoneDeep", "stone"][(i + j * 2 + v) % 3], 0.29, 0.014, 0.135, -0.33 + i * 0.32 + (j % 2 ? 0.05 : -0.03), -F - 0.004, 0.22 + j * 0.15));
  out.push(ends.w ? box("stonePale", 0.24, 0.24, h - 0.04, -F + 0.06, -F + 0.06, 0) : box("stoneHi", 0.17, 0.15, h * 0.8, -0.5, -F - 0.02, 0));
  if (door) {
    out.push(box("stonePale", 0.62, 0.09, 0.76, 0, -F - 0.02, 0), box("ironDoor", 0.42, 0.07, 0.64, 0, -F - 0.045, 0), box("stoneHi", 0.76, 0.13, 0.12, 0, -F - 0.03, 0.72));
    for (const z of [0.1, 0.3, 0.5]) out.push(box("wIron", 0.42, 0.03, 0.045, 0, -F - 0.085, z), ...[-0.15, -0.05, 0.05, 0.15].map((x) => box("brass", 0.022, 0.03, 0.022, x, -F - 0.1, z + 0.012)));
    out.push(box("wIron", 0.08, 0.05, 0.1, 0.12, -F - 0.1, 0.38), ...ingots("copper", -0.36, -F - 0.17, 0, 4));
  } else if (v === 2) out.push(...[0, 1].flatMap((i) => [box("oreCopper", 0.2, 0.16, 0.13, -0.2 + i * 0.28, -F - 0.14, 0), box("wood", 0.24, 0.2, 0.09, -0.2 + i * 0.28, -F - 0.14, 0)]));
  else if (v === 0) out.push(box("dark", 0.2, 0.03, 0.07, 0, -F - 0.01, 0.62), ...[-0.05, 0.05].map((x) => box("wIron", 0.015, 0.03, 0.08, x, -F - 0.02, 0.615)));
  else if (v === 1) out.push(...ingots("copper", -0.14, -F - 0.17, 0, 4), ...ingots("bronze", 0.18, -F - 0.17, 0, 3));
  return out;
}

const strong = (shape: TileShape, v: number, rng: Rng): Primitive[] => [box("mortar", 1, 1, 0.02, 0, 0, 0), ...onSides(shape, (ends, s) => strongSide((v + s) % 3, shape.sides[s] === "door", ends, rng)), ...angles(shape, () => [box("stonePale", 0.16, 0.16, ROOFS.strong.z - 0.04, F, -F, 0)])];

/** The great barn's wall: a stone foot, dark boards, a buttress for each bay; the cart door as high as the wall under its porch. */
function barnSide(v: number, door: boolean, ends: Ends, rng: Rng): Primitive[] {
  const h = ROOFS.barn.z, x0 = ends.w ? -F : -0.5, x1 = ends.e ? F : 0.5;
  const out: Primitive[] = [slab("stone", 0, 0.42, F + 0.02, ends, 0.13), slab("stonePale", 0.4, 0.45, F + 0.04, ends, 0.13), slab("boards", 0.45, h, F, ends, 0.1), slab("oak", h - 0.1, h, F + 0.03, ends, 0.12)];
  for (let x = x0 + 0.08; x < x1; x += 0.12) out.push(box("boardsB", 0.02, 0.02, h - 0.55, x, -F - 0.006, 0.45));
  const at = ends.w ? -F + 0.02 : -0.5;
  out.push(box("stoneHi", 0.2, 0.26, 0.5, at, -F - 0.05, 0), box("stonePale", 0.22, 0.28, 0.05, at, -F - 0.05, 0.5), box("stoneHi", 0.16, 0.14, 0.42, at, -F, 0.55), box("stonePale", 0.18, 0.17, 0.045, at, -F, 0.97));
  if (door) {
    out.push(box("oak", 0.78, 0.08, 1.12, 0, -F - 0.03, 0), box("door", 0.64, 0.08, 1.04, 0, -F - 0.05, 0), box("dark", 0.02, 0.02, 1.02, 0, -F - 0.095, 0));
    for (const s of [-1, 1]) out.push(beam("oak", [s * 0.3, -F - 0.1, 0.12], [s * 0.04, -F - 0.1, 0.92], 0.04), ...[0.1, 0.92].map((z) => box("wIron", 0.27, 0.025, 0.04, s * 0.17, -F - 0.1, z)));
    // the porch: a gable as wide as the carts, on two struts, its hoist for the hay
    out.push(...[-0.42, 0.42].map((x) => beam("oak", [x, -F, 0.86], [x, -F - 0.22, 1.2], 0.05)), ...crossGable(ROOFS.barn, "boards", 0.96, 1.2, 0.74, F + 0.12), box("dark", 0.26, 0.03, 0.3, 0, -F - 0.24, 1.32), box("oak", 0.07, 0.34, 0.07, 0, -F - 0.3, 1.72), rod([0, -F - 0.44, 1.72], [0, -F - 0.44, 1.2], 0.012, 0.012, "rope", 4));
  } else if (v === 1) out.push(...crate(-0.12, -F - 0.17, 0, 0.24), ...cask(0.17, -F - 0.17, 0.32, 0.11), ...crate(-0.1, -F - 0.17, 0.21, 0.17));
  else if (v === 2) out.push(...[0, 1, 2].flatMap((i) => [sack("linen", -0.16 + i * 0.17, -F - 0.15, 0, 0.2, rng)]), sack("fibre", -0.06, -F - 0.15, 0.17, 0.18, rng));
  return out;
}
const barn = (shape: TileShape, v: number, rng: Rng): Primitive[] => [box("mortar", 1, 1, 0.02, 0, 0, 0), ...onSides(shape, (ends, s) => barnSide((v + s) % 3, shape.sides[s] === "door", ends, rng)), ...angles(shape, () => [box("stone", 0.14, 0.14, 0.44, F, -F, 0), box("oak", 0.11, 0.11, ROOFS.barn.z - 0.44, F, -F, 0.44)])];

/** The treadwheel crane: a great wheel in its frame, the jib, the rope and what it lifts. */
const crane = (): Primitive[] => [
  box("woodDark", 0.86, 0.5, 0.06, 0, 0.12, 0), ...[-0.1, 0.34].flatMap((y) => [beam("oak", [-0.36, y, 0], [-0.08, y, 0.98], 0.06), beam("oak", [0.2, y, 0], [-0.08, y, 0.98], 0.06)]),
  ...wheel(-0.08, 0.06, 0.4, 0.06), ...wheel(-0.08, 0.2, 0.4, 0.06), ...Array.from({ length: 10 }, (_, i) => box("timberB", 0.1, 0.15, 0.02, -0.08 + Math.cos(i * 0.628) * 0.37, 0.13, 0.45 + Math.sin(i * 0.628) * 0.37)),
  beam("oak", [-0.08, 0.12, 0.5], [0.3, -0.24, 1.5], 0.08), beam("oak", [-0.2, 0.2, 0.96], [0.2, -0.14, 1.24], 0.05), rod([0.3, -0.24, 1.48], [0.3, -0.24, 0.5], 0.012, 0.012, "rope", 4), ...beams(0.24, -0.26, 0.3, 0.42, 2, 2),
];
const GEAR: ((rng: Rng) => Primitive[])[] = [
  (r) => [...bin(["oreCopper", "stoneDark", "oreGreen"], -0.2, 0.08, 0.42, 0.56, 0.3, r), ...bin(["oreGreen", "oreCopper", "stone"], 0.25, 0.08, 0.38, 0.56, 0.24, r), ...ingots("copper", 0.1, -0.36, 0.02, 2)],
  () => crane(),
  () => [...scales(0, 0.02, 0.86), ...ingots("bronze", -0.32, 0.32, 0.02, 3), ...crate(0.3, 0.32, 0.02, 0.24)],
];
/** What waits beside each kind of hall; its back is to the wall (S). */
const GOODS: Record<string, ((rng: Rng) => Primitive[])[]> = {
  timber: [
    () => beams(0, 0.1, 0, 0.92, 5, 4), () => logPile(0, 0.12, 0, 0.92),
    () => [...[-0.24, 0.24].flatMap((x) => [beam("woodDark", [x, -0.16, 0], [x, 0.16, 0.36], 0.045), beam("woodDark", [x, 0.16, 0], [x, -0.16, 0.36], 0.045)]), box("timberNew", 0.94, 0.1, 0.1, 0, 0, 0.3), ...beams(0, 0.34, 0, 0.86, 2, 2)],
  ],
  carts: [
    (r) => cart(0, [sack("linen", -0.12, 0, 0.29, 0.2, r), sack("fibre", 0.12, 0.02, 0.29, 0.18, r)]),
    () => [...[-0.26, 0.02, 0.28].flatMap((x, i) => wheel(x, 0.32 - i * 0.05, 0.2 - 0.02 * i)), ...wheel(-0.1, 0.06, 0.17)], () => cart(0.04, cask(0, 0.04, 0.28, 0.12, 0.29)),
  ],
  strong: [
    (r) => [...bin(["oreCopper", "stoneDark", "oreGreen"], 0, 0.08, 0.7, 0.5, 0.26, r)], () => [...scales(0, 0.16, 0.8), ...ingots("copper", -0.3, -0.2, 0, 3)],
    () => [...ingots("copper", -0.2, 0.12, 0, 5), ...ingots("bronze", 0.16, 0.16, 0, 4), ...crate(0.12, -0.24, 0, 0.24)],
  ],
  barn: [
    (r) => [0, 1, 2, 3, 4].map((i) => sack(i % 2 ? "fibre" : "linen", -0.26 + (i % 3) * 0.25, 0.16 - Math.floor(i / 3) * 0.26, 0, 0.24, r)), () => [...cask(-0.22, 0.16, 0.36, 0.13), ...cask(0.1, 0.18, 0.36, 0.13), ...cask(-0.06, -0.12, 0.34, 0.12), ...crate(0.28, -0.12, 0, 0.24)],
    () => [0, 1, 2, 3].flatMap((i) => [box("straw", 0.4, 0.24, 0.2, -0.2 + (i % 2) * 0.42 * (i < 2 ? 1 : 0.5), 0.14, Math.floor(i / 2) * 0.2), box("rope", 0.03, 0.25, 0.205, -0.2 + (i % 2) * 0.42 * (i < 2 ? 1 : 0.5), 0.14, Math.floor(i / 2) * 0.2)]),
  ],
};
/** Under the lean-to. */
const LEAN: ((rng: Rng) => Primitive[])[] = [() => [...beams(0, 0.14, 0, 0.9, 4, 3)], (r) => [...wheel(-0.2, 0.2, 0.22), ...cask(0.22, 0.16, 0.32, 0.12), sack("linen", 0.1, -0.12, 0, 0.2, r)], () => [...crate(-0.2, 0.14, 0, 0.3), ...crate(0.16, 0.16, 0, 0.26), ...crate(-0.18, 0.14, 0.255, 0.22)]];
/** What stands on a ridge here and there: a louvre for the smoke and the damp. */
function louvre(z: number, r: HallRoof): Primitive[] {
  return [box("boards", 0.34, 0.3, 0.26, 0, 0, z - 0.1), ...[-1, 1].flatMap((s) => [0, 1].map((i) => box("dark", 0.28, 0.02, 0.04, 0, s * 0.155, z + 0.02 + i * 0.07))), box(r.role, 0.46, 0.27, 0.04, 0, -0.1, z + 0.19, 0, 0.6), box(r.role, 0.46, 0.27, 0.04, 0, 0.1, z + 0.19, 0, -0.6), box(r.ridge, 0.48, 0.07, 0.05, 0, 0, z + 0.27)];
}

const YARD: ((rng: Rng) => Primitive[])[] = [
  () => [],
  (r) => [...crate(-0.18, -0.12, 0.02, 0.26), ...crate(0.14, -0.16, 0.02, 0.2), sack("linen", 0.1, 0.18, 0.02, 0.2, r)],
  () => cart(0, beams(0, 0, 0.29, 0.5, 2, 1)),
];

/** The weigh house of the gate: a tiled canopy over the scales and the clerk's desk. */
const booth = (): Primitive[] => [
  ...[-0.36, 0.36].flatMap((x) => [-0.3, 0.3].map((y) => box("oak", 0.075, 0.075, 0.96, x, y, 0))), ...scales(0.02, 0.06, 0.8), box("wood", 0.5, 0.16, 0.36, 0, -0.28, 0), box("oak", 0.56, 0.2, 0.04, 0, -0.28, 0.36),
  { shape: "lathe", sides: 4, phase: Math.PI / 4, role: "tileT", pos: [0, 0, 0.95], profile: [[0.72, 0], [0.1, 0.42], [0, 0.44]] } as Primitive, cyl("tileTR", 0.05, 0.14, 0, 0, 1.36, 8, 0.02),
];

export const warehouse3: BuildingArchetype = {
  id: "warehouse3",
  label: "Growing warehouses of age 3: timber hall, wheelwright's shed, metal store, great barn (kind)",
  defaults: { kind: "timber", top: false, goods: false, age: 3, shade: { faceJitter: 0.035, heightAO: 0.12 } },
  palette: {
    ...bourg.palette,
    stone: "#a39b8a", stoneHi: "#b7af9c", stoneDeep: "#918a7a", stoneDark: "#6d675c", stonePale: "#c9c1ab", oak: "#6b4a2f", wood: "#8f6b45", woodDark: "#4a3423", woodNew: "#b88f5c", timberNew: "#d2a869", timberB: "#bb8f52", bark: "#6a4f38",
    boards: "#75563c", boardsB: "#5b412c", door: "#8a5f38", ironDoor: "#5a4a3c", wIron: "#3f4145", brass: "#c99a3e", copper: "#c8743f", bronze: "#b08a3f", oreCopper: "#b06a3c", oreGreen: "#5e9a7e", rope: "#b79d6a", linen: "#cdbb92", fibre: "#c9ae62", dark: "#1f1814",
    tileT: "#b8623c", tileTC: "#9a4d2e", tileTR: "#83401f", shingle: "#a08258", shingleC: "#846842", flag: "#9c988c", flagC: "#7f7b70", moss: "#717655", mossC: "#5b6043", mossR: "#4b4f38",
    mortar: "#6b655a", pave: "#968f80", earth: "#8d8069", tuft: "#7f8f4e", leaf: "#6f9a4a", leafB: "#5b8440", straw: "#d0ae55", lit: "#e0b45c", paveB: "#898273", paveC: "#a29b8b",
  },
  materials: {
    ...bourg.materials,
    stone: "rock", stoneHi: "rock", stoneDeep: "rock", stoneDark: "rock", stonePale: "rock", oak: "wood", wood: "wood", woodDark: "wood", woodNew: "wood", timberNew: "wood", timberB: "wood", bark: "bark", boards: "wood", boardsB: "wood", door: "wood", ironDoor: "wood",
    tileT: "tiles", tileTC: "tiles", tileTR: "tiles", shingle: "wood", shingleC: "wood", flag: "rock", flagC: "rock", moss: "tiles", mossC: "tiles", mossR: "tiles", mortar: "rock", earth: "rock", straw: "wood", pave: "rock", paveB: "rock", paveC: "rock",
  },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const rng = rngOf(ctx.seed), v = lookOf(ctx.seed), kind = String(params.kind ?? "timber");
    const halls: Record<string, typeof timber> = { timber, carts, strong, barn };
    const own = ROOFS[kind], line = outerSides(shape).length === 2 && !shape.sides.includes("door");
    if (params.top) return [...topRoof(shape, own, v), ...(line && v === 1 && kind !== "strong" ? turned(louvre(own.z + own.pitch * (1.5 + own.eave), own), Math.PI / 2) : [])];
    if (params.goods) return GOODS[kind][v](rng);
    if (halls[kind]) return [...halls[kind](shape, v, rng), ...hallRoof(shape, ROOFS[kind])];
    if (kind === "lean") return lean(ROOFS.carts, "oak", 0.98, 0.72, LEAN[v](rng));
    if (kind === "link") return link({ ...ROOFS.carts, ridge: "woodDark" }, "boards", "oak", 0.82, v);
    if (kind === "tree") return TREES[v](rng);
    if (kind === "yard") return [...yardGround(shape, v, rng), ...(v === 1 && !outerSides(shape).length ? YARD[1](rng) : [])];
    return [...setts(shape, 5, v, rng), ...(kind === "gear" ? GEAR[v](rng) : kind === "base" ? booth() : [])];
  },
};
