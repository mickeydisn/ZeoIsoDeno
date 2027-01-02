/**
 * The kit "props": the lights and the stones of the dungeons (dungeonsProps.ts), each alone, for the decor the player
 * sets, and a small crystal out of the ground, its colour given by the palette (core/placed/decor.ts). Pure.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { DUNGEON_PALETTE } from "./dungeons.ts";
import { DUNGEON_PROPS, type DungeonProps } from "./dungeonsProps.ts";
import { rock, rod } from "../homes/homesTools.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";

/** Four points of crystal leaning out of three stones; low: a person steps over the small ones. */
function crystal(): Primitive[] {
  const rng = subRng(7, "crystal");
  const shard = (x: number, y: number, dx: number, dy: number, h: number, r: number, role: string): Primitive[] => {
    const at = (k: number): [number, number, number] => [x + dx * k, y + dy * k, h * k];
    return [rod(at(0), at(0.68), r * 0.8, r, role, 6), rod(at(0.68), at(1), r, 0.004, role === "crystal" ? "crystalB" : "crystal", 6)];
  };
  return [
    rock("granite", -0.13, 0.04, 0.03, 0.12, 0.1, 0.07, rng, 0.2, 0), rock("lichenB", 0.13, 0.08, 0.02, 0.1, 0.09, 0.06, rng, 0.2, 0), rock("granite", 0.03, -0.14, 0.02, 0.11, 0.08, 0.06, rng, 0.2, 0),
    ...shard(0, 0.02, 0.03, 0.02, 0.56, 0.085, "crystal"), ...shard(-0.09, -0.02, -0.13, 0, 0.35, 0.06, "crystalB"),
    ...shard(0.1, -0.01, 0.13, -0.03, 0.29, 0.055, "crystal"), ...shard(0, -0.11, -0.01, -0.1, 0.2, 0.045, "crystalB"),
  ];
}

export const props: BuildingArchetype = {
  id: "props",
  label: "Lights and stones of the dungeons (of, kind)",
  defaults: { of: "camp", kind: "light", shade: { faceJitter: 0, heightAO: 0 } },
  palette: { ...DUNGEON_PALETTE, crystal: "#f4f8ff", crystalB: "#cfd9ea" },
  materials: {},
  generate(params: ParamTree, _shape: TileShape, _ctx: KitContext): Primitive[] {
    const of = String(params.of), kind = String(params.kind);
    if (kind === "crystal") return crystal();
    return (DUNGEON_PROPS as Record<string, DungeonProps>)[of]?.[kind as keyof DungeonProps]?.(subRng(7, `${of} ${kind}`)) ?? [];
  },
};
