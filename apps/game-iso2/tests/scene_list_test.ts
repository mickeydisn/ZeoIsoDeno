import { assertEquals } from "@std/assert";
import type { GroundPictures } from "../../../iso-game/render/scene/ground/groundPictures.ts";
import { SceneList } from "../../../iso-game/render/scene/sceneList.ts";

Deno.test("a bridge deck that turns from sprite to ground, or back, leaves nothing behind", () => {
  const painted = new Set<string>();
  const list = new SceneList({ put: (t: { id: string }) => painted.add(t.id), drop: (t: { id: string }) => painted.delete(t.id) } as unknown as GroundPictures);
  const deck = { kind: "sprite" as const, id: "net:1,1", label: "bridge_wood_mid", x: 1, y: 1, w: 1, h: 1, dir: "NE" as const };
  const path = { kind: "ground" as const, id: "net:1,1", x: 1, y: 1, look: "road" as const, joins: 0, label: "path_earth_5", dir: "NE" as const };
  list.apply({ put: [deck] }, 0);
  list.apply({ put: [path] }, 1);
  assertEquals([list.sprites.size, [...painted]], [0, ["net:1,1"]]);
  list.apply({ put: [deck] }, 2);
  assertEquals([list.sprites.size, [...painted]], [1, []]);
});
