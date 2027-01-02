// deno test -A --no-check --reporter=dot libs/engine/game/tests/mayor_trades_test.ts
import { assert, assertEquals } from "@std/assert";
import { playRules } from "../../../server/play/playRules.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import type { Offer } from "../mayor/know/trades.ts";
import { venture } from "../mayor/lever/villages.ts";
import { Trains } from "../mayor/lever/trains.ts";

const rules = await playRules();
loadHabits(rules);

const village = { ...rules.neighbours![0], id: "folk", name: "Voisins" };
/** The city as an outpost is weighed: work of a piece at home, and what an exchange asks. */
const city = (home: number, offer: Partial<Offer>) => {
  const o = { village, deal: "a>b", give: "b", want: "a", size: 1, now: 1, load: 10, pays: 5, minutes: 2, work: 1, flow: 20, crowded: false, ...offer } as Offer;
  const p = { s: { age: 1, placed: [{ built: true, build: "tradepost", trade: [] }] }, rules: { ...rules, builds: [{ id: "tradepost", role: "trade" }] }, world: {}, def: () => ({}), held: () => 0, stored: () => 999, have: () => 999, role: () => [], land: { isOutpost: () => false } };
  const trades = { lack: () => 100, work: (item: string) => item === "b" ? home : 0.1, offers: () => [o], linked: () => true, rail: () => false, most: () => 3 };
  return { p, trades, daily: { wait: () => 0 }, memory: { rests: () => false } } as never;
};
const mine = { do: "pay", sort: "building", what: "mine", cost: [], run: function* () { return true; } } as never;

Deno.test("mayor: the route of an outpost is paid only when it costs less work than the city's own way", () => {
  const act = venture(city(5, {}), "b", mine, () => true);
  assert(act && act.sort === "village" && act.because);
  assertEquals(act.cost, village.road);
  assertEquals(venture(city(0.1, {}), "b", mine, () => true), undefined);
  // no other way at all, or this one was tried in vain
  assert(venture(city(0.1, {}), "b", "rien ne le fabrique", () => true));
  assertEquals(venture(city(5, {}), "b", mine, () => false), undefined);
});

Deno.test("mayor: the train of an outpost goes when nothing is exchanged, and is not shortened twice in a review", () => {
  let on: { want: string; give: string }[] = [], freight = 0;
  const sent: string[] = [], marks = new Set<string>();
  const s = { time: 1, mono: { stations: [], lines: [{ id: 1, name: "comptoir folk-2", trade: "folk", orders: [] }], trains: [{ id: 7, line: 1, wagons: 2 }] } };
  const trades = { villages: () => [{ def: village, d: 100 }], running: () => on, freight: () => freight };
  const memory = { mark: (k: string) => marks.add(k), rests: (k: string) => marks.has(k) };
  const trains = new Trains({ p: { rules, s, lacks: () => null, send: (a: { op: string }) => (sent.push(a.op), []) }, trades, memory } as never) as unknown as { fit(): void };
  trains.fit();
  assertEquals(sent, ["removeTrain"]);
  on = [{ want: "a", give: "b" }], freight = 1;
  trains.fit();
  assertEquals(sent.length, 1);
});
