/**
 * The "warehouse3line" kit: the parts of the age 3 storage halls that are a line one tile wide, drawn with the pieces of
 * a corridor (path, turn, junction, entrance): the top of a hall three tiles deep, which turns and forks with it, and
 * the covered links of ages 3 and 4 from hall to hall. The parameter `kind` as in kits/stores/warehouse3.ts and
 * kits/stores/warehouse4.ts, whose drawings, colours and materials these are; `age` says which.
 */
import type { Primitive } from "../../../../libs/engine/asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../../../../libs/engine/generator/voxelBuilding/types.ts";
import type { BuildingArchetype, KitContext } from "../../../../libs/engine/generator/voxelBuilding/kits/kit.ts";
import { warehouse3 } from "../../../../libs/engine/generator/voxelBuilding/kits/stores/warehouse3.ts";
import { warehouse4 } from "../../../../libs/engine/generator/voxelBuilding/kits/stores/warehouse4.ts";

export const warehouseLine: BuildingArchetype = {
  id: "warehouseline",
  label: "Growing warehouses: the ridges of age 3 halls, the covered links (kind, age)",
  defaults: { kind: "timber", top: false, goods: false, age: 3, shade: { faceJitter: 0.035, heightAO: 0.12 } },
  palette: { ...warehouse4.palette, ...warehouse3.palette },
  materials: { ...warehouse4.materials, ...warehouse3.materials },
  generate: (params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] => (params.age === 4 ? warehouse4 : warehouse3).generate(params, shape, ctx),
};
