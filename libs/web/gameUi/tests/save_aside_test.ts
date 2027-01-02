/** The saves made by the clock, packed beside the page (session.ts, packedStore.ts). */
import { assert, assertEquals } from "@std/assert";
import { rules } from "../../../engine/game/tests/helpers.ts";
import { type KeyedStore, packed, packedStore } from "../games/packedStore.ts";
import { GameSession, SAVE_EVERY, saveKey } from "../games/session.ts";

function open(works = true) {
  const data = new Map<string, string>(), asked: (() => void)[] = [];
  const raw: KeyedStore = {
    get length() { return data.size; },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
  const store = packedStore(raw, (v) => new Promise((done) => asked.push(() => done(works ? packed(v) : null))));
  const s = new GameSession(rules, "w", store);
  assert(s.save());
  const time = () => JSON.parse(packedStore(raw).getItem(saveKey("w"))!).time as number;
  const pass = (n: number) => { for (let t = 0; t < n; t++) s.update(1); };
  const answer = async () => { asked.splice(0).forEach((go) => go()); await new Promise((r) => setTimeout(r)); };
  return { s, data, asked, time, pass, answer };
}

Deno.test("the clock's save is written once packed, as it was when it was asked", async () => {
  const g = open(), was = g.time();
  g.pass(SAVE_EVERY);
  assertEquals([g.asked.length, g.time()], [1, was]);
  const then = g.s.state.time;
  g.pass(1);
  await g.answer();
  assert(g.time() > was && g.time() <= then);
});

Deno.test("a save by hand made meanwhile is never written over by the older one", async () => {
  const g = open();
  g.pass(SAVE_EVERY + 1);
  assert(g.s.save());
  const now = g.time();
  await g.answer();
  assertEquals(g.time(), now);
});

Deno.test("an erased game does not come back, another tab's is kept, and a thread that fails leaves it to the page", async () => {
  const erased = open();
  erased.pass(SAVE_EVERY);
  erased.data.clear();
  await erased.answer();
  assertEquals(erased.data.size, 0);
  const other = open(), text = JSON.stringify({ other: true });
  let told = "";
  other.s.onTrouble = (t) => told = t;
  other.pass(SAVE_EVERY);
  other.data.set(saveKey("w"), text);
  await other.answer();
  other.pass(1);
  assertEquals([other.data.get(saveKey("w")), told], [text, "tabs"]);
  const alone = open(false), was = alone.time();
  alone.pass(SAVE_EVERY);
  await alone.answer();
  alone.pass(1);
  assert(alone.time() > was);
});
