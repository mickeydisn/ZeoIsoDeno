/**
 * Assembly of the map runtime model.
 * Map-specific classes stay in map/; world and building dependencies are wired here.
 */
import { MapStore } from "@iso-engine/map/store.ts";
import type { MapSync } from "@iso-engine/map/sync.ts";
import { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import { GameTile } from "@iso-game/map/gameTile.ts";
import { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import { registerGameActions } from "@iso-game/map/gameActions.ts";
import type { World } from "@iso-game/world/world.ts";
import type { BuildingActions } from "@iso-game/generators/building/buildingActions.ts";

export type MapModel = {
  world: World;
  map: MapStore;
  actions: MapActions;
  buildActions: BuildingActions;
};

export type MapModelSetup = (context: {
  map: MapStore;
  actions: MapActions;
}) => { world: World; buildActions: BuildingActions };

export function createMapModel(
  setup?: MapModelSetup,
  sync?: MapSync,
): MapModel {
  const map = new MapStore(new GeneratorSource(), {
    sync,
    tileFactory: (m, x, y, cx, cy, cell) => new GameTile(m, x, y, cx, cy, cell),
  });
  const actions = new MapActions(map);
  registerGameActions(actions);
  if (!setup) throw new Error("createMapModel requires setup dependencies");
  const { world, buildActions } = setup({ map, actions });
  return { world, map, actions, buildActions };
}
