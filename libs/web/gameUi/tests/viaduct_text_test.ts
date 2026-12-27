/** What the player reads of the viaduct: the numbers of the rules, what is missing, where it goes best. */
import { assert, assertEquals } from "@std/assert";
import type { GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import { extrasLines } from "../build/extrasInfo.ts";
import { viaductPlace, viaductTurn } from "../build/viaductText.ts";

const cells: Point[] = Array.from({ length: 25 }, (_, i) => ({ x: i % 5, y: Math.floor(i / 5) }));
const p = { id: 1, build: "viaduct", x: 0, y: 0, r: 0, cells, built: true } as Placed;
const rules = { builds: [{ id: "viaduct", aura: { radius: 24, bonus: 0.25 } }], settings: { townTransport: true, viaduct: { build: "viaduct", deck: 6, trains: 0.25 } } } as unknown as Rules;
const deck = Object.fromEntries([0, 1, 2, 3, 4].map((x) => [`${x},2`, 6]));
const state = (rails: string[]) => ({ placed: [p], paths: Object.fromEntries([...Object.keys(deck), ...rails].map((k) => [k, "rail"])), bridges: {}, decks: deck }) as unknown as GameState;

Deno.test("its window says what it gives and what is missing", () => {
  const none = extrasLines(state([]), rules, p).join(" ");
  assert(/25 % plus vite/.test(none) && /24 cases/.test(none) && /relie des rails aux deux bouts/.test(none), none);
  assert(/l'autre bout/.test(extrasLines(state(["-1,2"]), rules, p).join(" ")));
  assert(/un train peut passer/.test(extrasLines(state(["-1,2", "5,2"]), rules, p).join(" ")));
  assertEquals(extrasLines(state([]), { ...rules, settings: {} } as Rules, p), []);
});

Deno.test("in hand: the best turn by the water, the gold tiles of the rails, one line on the place", () => {
  const river = (at: (t: Point) => boolean): WorldView => ({ water: (l) => l.filter(at) });
  const alongX = river((t) => t.y === 2 && (t.x < 0 || t.x > 4)), dry = river(() => false);
  assertEquals([viaductTurn(cells, alongX), viaductTurn(cells, dry)], [1, 0]);
  assert(/Bonne place/.test(viaductPlace(state([]), rules, alongX, cells, 1).text));
  const flat = viaductPlace(state([]), rules, dry, cells, 0);
  assert(/Mieux au-dessus d'une rivière ou d'un creux/.test(flat.text));
  assertEquals(flat.ends.slice(0, 2), [{ x: -1, y: 2 }, { x: 5, y: 2 }]);
});
