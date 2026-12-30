import { assert, assertEquals } from "@std/assert";
import { recheckLinks, stepTowns } from "../towns/towns.ts";
import { parse } from "../saves/save.ts";
import { game, rules } from "./worldFixture.ts";
import type { Ctx } from "../ctx.ts";
import type { GameState, WorldView } from "../types.ts";

/** A channel one tile high from x = 0 to 40. */
const channel: WorldView = { navigable: (tiles) => tiles.filter((t) => t.y === 0 && t.x >= 0 && t.x <= 40) };

Deno.test("a bridge across cuts a boat link: nothing moves until the way is open again", () => {
  const s: GameState = game();
  s.towns = [{ id: 1, name: "Port", biome: "coast", x: 40, y: 0, level: 1, stock: [{ id: "salt", n: 10 }], grows: [], acc: 0 }];
  s.links = [{ id: 1, a: 1, b: 0, kind: "boat", item: "salt", acc: 0 }];
  const c = { s, rules, view: channel, events: [] } as unknown as Ctx;
  s.bridges["20,0"] = true;
  recheckLinks(c);
  assertEquals(s.links[0].cut, true);
  assertEquals(c.events, [{ type: "linkCut", id: 1 }]);
  stepTowns(c, 60);
  assert(s.towns[0].stock.find((x) => x.id === "salt")!.n >= 10, "nothing left the port");
  assertEquals(parse(JSON.stringify(s)).state!.links![0].cut, true);
  delete s.bridges["20,0"];
  recheckLinks(c);
  assertEquals(s.links[0].cut, undefined);
});
