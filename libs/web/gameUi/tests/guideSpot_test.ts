import { assert, assertEquals } from "jsr:@std/assert@1";
import { GuideSpot, hidden } from "../play/world/guideSpot.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { GameScene } from "../play/world/scene.ts";
import type { Guide } from "../messages/tutorial.ts";

Deno.test("arrow: a tree right beside a building is passed over", () => {
  const s = { placed: [{ cells: [{ x: 10, y: 10 }] }] } as unknown as GameState;
  assert(hidden(s, 11, 8));
  assert(!hidden(s, 14, 10));
});

/** The answer of before: all the tiles within 250, row by row, the nearest first. */
function oldFar(land: { plantAt(x: number, y: number): unknown }, me: { x: number; y: number }) {
  const found: { x: number; y: number }[] = [];
  for (let y = Math.floor(me.y - 250); y <= Math.ceil(me.y + 250); y++) {
    for (let x = Math.floor(me.x - 250); x <= Math.ceil(me.x + 250); x++) if (Math.hypot(x - me.x, y - me.y) <= 250 && land.plantAt(x, y)) found.push({ x, y });
  }
  return found.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
}

Deno.test("arrow: the far answer is the one of before, found a slice at a time and kept", () => {
  // wheat on a few tiles, two of them as near from the middle; none near the last place
  const wheat = new Set(["70,0", "-70,0", "0,70", "55,-48", "-120,33", "8,9"]);
  let asked = 0, ms = 0;
  const land = {
    plantAt: (x: number, y: number) => (asked++, wheat.has(`${x},${y}`) ? { x, y, sheet: "S", label: "wheat", height: 1 } : null),
    placeOf: (p: { x: number; y: number }) => ({ x: p.x + 0.5, y: p.y + 0.5 }),
  };
  const scene = { land, shift: 0.5, camera: { box: () => ({ width: 100, height: 100 }), screenOf: () => ({ x: 0, y: 0 }) } } as unknown as GameScene;
  const rules = { harvest: [{ sheet: "S", gives: { id: "wheat", n: 1 } }] } as unknown as Rules;
  const guide = new GuideSpot(scene, () => ms += 0.1);
  for (const me of [{ x: 0, y: 0 }, { x: 0.3, y: 0.2 }, { x: -90, y: 20 }, { x: 8.5, y: 9.5 }, { x: 400, y: 0 }]) {
    const s = { seed: 1, player: me, harvested: {}, placed: [] } as unknown as GameState;
    const want = oldFar(land, me), near = want && Math.hypot(want.x + 0.5 - me.x, want.y + 0.5 - me.y) <= 40;
    const spot = guide.spotOf("wheat", s, rules);
    if (near) assert(spot);
    else assertEquals(spot, want ? { x: want.x + 0.5, y: want.y + 0.5 } : null);
    // the arrow, step after step, ends on the same place
    const arrow = new GuideSpot(scene, () => ms += 0.1);
    let last = null;
    for (let i = 0; i < 4000; i++) last = arrow.of({ item: "wheat" } as Guide, s, rules)?.land ?? last;
    assertEquals(last, spot);
    // once known, nothing is searched any more
    asked = 0;
    for (let i = 0; i < 10; i++) arrow.of({ item: "wheat" } as Guide, s, rules);
    assert(asked <= 20, `${asked} tiles asked again`);
  }
});
