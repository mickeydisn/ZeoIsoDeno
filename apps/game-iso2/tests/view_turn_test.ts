import { assert, assertAlmostEquals, assertEquals } from "jsr:@std/assert@1";
import { turnedDir, turnSides, turnTile } from "../../../libs/engine/iso/turn.ts";
import { toLand, toScreen } from "../../../libs/engine/iso/view.ts";

Deno.test("the 4 turns of the view: screen and back, round the middle", () => {
  const win = { w: 800, h: 600 };
  for (const turn of [0, 1, 2, 3]) {
    const v = { x: 10.5, y: -3.5, z: 2, zoom: 1.5, turn };
    const s = toScreen(v, win, 14.25, -7, 5), p = toLand(v, win, s.sx, s.sy, 5);
    assertAlmostEquals(p.x, 14.25);
    assertAlmostEquals(p.y, -7);
    // the middle does not move
    assertEquals(toScreen(v, win, v.x, v.y, v.z), { sx: 400, sy: 300 });
    assertEquals(turnTile(-turn, ...turnTile(turn, 4, -9)), [4, -9]);
    // a neighbour, its direction and its side bit turn together
    const [ax, ay] = turnTile(turn, 0, 0), [bx, by] = turnTile(turn, 1, 0), dir = turnedDir(turn, "NE");
    assert([["NE", 1, 0, 1], ["NW", 0, 1, 2], ["SW", -1, 0, 4], ["SE", 0, -1, 8]].some(([d, dx, dy, bit]) => d === dir && bx - ax === dx && by - ay === dy && turnSides(turn, 1) === bit));
  }
});
