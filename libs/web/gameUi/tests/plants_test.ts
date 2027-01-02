/** The plants under what is built (play/world/plants.ts). */
import { assertEquals } from "@std/assert";
import type { GameState } from "@iso-engine/game/types.ts";
import { PlantKeeper } from "../play/world/plants.ts";
import type { GameScene } from "../play/world/scene.ts";

Deno.test("a bush that leans over a path is hidden once, and stays hidden while the path is there", () => {
  const hidden = new Set<string>(), asked: string[] = [];
  const bush = (x: number, y: number) => x === 2 && y === 1 ? { x, y, sheet: "s", label: "bush_a", tree: true } : null;
  const scene = {
    land: { plantAt: (x: number, y: number, withTaken = false) => withTaken || !hidden.has(`${x},${y}`) ? bush(x, y) : null },
    draw: {
      hide: (x: number, y: number) => (hidden.add(`${x},${y}`), asked.push(`hide ${x},${y}`)),
      grow: (x: number, y: number) => (hidden.delete(`${x},${y}`), asked.push(`grow ${x},${y}`)),
      streets: () => [],
      covered: () => [],
    },
  } as unknown as GameScene;
  const plants = new PlantKeeper(scene), s = { paths: { "1,1": "trail" }, placed: [], harvested: {} } as unknown as GameState;
  for (let i = 0; i < 6; i++) plants.syncCovered(s);
  assertEquals(asked, ["hide 1,1", "hide 2,1"]);
  plants.syncCovered({ ...s, paths: {} });
  assertEquals(asked.slice(2).sort(), ["grow 1,1", "grow 2,1"]);
});
