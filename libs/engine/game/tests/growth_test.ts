/** Houses that grow by themselves (growth.ts), on the real rules. */
import { assertEquals } from "@std/assert";
import { GROW_EVERY } from "../growing/growth.ts";
import { game, rules } from "./growGame.ts";

// les bâtiments seuls d'avant les quartiers : toujours là dans les parties d'alors
for (const b of rules.builds.filter((b) => b.id.startsWith("cabane"))) delete b.hidden;

Deno.test("a house ready to grow while the player is far does not stop the time, and grows once the player is near", () => {
  const g = game(3);
  const id = g.put("cabane_a", 0, 0);
  g.s.paths["0,-1"] = g.s.paths["-1,0"] = "path"; // on a street, with room on the other side
  g.act({ type: "move", x: 60, y: 60 });
  g.fill();
  const from = g.s.time;
  for (let i = 0; i <= GROW_EVERY; i++) g.act({ type: "tick", dt: 1 });
  assertEquals(Math.round(g.s.time - from), GROW_EVERY + 1);
  assertEquals(g.at(id).build, "cabane_a");
  g.act({ type: "move", x: 2, y: 2 });
  for (let i = 0; i <= GROW_EVERY; i++) g.act({ type: "tick", dt: 1 });
  assertEquals(g.at(id).build, "timberhouse");
});
