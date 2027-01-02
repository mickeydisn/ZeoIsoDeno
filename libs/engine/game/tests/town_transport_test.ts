import { assertEquals } from "@std/assert";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Rules } from "../types.ts";
import { game, peopled, rules } from "./worldFixture.ts";

/** The fixture rules with the transport between towns off (the setting absent). */
const off: Rules = { ...rules, settings: { ...rules.settings, townTransport: false } };

Deno.test("transport off: no second town and no link", () => {
  const s = peopled(game());
  s.unlocks.push("villes");
  const why = (a: Parameters<typeof reduce>[1]) => reduce(s, a, off).events.flatMap((e) => e.type === "refused" ? [e.reason] : [])[0];
  assertEquals(why({ type: "foundTown", x: 80, y: 0, biome: "coast", name: "Port-Sel" }), "no_towns");
  assertEquals(why({ type: "link", a: 0, b: 1, kind: "porters", item: "wood" }), "no_towns");
});

Deno.test("transport off: towns and links of an old save stay frozen through 120 s", () => {
  const base = newGame(off, { seed: 3, start: { x: 0, y: 0 } });
  const town = { id: 1, name: "Port", biome: "coast", x: 80, y: 0, level: 1, stock: [{ id: "wood", n: 5 }], grows: [{ id: "wood", n: 2 }], acc: 0.5, larder: [] };
  const link = { id: 1, a: 0, b: 1, kind: "porters", item: "wood", acc: 0.4 };
  const old = { ...base, towns: [town], links: [link] } as unknown as GameState;
  const start = parse(serialize(old)).state!;
  let st: GameState = start;
  for (let t = 0; t < 120; t += 0.25) st = reduce(st, { type: "tick", dt: 0.25 }, off).state;
  assertEquals(st.towns, start.towns);
  assertEquals(st.links, start.links);
});
