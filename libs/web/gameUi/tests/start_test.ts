import { assert, assertEquals } from "jsr:@std/assert@1";
import { cleanName, DEFAULT_LOOK, readLook, writeLook } from "../start/heroLook.ts";
import { whereIWas } from "../start/summary.ts";
import { savesText } from "../start/errorScreen.ts";
import { newGame } from "@iso-engine/game/state.ts";
import { rules as testRules } from "../../../engine/game/tests/helpers.ts";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), key: (i: number) => [...m.keys()][i] ?? null, get length() {
    return m.size;
  } };
};

Deno.test("hero look: name cleaned, broken store gives the default", () => {
  assertEquals(cleanName("  <Léa>   du   val  "), "Léa du val");
  assertEquals(cleanName("   "), DEFAULT_LOOK.name);
  const store = memory();
  writeLook(store, "w", { ...DEFAULT_LOOK, name: "Zed", suit: "#000000" });
  assertEquals(readLook(store, "w").suit, "#000000");
  store.setItem("zeoiso-heros-w", "not json");
  assertEquals(readLook(store, "w"), DEFAULT_LOOK);
});

Deno.test("where I was: age, people and time are told", () => {
  const rules = testRules;
  const s = newGame(rules, { world: "w" });
  s.time = 3900;
  const lines = whereIWas(s, rules, "Zed");
  assert(lines[0].startsWith("Zed · âge 1"));
  assert(lines[0].includes("1 h 5 min"));
  assert(lines[1].includes("habitant"));
});

Deno.test("export: only the saves of the game", () => {
  const store = memory();
  store.setItem("zeoiso-partie-w-1", "a");
  store.setItem("other", "b");
  assertEquals(Object.keys(JSON.parse(savesText(store as unknown as Storage))), ["zeoiso-partie-w-1"]);
});
