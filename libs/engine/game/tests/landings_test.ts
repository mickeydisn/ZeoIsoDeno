/** Where the rocket lands: (0, 0) as before, or the place of `withLandings`; an older colony stays where it is. */
import { assert, assertEquals } from "@std/assert";
import { withLandings } from "../water/landings.ts";
import { rulesOn } from "../land/planets.ts";
import type { GameState, Rules } from "../types.ts";
import { arbreRules, harness } from "./arbre.ts";

const plain = arbreRules((raw) => {
  raw.items.push({ id: "fuel", name: "Carburant", stack: 20 });
  raw.builds.push({ id: "pad", name: "Pas de tir", building: "roue_eau", look: "roue_eau", role: "launchpad", age: 1, seconds: 1, cost: [] });
  raw.planets = [{ id: "oceane", name: "Océane", text: "La mer.", map: "oceane" }];
  raw.travel = { item: "fuel", fuel: 1, cargo: 50, flightFuel: 1, flightCargo: 20 };
});

function landed(rules: Rules): GameState {
  const h = harness(rules), { s } = h.hamlet([["pile", "woodpile", 6], ["pad", "pad", 12]]);
  s.ended = { time: 1, figures: {} } as unknown as GameState["ended"];
  s.placed.find((p) => p.build === "woodpile")!.store.push({ id: "fuel", n: 5 });
  const { state, events } = h.sim(s, { type: "travel", planet: "oceane", cargo: [] } as never);
  assert(!events.some((e) => e.type === "refused"), JSON.stringify(events));
  return state;
}
const pad = (s: GameState) => s.placed.find((p) => p.build === "pad")!;

Deno.test("the rocket lands in the middle of the map, or on the dry ground of a game that asks for it", () => {
  const first = landed(plain), dry = landed(withLandings(plain)), at = rulesOn(withLandings(plain), "oceane").planets![0].landing!;
  assertEquals([first.home, first.player, [pad(first).x, pad(first).y]], [{ x: 0, y: 0 }, { x: 0, y: 1 }, [-1, -1]]);
  assertEquals([dry.home, dry.player, [pad(dry).x, pad(dry).y]], [at, { x: at.x, y: at.y + 1 }, [at.x - 1, at.y - 1]]);
  assert(dry.placed.some((p) => p.build !== "pad" && p.x === at.x + 4 && p.y === at.y), "its reserve is beside it");
});
