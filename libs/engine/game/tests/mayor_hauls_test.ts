import { share } from "../mayor/lever/trains.ts";
import { assertEquals } from "@std/assert";
import { Hauls, QUARTER } from "../mayor/know/hauls.ts";
import type { Hands } from "../mayor/act/hands.ts";
import type { GameEvent, GameState } from "../types.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { playRules } from "../../../server/play/playRules.ts";

loadHabits(await playRules());

/** A town of nothing but figures: 30 pieces in the workshops, 5 in the reserves, a day of 24 minutes. */
function town() {
  const s = { time: 0, citizens: [] } as unknown as GameState, p = { s, rules: { settings: { dayMinutes: 24 } }, held: () => 0, stored: () => 5, shelved: () => 30, heaped: () => 0, at: () => undefined } as unknown as Hands, h = new Hauls(p);
  const pass = (seconds: number, events: GameEvent[] = []) => {
    for (let i = 0; i < seconds; i++) s.time++, h.look(s, i ? [] : events);
  };
  return { h, pass };
}

Deno.test("mayor: what lies in the workshops counts only as far as the carriers bring it", () => {
  const { h, pass } = town();
  assertEquals(h.ready("plank"), 35); // not watched long enough: all of it
  pass(400);
  assertEquals(h.ready("plank"), 5); // nobody carries any
  assertEquals(h.jam("plank"), 1);
  pass(1, [{ type: "stored", id: 1, depot: 2, item: "plank", n: 10 }]);
  assertEquals(h.ready("plank"), 15);
  assertEquals(h.jam("plank"), 0.75);
});

Deno.test("mayor: carried in an eighth and in a quarter of a day", () => {
  const { h, pass } = town();
  pass(400);
  pass(1, [{ type: "delivered", id: 1, depot: 2, item: "wood", n: 8 }, { type: "hauled", id: 1, site: 3, item: "wood", n: 4 }, { type: "hauled", id: 1, site: 3, item: "wood", n: 4 }]);
  assertEquals([h.moved("wood"), h.moved("wood", QUARTER)], [12, 12]);
  pass(240);
  assertEquals([h.moved("wood"), h.moved("wood", QUARTER)], [0, 12]);
  pass(200);
  assertEquals(h.moved("wood", QUARTER), 0);
});

Deno.test("mayor: a train takes four goods at most, more wagons for what weighs more", () => {
  assertEquals(share([["ore", 5]]), ["ore"]);
  assertEquals(share([["ore", 1], ["coal", 3]]), ["coal", "coal", "coal", "ore"]);
  assertEquals(share([["a", 1], ["b", 2], ["c", 3], ["d", 4], ["e", 5]]), ["e", "d", "c", "b"]);
  assertEquals(share([["a", 0]]), []);
});
