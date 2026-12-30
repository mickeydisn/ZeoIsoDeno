/**
 * The stalls that the long robot found, as a player would feel them: a carrier stuck with a load, a reserve
 * full of one thing, a bed that no path leads from, a reserve that holds the stock but is not linked.
 *
 *   deno test -A libs/engine/game/tests/blocages_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { crewOf } from "../conf.ts";
import type { GameState } from "../types.ts";
import { hamlet, pass, put, R, sim, why } from "./hameau.ts";

const at = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const amount = (s: GameState, id: number, item: string) => at(s, id).store.find((x) => x.id === item)?.n ?? 0;
const total = (s: GameState, item: string) => s.placed.reduce((n, p) => n + (p.store.find((x) => x.id === item)?.n ?? 0) + (p.input.find((x) => x.id === item)?.n ?? 0), 0) +
  s.citizens.reduce((n, z) => n + (z.carry?.id === item ? z.carry.n : 0), 0);

/** Two reserves, a rope maker and a relay; the carriers are at work. */
function camp() {
  const h = hamlet([["pile", "woodpile", 14], ["pile2", "woodpile", 30], ["cordier", "ropewalk", 6], ["relais", "relay", 10]]);
  return { h, s: pass(h.s, 60) };
}

/** The first carrier of the relay is made to stand at `where` with a load of 4 ropes taken from `from`. */
function holding(s: GameState, relay: number, where: number, from: number, n = 4) {
  const porter = s.citizens.find((z) => z.job === relay)!;
  porter.carry = { id: "rope", n };
  porter.from = from;
  porter.at = where;
  porter.phase = "handle";
  porter.timer = 10;
  delete porter.trip;
  return porter.id;
}

Deno.test("porteur figé : la réserve est pleine, il essaie une autre réserve reliée", () => {
  const { h, s: s0 } = camp();
  const s = structuredClone(s0);
  at(s, h.id.pile).store = [{ id: "stone", n: 60 }];
  const id = holding(s, h.id.relais, h.id.pile, h.id.cordier);
  const after = pass(s, 60);
  assertEquals(amount(after, h.id.pile2, "rope") + amount(after, h.id.cordier, "rope") >= 4, true, "la corde est rangée");
  assert(!after.citizens.find((z) => z.id === id)!.stuck);
});

Deno.test("porteur figé : plus aucune réserve ne prend sa charge, elle retourne d'où elle vient", () => {
  const { h, s: s0 } = camp();
  const s = structuredClone(s0);
  for (const id of [h.id.pile, h.id.pile2]) at(s, id).store = [{ id: "stone", n: 60 }];
  at(s, h.id.cordier).store = [];
  const porterId = holding(s, h.id.relais, h.id.pile, h.id.cordier);
  const after = pass(s, 40);
  const porter = after.citizens.find((z) => z.id === porterId)!;
  assertEquals(porter.carry, null, "la charge est posée");
  assert(amount(after, h.id.cordier, "rope") >= 4, "elle est revenue dans la sortie du cordier");
  assert(!porter.stuck);
});

Deno.test("porteur figé : s'il ne peut vraiment rien en faire, il attend avec sa charge et laisse sa place à un autre", () => {
  const { h, s: s0 } = camp();
  let s = structuredClone(s0);
  s = pass(s, 400); // all the citizens have come
  for (const id of [h.id.pile, h.id.pile2]) at(s, id).store = [{ id: "stone", n: 60 }];
  at(s, h.id.cordier).store = [{ id: "rope", n: 12 }]; // its output is full too: nowhere to take the load back
  const porters = s.citizens.filter((z) => z.job === h.id.relais).map((z) => z.id);
  assertEquals(porters.length, 2);
  for (const id of porters) {
    const z = s.citizens.find((x) => x.id === id)!;
    z.carry = { id: "rope", n: 4 };
    z.from = h.id.cordier;
    z.at = h.id.pile;
    z.phase = "handle";
    z.timer = 10;
    delete z.trip;
  }
  const rope = total(s, "rope");
  s = pass(s, 30);
  for (const id of porters) {
    const z = s.citizens.find((x) => x.id === id)!;
    assert(z.stuck, "il attend avec sa charge");
    assertEquals(z.why?.code, "reserve_full");
  }
  assert(crewOf(s, at(s, h.id.relais)).every((z) => !porters.includes(z.id)), "ils ne comptent plus dans l'équipe du relais");
  s = pass(s, 30);
  assert(s.citizens.some((z) => z.job === h.id.relais && !porters.includes(z.id)), "un autre habitant a pris la place");
  assertEquals(total(s, "rope"), rope, "aucune corde perdue ni créée"); // (the maker is stopped: its output is full)
});

