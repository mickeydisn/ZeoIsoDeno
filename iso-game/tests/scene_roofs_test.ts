/** Who walks by a raised deck is sorted so that its beam covers him, and never when he stands before it. */
import { assertEquals } from "@std/assert";
import { SceneList } from "../render/scene/sceneList.ts";

const deck = (id: string, x: number, y: number) => ({ kind: "sprite" as const, id, label: "beam", x, y, w: 1, h: 1, dir: "NE" as const, behind: 0.35, roof: true as const });

Deno.test("under a deck one is sorted behind it, on its tile or before it one keeps his place", () => {
  const list = new SceneList({} as never);
  list.apply({ put: [deck("a:0", 5, 5), deck("a:1", 5, 5)] }, 0);
  assertEquals(list.roofs.depth(5.2, 5), 10.45);
  assertEquals(list.roofs.depth(5.5, 5.3), 10.8);
  assertEquals(list.roofs.depth(5, 5), 10);
  assertEquals(list.roofs.depth(4.8, 5), 9.8);
  list.apply({ drop: ["a:0"] }, 0);
  assertEquals(list.roofs.depth(5.2, 5), 10.45);
  list.apply({ put: [deck("a:1", 20, 20)] }, 0);
  assertEquals(list.roofs.depth(5.2, 5), 10.2);
  list.apply({ drop: ["a:1"] }, 0);
  assertEquals(list.roofs.size, 0);
});
