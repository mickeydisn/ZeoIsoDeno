/** The finished viaduct as it is drawn: slices of one tile, its pictures all on the baked sheet, stops only at a shut end. */
import { assert, assertEquals } from "@std/assert";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { viaductThings } from "../web/js/play/things/viaductThings.ts";

const cells = Array.from({ length: 25 }, (_, i) => ({ x: i % 5, y: Math.floor(i / 5) }));
const p = { id: 7, build: "viaduct", x: 0, y: 0, r: 0, cells, built: true } as Placed;
const deck = [0, 1, 2, 3, 4].map((x) => `${x},2`);
const state = (rails: string[]) => ({ placed: [p], bridges: {}, decks: Object.fromEntries(deck.map((k) => [k, 6])), paths: Object.fromEntries([...deck, ...rails].map((k) => [k, "rail"])) }) as unknown as GameState;
const drawn = (s: GameState) => JSON.stringify(viaductThings(s, p));
const stops = (s: GameState) => drawn(s).split("bridge_arches_stop").length - 1;

Deno.test("every picture of it is on its sheet", async () => {
  const sheet = await Deno.readTextFile(new URL("../../../iso-config/asset-manager/life_bridge_arches.json", import.meta.url));
  const labels = [...new Set(drawn(state([])).match(/(?:bridge_arches|viaduct)_[a-z0-9_]+/g))];
  assert(labels.length >= 5, labels.join());
  assertEquals(labels.filter((l) => !sheet.includes(l)), []);
});

Deno.test("a stop stands at each end until rails join it", () => {
  assertEquals([[], ["-1,2"], ["-1,2", "5,2"]].map((r) => stops(state(r))), [2, 1, 0]);
});
