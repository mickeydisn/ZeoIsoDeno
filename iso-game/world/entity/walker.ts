/** The iso game's entity as the 3D sees it (`Walker`): the only door from the 3D to the 2D entities. */
import type { MapStore } from "@iso-engine/map/store.ts";
import type { Walker } from "../../core/walker.ts";
import type { World } from "../world.ts";
import { CityEntity } from "./cityEntity.ts";

/** The entities' world: only its list of entities is used. */
const world = { entities: [] } as unknown as World;

export function createWalker(map: unknown): Walker {
  const e = new CityEntity(world, map as MapStore) as CityEntity & { setMap(m: unknown): void };
  e.setMap = (m) => (e.fm = m as MapStore);
  return e as unknown as Walker;
}
