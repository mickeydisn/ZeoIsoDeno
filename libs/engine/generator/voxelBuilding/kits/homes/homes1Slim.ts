/**
 * The homes of age 1 as houses two tiles wide: four kinds of huts, each drawn on the 8 tiles of a house (blockCells.ts,
 * `slimShape`). Two kinds of one group share the section
 * of every joint, so they may share a house. The kinds `hut`, `oval`, `twin` and
 * `longhut` of the growing homes (quarters/home1.json), in this order. Pure.
 */
import type { TileShape } from "../../types.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { albumCell, SLIM_CELL_COUNT } from "../houses/blockCells.ts";
import { earthHut, mammothHut, thatchHut } from "./huts/great.ts";
import { ringShelter } from "./huts/ring.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import type { ParamTree } from "../../types.ts";

export interface HutKind {
  /** The kinds of one group may share a house. */
  group: "mound" | "thatch" | "ring";
  draw(cell: number, rng: () => number): Primitive[];
}
export const HOMES1_SLIM: Readonly<Record<string, HutKind>> = {
  thatchHut: { group: "thatch", draw: thatchHut },
  mammothHut: { group: "mound", draw: mammothHut },
  earthHut: { group: "mound", draw: earthHut },
  ringShelter: { group: "ring", draw: ringShelter },
};

export const homes1Slim: BuildingArchetype = {
  id: "homes1Slim",
  label: "Homes of age 1 two tiles wide: huts that hold together (kind)",
  defaults: { kind: "thatchHut", album: true, cell: -1, shade: { faceJitter: 0.04, heightAO: 0.14 } },
  palette: {
    sand: "#b4905e", sandB: "#a98553", mud: "#c08a5c", mudB: "#ad7a4f", mudC: "#cc986a", bark: "#6d4d33", barkB: "#83603f", cut: "#e0b87a", dark: "#241c18",
    straw: "#dcb458", strawB: "#cda146", strawC: "#e8c672", strawD: "#a87f35", rope: "#d9c8a4", reed: "#b99c5a", birch: "#cdbfa4", birchB: "#baab8f", birchC: "#dccfb6", birchD: "#5d534a", wattle: "#7f5f45", wattleB: "#6c4f39", glow: "#ffb23e",
    hide: "#a9764c", hideB: "#8f603c", tentC: "#e8d2a9", ochre: "#b8472a",
    fur: "#6b4530", furB: "#573625", furC: "#7d553b", bone: "#f1ead8", boneB: "#ddd2b8",
    turf: "#75a04b", turfB: "#648d40", turfC: "#8bb55a", soil: "#6f5238", soilB: "#5f4531", stone: "#a7a59c", stoneB: "#8f8d86", stoneC: "#bdbab0", leaf: "#5f9c46", leafB: "#4b8038", leafC: "#7fb858", flower: "#f3d765",
    clay: "#b9683f", clayB: "#9d5533", berry: "#c23f4a", meat: "#a8463a", fish: "#b9c2c4", ash: "#4a4644", fire: "#f08a2a", flame: "#ffd45e",
  },
  materials: {
    ...Object.fromEntries(["bark", "barkB", "birch", "birchB", "birchC"].map((r) => [r, "bark"])), ...Object.fromEntries(["hide", "hideB", "tentC", "fur", "furB", "furC", "ochre"].map((r) => [r, "hide"])),
    ...Object.fromEntries(["bone", "boneB"].map((r) => [r, "bone"])), ...Object.fromEntries(["stone", "stoneB", "stoneC"].map((r) => [r, "rock"])),
  },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const { draw } = HOMES1_SLIM[String(params.kind)] ?? HOMES1_SLIM.thatchHut;
    return albumCell(params, shape, ctx, (cell) => {
      if (cell >= SLIM_CELL_COUNT) return [];
      let s = (ctx.seed * 31 + cell * 977) | 0;
      return draw(cell, () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000);
    });
  },
};
