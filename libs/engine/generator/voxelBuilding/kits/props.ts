/** The kit "props": the lights and the stones of the dungeons (dungeonsProps.ts), each alone, for the decor the player sets. Pure. */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { DUNGEON_PALETTE } from "./dungeons.ts";
import { DUNGEON_PROPS, type DungeonProps } from "./dungeonsProps.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

export const props: BuildingArchetype = {
  id: "props",
  label: "Lights and stones of the dungeons (of, kind)",
  defaults: { of: "camp", kind: "light", shade: { faceJitter: 0, heightAO: 0 } },
  palette: DUNGEON_PALETTE,
  materials: {},
  generate(params: ParamTree, _shape: TileShape, _ctx: KitContext): Primitive[] {
    const of = String(params.of), kind = String(params.kind);
    return (DUNGEON_PROPS as Record<string, DungeonProps>)[of]?.[kind as keyof DungeonProps]?.(subRng(7, `${of} ${kind}`)) ?? [];
  },
};