Deno.test("porteur : il ne part pas chercher ce qu'aucune place ne peut recevoir, en comptant ce qui est déjà en route", () => {
  const { h, s: s0 } = camp();
  const s = structuredClone(s0);
  at(s, h.id.pile).store = [{ id: "stone", n: 56 }]; // room for 4 ropes
  at(s, h.id.pile2).store = [{ id: "stone", n: 60 }];
  at(s, h.id.cordier).store = [{ id: "rope", n: 8 }];
  for (const z of s.citizens) if (z.job === h.id.relais) { z.phase = "wait"; z.timer = 10; z.carry = null; delete z.trip; z.at = h.id.relais; }
  const after = pass(s, 3);
  const goingToCollect = after.citizens.filter((z) => z.trip && z.trip.source === null && z.trip.work === h.id.cordier);
  assertEquals(goingToCollect.length <= 1, true, `${goingToCollect.length} porteurs partis pour une place de 4`);
});

Deno.test("cause : la réserve pleine dit de quoi elle est pleine (atelier, poste)", () => {
  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6], ["relais", "relay", 10]], { fiber: 20 });
  let s = structuredClone(h.s);
  at(s, h.id.pile).store = [{ id: "stone", n: 60 }];
  at(s, h.id.cordier).store = [{ id: "rope", n: 12 }];
  s = pass(s, 100);
  assertEquals(why(s, h.id.cordier), "reserve_full");
  const f = sim(s, { type: "move", x: 0, y: 3 }).state;
  const flow = (await_flows(f)).find((b) => b.id === h.id.cordier)!;
  assertEquals(flow.why?.vars?.item, "Pierre");
  assert(R.texts.reserve_full === undefined || !/Â(?!ge)/.test(R.texts.reserve_full));
});

import { flows } from "../goods/flows.ts";
const await_flows = (s: GameState) => flows(s, R).buildings;

Deno.test("cause : le stock est dans une réserve que rien ne relie à l'atelier, la cause le dit", () => {
  const h = hamlet([["pile", "woodpile", 14], ["carpenter", "carpenter", 6], ["relais", "relay", 10]]);
  let { s } = put(h.s, "woodpile", 70, 1); // beyond the end of the street: no path
  const far = s.placed.find((p) => p.x === 70)!;
  far.store = [{ id: "wood", n: 40 }];
  s = pass(s, 60);
  assertEquals(why(s, h.id.carpenter), "reserve_not_linked");
});

Deno.test("porteur : il ne prend à l'atelier que ce que la réserve peut recevoir (pas de charge bloquée dans les mains)", () => {
  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6], ["relais", "relay", 10]]);
  let s = pass(h.s, 60);
  at(s, h.id.pile).store = [{ id: "stone", n: 58 }]; // room for 2 pieces only
  at(s, h.id.cordier).store = [{ id: "rope", n: 8 }];
  at(s, h.id.cordier).input = [];
  const rope = total(s, "rope");
  s = pass(s, 60);
  assert(!s.citizens.some((z) => z.stuck), "aucun porteur ne reste figé avec une charge");
  assert(s.citizens.every((z) => !z.carry || z.carry.n <= 2), "pas de charge de plus de 2 en route");
  assertEquals(total(s, "rope"), rope, "aucune corde perdue ni créée");
});

Deno.test("porteur : il ne ramasse pas sans fin des planches que personne ne manque, pendant qu'un autre atelier attend sa matière", () => {
  // the carpenter's output is full of planks, the engraver has all it needs, the reserves take nothing more of them
  // (full), and the rope maker waits for fibres that a reserve holds: the carriers must feed the rope maker
  const h = hamlet([["pile", "woodpile", 14], ["charp", "carpenter", 6], ["grav", "engraver", 22], ["cordier", "ropewalk", 30], ["relais", "relay", 10]]);
  let s = pass(h.s, 400);
  const r = at(s, h.id.pile);
  r.store = [{ id: "stone", n: 40 }, { id: "fiber", n: 20 }];
  at(s, h.id.charp).store = [{ id: "plank", n: 8 }];
  at(s, h.id.charp).input = [];
  at(s, h.id.grav).input = [{ id: "plank", n: 6 }, { id: "rope", n: 6 }];
  at(s, h.id.cordier).input = [];
  at(s, h.id.cordier).store = [];
  s = pass(s, 150);
  const fed = amount(s, h.id.cordier, "rope") > 0 || at(s, h.id.cordier).input.some((x) => x.id === "fiber" && x.n > 0) || at(s, h.id.cordier).cycle !== undefined;
  assert(fed, `le cordier a reçu ses fibres (cause : ${why(s, h.id.cordier)})`);
});
