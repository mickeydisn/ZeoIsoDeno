import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { GameSession, saveKey } from "../../../libs/web/gameUi/session.ts";
import { FREE_PREFIX, freeRules, freeStore, giveItem, unlockAll, welcome, finishSites } from "../../../libs/web/gameUi/freePlay.ts";
import { modelOf } from "../web/works.ts";
import type { WorldView } from "@iso-engine/game/types.ts";

const text = await readGameText();
const { rules } = checkRules(JSON.parse(text));

const memory = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};
/** A world with every plant and ore around, water everywhere and nothing in the way. */
const view: WorldView = {
  near: (x, y) => rules.harvest.flatMap((r) => Array.from({ length: 30 }, (_, i) => ({ x: Math.round(x) + i % 6, y: Math.round(y) + Math.floor(i / 6), sheet: r.sheet, label: (r.label ?? "x").replace("*", "x") }))),
  blocked: () => null,
  water: (tiles) => tiles,
  amount: () => 1000,
};

Deno.test("free play: every build is placed and built at once, apart from the normal save", () => {
  const store = memory();
  store.setItem(saveKey("w"), "normal");
  const before = JSON.stringify(rules);
  const s = new GameSession(freeRules(rules), "w", freeStore(store), view, { start: { x: 0, y: 0 } });
  unlockAll(s);
  assertEquals(s.rules.unlocks.filter((u) => !s.state.unlocks.includes(u.id)).map((u) => u.id), []);
  const failed: string[] = [];
  let i = 0;
  for (const b of s.rules.builds.filter((b) => !b.salvage && !b.planet)) {
    // in rows: one long line would end beyond the reach of the start
    const x = 8 * (i % 20), y = 8 * Math.floor(i++ / 20);
    const events = s.dispatch({ type: "place", build: b.id, x, y, r: 0, cells: [{ x, y }] });
    const no = events.find((e) => e.type === "refused");
    if (no?.type === "refused") failed.push(`${b.id}: ${no.reason}`);
    finishSites(s);
  }
  assert(giveItem(s, s.rules.items[0].id));
  const people = s.state.citizens.length;
  assert(welcome(s, 5));
  assertEquals(s.state.citizens.length, people + 5);
  for (let t = 0; t < 40; t++) s.dispatch({ type: "tick", dt: 0.25 });
  s.save();
  // the list asked by the mission (see agents/lots/tout-debloque.md)
  const owners = new Map<string, string>(), borrowed: string[] = [], none: string[] = [];
  for (const b of rules.builds) {
    if (!modelOf(b)) none.push(b.id);
    else if (owners.has(b.building)) borrowed.push(`${b.id} -> ${b.building} (${owners.get(b.building)})`);
    else owners.set(b.building, b.id);
  }
  console.log(`builds: ${rules.builds.length}\nfailed: ${failed.join(", ")}\nno model: ${none.join(", ")}\nborrowed: ${borrowed.join(", ")}`);
  assertEquals(failed, []);
  assertEquals(s.state.placed.filter((p) => !p.built), []);
  assertEquals(store.getItem(saveKey("w")), "normal");
  assert([...store.data.keys()].every((k) => k === saveKey("w") || k.startsWith(FREE_PREFIX)));
  assertEquals(JSON.stringify(rules), before);
});
