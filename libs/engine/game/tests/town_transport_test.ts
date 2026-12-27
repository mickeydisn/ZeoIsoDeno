import { assertEquals } from "@std/assert";
import { parse, serialize } from "../save.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Rules } from "../types.ts";
import { game, peopled, rules } from "./worldFixture.ts";

/** The fixture rules with the transport between towns off (the setting absent). */
const off: Rules = { ...rules, settings: { ...rules.settings, townTransport: false } };

Deno.test("transport off: no second town, no link, no rail station, no train", () => {
  const s = peopled(game());
  s.unlocks.push("villes");
  const why = (a: Parameters<typeof reduce>[1]) => reduce(s, a, off).events.flatMap((e) => e.type === "refused" ? [e.reason] : [])[0];
  assertEquals(why({ type: "foundTown", x: 80, y: 0, biome: "coast", name: "Port-Sel" }), "no_towns");
  assertEquals(why({ type: "link", a: 0, b: 1, kind: "porters", item: "wood" }), "no_towns");
  assertEquals(why({ type: "rail", op: "station", x: 0, y: 0 }), "unknown");
  assertEquals(why({ type: "rail", op: "train", station: 1, wagons: 1 }), "unknown");
});

Deno.test("transport off: towns, links and trains of an old save stay frozen through 120 s", () => {
  const base = newGame(off, { seed: 3, start: { x: 0, y: 0 } });
  const town = { id: 1, name: "Port", biome: "coast", x: 80, y: 0, level: 1, stock: [{ id: "wood", n: 5 }], grows: [{ id: "wood", n: 2 }], acc: 0.5, larder: [] };
  const link = { id: 1, a: 0, b: 1, kind: "porters", item: "wood", acc: 0.4 };
  const train = { id: 1, wagons: 1, tiles: ["0,0", "1,0", "2,0", "3,0"], at: 2, clear: 3, speed: 0, cargo: [{ id: "wood", n: 2 }], coal: 0, stops: [], stop: 0, waiting: false, waited: 0, acc: 0 };
  const old = { ...base, towns: [town], links: [link], rail: { stations: [{ id: 1, name: "Gare", x: 0, y: 0 }], trains: [train] } } as unknown as GameState;
  const start = parse(serialize(old)).state!;
  let st: GameState = start;
  for (let t = 0; t < 120; t += 0.25) st = reduce(st, { type: "tick", dt: 0.25 }, off).state;
  assertEquals(st.towns, start.towns);
  assertEquals(st.links, start.links);
  assertEquals(st.rail?.trains.map((t) => t.cargo), start.rail?.trains.map((t) => t.cargo));
  assertEquals(st.rail?.trains.map((t) => t.at), start.rail?.trains.map((t) => t.at));
});
