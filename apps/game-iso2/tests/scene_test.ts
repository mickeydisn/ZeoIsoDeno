/**
 * The scene of Iso game 2 without a browser: what the hand shows is sent once, changes only.
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assertEquals } from "@std/assert";
import { nightAt } from "../web/js/play/night.ts";
import { type IsoLand, SceneIso } from "../web/js/play/sceneIso.ts";

const land = { levelAt: () => 0 } as unknown as IsoLand;

function scene() {
  const sent: [string, any][] = [];
  const s = new SceneIso({
    land,
    models: { modelOf: () => null, size: () => ({ w: 1, h: 1 }) },
    send: (action, payload) => sent.push([action, structuredClone(payload)]),
    box: () => ({ left: 10, top: 20, width: 800, height: 600 }),
  });
  s.step(0); // the first mood and view
  sent.length = 0;
  return { s, sent };
}

Deno.test("a mark is sent once, then only its change or its removal", () => {
  const { s, sent } = scene();
  s.draw.ghost("bld_hut", [{ x: 3, y: 4 }, { x: 4, y: 4 }], 0, true);
  s.step(0);
  assertEquals(sent[0][1].put[0], { kind: "mark", id: "ghost", shape: "ghost", label: "bld_hut", x: 3, y: 4, w: 2, h: 1, dir: "SW", ok: true });
  s.draw.ghost("bld_hut", [{ x: 3, y: 4 }, { x: 4, y: 4 }], 0, true);
  s.step(0);
  assertEquals(sent.length, 1);
  s.draw.ghost(null);
  s.step(0);
  assertEquals(sent[1][1].drop, ["ghost"]);
});

Deno.test("a hidden plant comes back when everything is cleared", () => {
  const { s, sent } = scene();
  s.draw.hide(1, 2);
  s.step(0);
  s.draw.clear();
  s.step(0);
  assertEquals(sent.map(([a, p]) => [a, p.hide, p.show]), [["land", [[1, 2]], []], ["land", [], [[1, 2]]]]);
});

Deno.test("a point of the ground goes to the screen and back", () => {
  const { s } = scene();
  s.player.spawn(5, 7);
  const p = s.camera.screenOf({ x: 8, y: 9 });
  const aim = s.camera.pick({ x: p.x, y: p.y, inside: true }, s.player.pos, 3);
  assertEquals([Math.round(aim.point!.x), Math.round(aim.point!.y)], [8, 9]);
});

Deno.test("night is full at midnight and gone at noon", () => {
  assertEquals([nightAt(0), nightAt(12), nightAt(6)], [1, 0, 0.5]);
});
