// The saves in the browser: packed, never lost when the browser is full, cut, or open in two tabs.
import { assert, assertEquals } from "@std/assert";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { MARK, pack, unpack } from "../games/pack.ts";
import { type KeyedStore, packedStore, packOld } from "../games/packedStore.ts";
import { GameSession, saveKey, type SaveTrouble } from "../games/session.ts";
import { autoKey } from "../games/saves.ts";
import { rules } from "../../../engine/game/tests/helpers.ts";

/** A browser storage with a limited room, counted in units. */
function browser(room = Infinity): KeyedStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem(k, v) {
      let used = v.length;
      for (const [other, value] of data) if (other !== k) used += value.length;
      if (used > room) throw new Error("QuotaExceededError");
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
}

const big = JSON.stringify(Array.from({ length: 400 }, (_, i) => ({ id: i, kind: "hut", x: i % 37, y: i % 11, nom: "Étable à côté 🌱" })));

Deno.test("a packed text comes back exactly, much smaller; a cut or changed one is refused", () => {
  for (const text of ["", "a", "abcabcabcabc", big, "é€\ud83c\udf31 lone \ud800 \u0000\u007f\u0080", "x".repeat(100_000)]) {
    assertEquals(unpack(pack(text)), text);
  }
  const p = pack(big);
  assert(p.length * 4 < big.length, `${big.length} -> ${p.length}`);
  assertEquals(unpack(p.slice(0, -5)), null);
  assertEquals(unpack(p.slice(0, 30) + "A" + p.slice(31)), null);
  assertEquals(unpack(MARK), null);
});

Deno.test("old plain saves are read as they are, and packed once without loss", () => {
  const raw = browser();
  raw.data.set("zeoiso-partie-w-1", big);
  raw.data.set("zeoiso-reglages", "{}");
  assertEquals(packedStore(raw).getItem("zeoiso-partie-w-1"), big);
  packOld(raw);
  assert(raw.data.get("zeoiso-partie-w-1")!.startsWith(MARK));
  assertEquals(raw.data.get("zeoiso-reglages"), "{}");
  assertEquals(packedStore(raw).getItem("zeoiso-partie-w-1"), big);
});

Deno.test("a full browser: autosaves give their room, then the player is told and the save before stays", () => {
  const raw = browser(), store = packedStore(raw);
  const game = new GameSession(rules, "w", store);
  const told: SaveTrouble[] = [];
  game.onTrouble = (t) => told.push(t);
  assert(game.save());
  raw.data.set(autoKey("other", 1), "x".repeat(3000));
  const used = () => [...raw.data.values()].reduce((n, v) => n + v.length, 0);
  const full = browser(used() + 10);
  for (const [k, v] of raw.data) full.data.set(k, v);
  const again = new GameSession(rules, "w", packedStore(full));
  again.onTrouble = (t) => told.push(t);
  again.state = { ...again.state, log: [{ t: 0, text: "y".repeat(1000) }] } as GameSession["state"];
  assert(again.save(), "the other game's autosave made room");
  assertEquals(full.data.has(autoKey("other", 1)), false);
  const before = full.data.get(saveKey("w"));
  again.state = { ...again.state, log: Array.from({ length: 900 }, (_, i) => ({ t: i, text: `n${Math.sin(i)}` })) } as GameSession["state"];
  assertEquals([again.save(), again.save()], [false, false]);
  assertEquals(told, ["full"]);
  assertEquals(full.data.get(saveKey("w")), before);
});

Deno.test("a half-written save is put aside, not written over in silence", () => {
  const raw = browser(), store = packedStore(raw);
  const game = new GameSession(rules, "w", store);
  game.state = { ...game.state, log: Array.from({ length: 300 }, (_, i) => ({ t: i, text: "bois" })) } as GameSession["state"];
  game.save();
  const cut = raw.data.get(saveKey("w"))!.slice(0, 200);
  raw.data.set(saveKey("w"), cut);
  const next = new GameSession(rules, "w", store);
  assert(next.loadProblem);
  assertEquals(store.getItem(`${saveKey("w")}-rejected`), cut);
});

Deno.test("two tabs on one game: the older one does not write over, unless the player says so", () => {
  const store = packedStore(browser());
  const one = new GameSession(rules, "w", store);
  one.save();
  const two = new GameSession(rules, "w", store);
  const told: SaveTrouble[] = [];
  two.onTrouble = (t) => told.push(t);
  one.state = { ...one.state, time: 500 };
  one.save();
  two.state = { ...two.state, time: 9 };
  assertEquals(two.save(), false);
  assertEquals([told, store.getItem(saveKey("w"))], [["tabs"], serialize(one.state)]);
  assert(two.takeOver());
  assertEquals(store.getItem(saveKey("w")), serialize(two.state));
});

Deno.test("a save packed by the version before still loads, nothing lost", async () => {
  const gz = await Deno.readFile(new URL("./oldPacked.json.gz", import.meta.url));
  const old: { packed: string; sha256: string } = JSON.parse(new TextDecoder().decode(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()));
  const raw = browser();
  raw.data.set(saveKey("w"), old.packed);
  const text = packedStore(raw).getItem(saveKey("w"))!;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  assertEquals([...digest].map((b) => b.toString(16).padStart(2, "0")).join(""), old.sha256);
  const read = parse(text);
  assert(read.state !== null);
  assertEquals(read.problems, []);
  packOld(raw);
  assertEquals(raw.data.get(saveKey("w")), old.packed);
  packedStore(raw).setItem(saveKey("w"), text);
  const stored = raw.data.get(saveKey("w"))!;
  assert(stored.startsWith(MARK) && stored.length < old.packed.length, `${old.packed.length} -> ${stored.length}`);
  assertEquals(packedStore(raw).getItem(saveKey("w")), text);
});
