/** The citizens' routine (CitizenBehavior.ts) and their walk on a small flat map. */
import { assert, assertEquals } from "@std/assert";
import { isNight, planGoal } from "../world/entity/CitizenBehavior.ts";
import { CityEntity } from "../world/entity/cityEntity.ts";
import { World } from "../world/world.ts";
import type { MapStore } from "@iso-engine/map/store.ts";

const never = () => false;
const routine = { home: { x: 3, y: 3 }, at: { x: 0, y: 0 }, isBuilding: never, rng: () => 0.5 };

Deno.test("routine: home at night, stroll or visit by day", () => {
  assert(isNight(23) && isNight(2) && !isNight(12));
  assertEquals(planGoal({ ...routine, hour: 23 }), { x: 3, y: 3, wait: 120, activity: "going home" });
  assertEquals(planGoal({ ...routine, hour: 23, at: { x: 3, y: 3 } }).activity, "resting");
  assertEquals(planGoal({ ...routine, hour: 12 }).activity, "walking");
  const visit = planGoal({ ...routine, hour: 12, rng: () => 0.2, isBuilding: (x, y) => x === -9 && y === -9 });
  assertEquals(visit.activity, "visiting");
  assertEquals(Math.abs(visit.x + 9) + Math.abs(visit.y + 9), 1); // at the door
});

/** A flat loaded map, enough for CityEntity and its path search. */
function flatMap(): MapStore {
  const tiles = new Map<string, unknown>();
  const getTile = (x: number, y: number) => {
    const key = `${x},${y}`;
    let t = tiles.get(key) as Record<string, unknown> | undefined;
    if (!t) {
      const near = (axes: number[][]) => axes.map(([dx, dy]) => getTile(x + dx, y + dy));
      t = { x, y, lvl: 0, isBlock: false, isLoaded: true, entities: [] as unknown[] };
      const list = t.entities as unknown[];
      t.addEntity = (e: unknown) => list.includes(e) || list.push(e);
      t.removeEntity = (e: unknown) => list.includes(e) && list.splice(list.indexOf(e), 1);
      Object.defineProperty(t, "nearTiles", { get: () => near([[1, 0], [0, 1], [-1, 0], [0, -1]]) });
      Object.defineProperty(t, "nearSquareTiles", { get: () => near([[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) });
      tiles.set(key, t);
    }
    return t;
  };
  return { getTile, getTileNoGen: getTile } as unknown as MapStore;
}

Deno.test("a settled citizen walks by itself and is ticked once", () => {
  const world = new World();
  const citizen = new CityEntity(world, flatMap());
  citizen.settle(2, 2);
  assertEquals(world.entities.length, 1);
  assertEquals(citizen.tile.x, 2);
  const seen = new Set<string>();
  for (let i = 0; i < 1500; i++) {
    world.tick();
    seen.add(`${citizen.tile.x},${citizen.tile.y}`);
  }
  assert(seen.size > 3, `it moved over ${seen.size} tiles`);
});
