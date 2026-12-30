/** Autosaves in 3 rotating slots, game files refused or loaded, on the real rules with a fake store. */
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { serialize } from "@iso-engine/game/saves/save.ts";
import { GameSession, saveKey, type Store } from "../../../libs/web/gameUi/games/session.ts";
import { AUTO_EVERY, autoKey, checkSave, fileName, listAuto, writeAuto } from "../../../libs/web/gameUi/games/saves.ts";

const json = await readGameText();
const { rules } = checkRules(JSON.parse(json));

function fakeStore(room = Infinity): Store & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (!data.has(k) && data.size >= room) throw new Error("QuotaExceededError");
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
}

Deno.test("save then reload: the same fingerprint, from the main save and from an autosave", () => {
  const store = fakeStore();
  const s = new GameSession(rules, "mondeA", store, undefined, { start: { x: 3, y: 4 } });
  for (let i = 0; i < 40; i++) s.update(0.25);
  s.save();
  s.autoSave();
  const print = structuredClone(s.state); // the fingerprint: every value of the state, whatever the order of the keys
  assertEquals(new GameSession(rules, "mondeA", store).state, print);
  const auto = listAuto(store, "mondeA")[0];
  assertEquals(auto.state, print);
});

Deno.test("an autosave every 2 minutes of play, 3 slots used in turn", () => {
  const store = fakeStore();
  const s = new GameSession(rules, "mondeA", store);
  for (let t = 0; t < AUTO_EVERY - 1; t++) s.update(1);
  assertEquals(listAuto(store, "mondeA").length, 0);
  s.update(1);
  assertEquals(listAuto(store, "mondeA").length, 1);
  const text = serialize(s.state);
  store.data.clear();
  assertEquals([10, 20, 30].map((now) => writeAuto(store, "mondeA", text, now)), [1, 2, 3]);
  assertEquals(writeAuto(store, "mondeA", text, 40), 1); // the oldest
  assertEquals(writeAuto(store, "mondeA", text, 50), 2);
  assertEquals(listAuto(store, "mondeA").map((a) => a.slot), [2, 1, 3]);
  assertEquals(listAuto(store, "mondeB"), []);
  store.data.set(autoKey("mondeA", 3), "{broken"); // a broken slot is not offered
  assertEquals(listAuto(store, "mondeA").map((a) => a.slot), [2, 1]);
});

Deno.test("a damaged, foreign or newer file is refused with a sentence; an old one loads", () => {
  const s = new GameSession(rules, "mondeA", fakeStore());
  const good = serialize(s.state);
  assertEquals(checkSave(good, "mondeA").error, "");
  const raw = JSON.parse(good);
  for (const bad of ["", "bonjour", good.slice(0, good.length / 2), "[1]", "{}", '{"version":3}', JSON.stringify({ ...raw, time: "x" })]) {
    const r = checkSave(bad, "mondeA");
    assertEquals(r.state, null, bad.slice(0, 40));
    assert(r.error.includes("abîmé"), r.error);
  }
  assert(checkSave(good, "mondeB").error.includes("autre monde"));
  assert(checkSave(JSON.stringify({ ...raw, version: 99 }), "mondeA").error.includes("plus récente"));
  // versions 1 and 2: without the fields added since
  const { seen: _a, studies: _b, fedUntil: _c, bridges: _d, ...old } = raw;
  for (const version of [1, 2]) assertEquals(checkSave(JSON.stringify({ ...old, version }), "mondeA").error, "", `version ${version}`);
});

Deno.test("a full browser: autosaves leave their room to the game in progress", () => {
  const store = fakeStore(2); // room for one autosave and its date
  const s = new GameSession(rules, "mondeA", store);
  s.autoSave();
  s.save();
  assert(store.data.has(saveKey("mondeA")));
  assertEquals(listAuto(store, "mondeA"), []);
});

Deno.test("a main save that cannot be used is put aside, not lost", () => {
  const store = fakeStore();
  store.data.set(saveKey("mondeA"), "{broken");
  new GameSession(rules, "mondeA", store).save();
  assertEquals(store.data.get(`${saveKey("mondeA")}-rejected`), "{broken");
});

Deno.test("the exported file's name", () => {
  assertEquals(fileName("mon monde", new Date(2026, 11, 22, 4, 5)), "zeoiso-mon_monde-2026-12-22-04h05.json");
});
