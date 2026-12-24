/** Listing and opening saves writes nothing: stores whose writes throw, a browser database that records its calls. */
import { assert, assertEquals, assertRejects, assertThrows } from "@std/assert";
import { newGame } from "@iso-engine/game/state.ts";
import { serialize } from "@iso-engine/game/save.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { pack } from "../../../libs/web/gameUi/pack.ts";
import type { KeyedStore } from "../../../libs/web/gameUi/packedStore.ts";
import { iso2Store, landName, listIso2 } from "../web/saves/iso2Saves.ts";
import { type Idb, listBrowserWorlds, readBrowserTiles } from "../web/saves/browserWorlds.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

/** A localStorage that refuses every write. */
function frozen(values: Record<string, string>): KeyedStore {
  const keys = Object.keys(values);
  const write = () => {
    throw new Error("write!");
  };
  return { length: keys.length, key: (i) => keys[i] ?? null, getItem: (k) => values[k] ?? null, setItem: write, removeItem: write };
}

Deno.test("Iso game 2: main saves and autosaves are listed and read, nothing is written", async () => {
  const world = "bois-vallee-V-4K7M2AB", text = serialize(newGame(rules, { world }));
  const raw = frozen({
    [`iso2.zeoiso-partie-${world}-1`]: pack(text),
    [`iso2.zeoiso-auto-${world}-2`]: text,
    [`iso2.zeoiso-auto-${world}-2-date`]: "1234000",
    "iso2.zeoiso-partie-broken-1": "{",
    "iso2.zeoiso-reglages": "{}",
    // the 3D game's save (no prefix) is not Iso game 2's
    [`zeoiso-partie-${world}-1`]: text,
  });
  const store = iso2Store(raw), found = listIso2(store, rules);
  assertEquals(found.map((s) => [s.name, !!s.auto]), [["broken", false], ["Vallée V-4K7M2AB", false], ["Vallée V-4K7M2AB · autosave 2", true]]);
  assertEquals(found[2].date, 1234000);
  assert(found[1].facts.includes("0 buildings"));
  assertEquals(found[0].facts, ["This save cannot be read"]);
  assertEquals(await found[1].read(), { kind: "game", text });
  assertThrows(() => store.setItem("a", "b"));
  assertThrows(() => store.removeItem("a"));
  assertEquals(landName("bois-vallee-vallee495"), "First valley");
});

/** Just enough of indexedDB; `calls` keeps what was asked. */
function fakeIdb(dbs: Record<string, Record<string, unknown[]>>, calls: unknown[][]): Idb {
  const answer = <T>(result: T) => {
    const r = { result } as { result: T; onsuccess?: () => void };
    queueMicrotask(() => r.onsuccess?.());
    return r;
  };
  return {
    databases: () => Promise.resolve(Object.keys(dbs).map((name) => ({ name, version: 2 }))),
    open: (...args: [string, number?]) => {
      calls.push(["open", ...args]);
      const stores = dbs[args[0]];
      return answer({
        objectStoreNames: { contains: (n: string) => n in stores },
        close: () => {},
        transaction: (name: string, mode: string) => {
          calls.push(["transaction", mode]);
          return { objectStore: () => ({ count: () => answer(stores[name].length), getAll: () => answer(stores[name]) }) };
        },
      }) as unknown as IDBOpenDBRequest;
    },
  };
}

Deno.test("browser worlds: only listed dbs are opened, without a version, to read", async () => {
  const calls: unknown[][] = [];
  const idb = fakeIdb({
    ZeoIsoMapDB: { MapChunks: [{ timestamp: 5 }, { timestamp: 9 }], MapDeltas: [{ x: 1, y: 2, data: { x: 1, y: 2, lvl: 80 } }] },
    ZeoIsoMapDB__iso2: { MapChunks: [], MapDeltas: [] },
    other: {},
  }, calls);
  assertEquals((await listBrowserWorlds(idb)).map((w) => [w.world, w.tiles, w.date]), [["default", 1, 9], ["iso2", 0, null]]);
  assertEquals(await readBrowserTiles(idb, "ZeoIsoMapDB"), [{ x: 1, y: 2, data: { lvl: 80 } }]);
  await assertRejects(() => readBrowserTiles(idb, "ZeoIsoMapDB__gone"));
  for (const [what, ...args] of calls) {
    if (what === "open") assert(args.length === 1 && args[0] !== "other" && args[0] !== "ZeoIsoMapDB__gone", String(args));
    else assertEquals(args, ["readonly"]);
  }
});

// what the panel changes goes through libs/web/saves (tested in libs/tests/saves_flow_test.ts)
Deno.test("the viewer's own code never writes a save", async () => {
  const web = new URL("../web/", import.meta.url);
  for (const folder of ["", "saves/", "world/", "map/", "ui/"]) {
    for await (const f of Deno.readDir(new URL(folder, web))) {
      if (!f.name.endsWith(".ts")) continue;
      const code = await Deno.readTextFile(new URL(folder + f.name, web));
      assert(!/localStorage\.(setItem|removeItem|clear)|"readwrite"|deleteDatabase|writeLocal|gameStore\(|useGamePrefix/.test(code), folder + f.name);
      if (folder === "saves/") assert(!/\.(setItem|removeItem)\(|\.(put|add|delete)\(|method: "(PUT|DELETE|POST)"/.test(code), f.name);
    }
  }
});
