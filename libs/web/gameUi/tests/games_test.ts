import { assert, assertEquals } from "@std/assert";
import { games } from "../games/games.ts";
import { GameSession, saveKey, type Store } from "../games/session.ts";
import { rules } from "../../../engine/game/tests/helpers.ts";

const memory = (): Store & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};

Deno.test("an older save stays on the first map, and a new game never writes over it", () => {
  const store = memory();
  // as the game wrote it before the lands: no list, no current land
  const old = new GameSession(rules, "bois-vallee-vallee495", store);
  old.state.time = 600;
  old.save();
  const before = store.getItem(saveKey("bois-vallee-vallee495"));
  const lands = games(store, "bois-vallee", "vallee495");
  assertEquals(lands.current(), "vallee495");
  assert(lands.taken("vallee495"));

  lands.choose("V-4K7M2");
  new GameSession(rules, "bois-vallee-V-4K7M2", store).save();
  lands.choose("M-22222");
  new GameSession(rules, "bois-vallee-M-22222", store).save();

  assertEquals(store.getItem(saveKey("bois-vallee-vallee495")), before);
  assertEquals(lands.current(), "M-22222");
  assertEquals(lands.list().map((g) => g.code).sort(), ["M-22222", "V-4K7M2", "vallee495"]);
  lands.choose("vallee495");
  assertEquals(new GameSession(rules, "bois-vallee-vallee495", store).state.time, 600);

  lands.erase("M-22222");
  assertEquals(lands.list().map((g) => g.code).sort(), ["V-4K7M2", "vallee495"]);
});

Deno.test("a free game has its own land: the game in progress keeps its own", () => {
  const map = new Map<string, string>();
  const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
  const lands = games(store, "bois-vallee", "vallee495");
  lands.choose("V-4K7M2");
  assertEquals(lands.freeCurrent(), "V-4K7M2");
  lands.chooseFree("B-QRSTUVW");
  assertEquals([lands.current(), lands.freeCurrent()], ["V-4K7M2", "B-QRSTUVW"]);
});
