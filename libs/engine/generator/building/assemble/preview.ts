/**
 * A kit on its own: a small building of one layer that wears it, to see it in 2D or 3D without a real building. Pure.
 */
import type { LookConf } from "../../../asset/voxelBuilding/types.ts";
import type { BuildingConfig } from "../types.ts";
import { assembleBuilding, assembleLook, type BuildingParts } from "./assemble.ts";
import { ASSEMBLE_VERSION, type BuildingRecipe, type KitRole, type Layer3d } from "./types.ts";

/** The graph of one layer that shows each role, and that layer. */
export const PREVIEW_GRAPH: Record<KitRole, { graph: string; layer: string }> = {
  house: { graph: "_preset-house", layer: "H" },
  hut: { graph: "cabane", layer: "H" },
  fence: { graph: "_preset-fence", layer: "F" },
  corridor: { graph: "_preset-corridor", layer: "C" },
  yard: { graph: "_preset-ground", layer: "0" },
};

/** The building that shows a kit; null when the graph of its role is not there. */
export function kitPreview(
  role: KitRole,
  wear: { kit?: string; kit3d?: Layer3d },
  parts: BuildingParts,
): { config: BuildingConfig | null; look: LookConf | null; problems: string[] } {
  const { graph, layer } = PREVIEW_GRAPH[role];
  const recipe: BuildingRecipe = {
    version: ASSEMBLE_VERSION,
    name: "preview",
    description: "",
    graph,
    growth: { phases: structuredClone(parts.graphs[graph]?.phases ?? []) },
    layers: { [layer]: wear },
  };
  const flat = assembleBuilding("preview", recipe, parts), solid = assembleLook("preview", recipe, parts);
  return { config: flat.config, look: solid.look, problems: wear.kit3d ? solid.problems : flat.problems };
}
