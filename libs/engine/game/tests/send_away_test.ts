/** The action `sendAway` (homes.ts): the player empties a home, to take it down or to take a piece out. */
import { assert, assertEquals } from "@std/assert";
import { growRemovable } from "../growing/remove.ts";
import { homesNow, lodgedAt } from "../people/homes.ts";
import { parse, serialize } from "../saves/save.ts";
import type { Action, GameState } from "../types.ts";
import { bedsOf } from "../research/effects.ts";
import { game, rules } from "./growGame.ts";
import { hamlet, pass, R, sim } from "./hameau.ts";

const act = (s: GameState, a: Action) => {
  const r = sim(s, a);
  assertEquals(r.events.filter((e) => e.type === "refused"), []);
  return r;
};
const refused = (s: GameState, a: Action) => sim(s, a).events.flatMap((e) => e.type === "refused" ? [e.reason] : []);
const at = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const full = () => {
  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6]]);
  return { h, s: pass(h.s, 60) };
};

Deno.test("sendAway: to a free bed elsewhere, those without work first, the work is kept", () => {
  const { h, s } = full(), from = h.id.hut1;
  // every bed of the second hut is freed
  const free = { ...s, citizens: s.citizens.filter((z) => z.home !== h.id.hut2) };
  const here = free.citizens.filter((z) => z.home === from);
  const first = [...here].sort((a, b) => Number(a.job !== null) - Number(b.job !== null) || b.id - a.id)[0];
  const r = act(free, { type: "sendAway", id: from });
  assertEquals(r.events.filter((e) => e.type === "citizenMoved"), [{ type: "citizenMoved", id: first.id, home: h.id.hut2 }]);
  assertEquals(r.state.citizens.find((z) => z.id === first.id)!.job, first.job);
  assertEquals([r.state.citizens.length, lodgedAt(r.state, from)], [free.citizens.length, here.length - 1]);
  assertEquals(at(r.state, from).conf!.beds, bedsOf(free, R, at(free, from)) - 1);
});

Deno.test("sendAway: with no bed they leave, the job is freed, the home can go, newcomers come back with the beds", () => {
  const { h, s } = full();
  const worker = s.citizens.find((z) => z.job !== null)!, from = worker.home, n = lodgedAt(s, from);
  const r = act(s, { type: "sendAway", id: from, n: 99 });
  assertEquals(r.events.filter((e) => e.type === "citizenLeft").length, n);
  assert(r.events.some((e) => e.type === "citizenLeft" && e.why === "sent_away"));
  let now = r.state;
  assertEquals([now.citizens.length, lodgedAt(now, from), homesNow(now, R).homeless.length], [s.citizens.length - n, 0, 0]);
  assert(now.placed.every((p) => p.worker !== worker.id));
  assertEquals(refused(now, { type: "sendAway", id: from }), ["nobody_here"]);
  assertEquals(refused(now, { type: "sendAway", id: h.id.fire }), ["not_a_home"]);
  now = parse(serialize(now)).state!;
  assertEquals(pass(now, 120).citizens.length, now.citizens.length, "no newcomer takes the place");
  const opened = act(now, { type: "configure", id: from, set: { beds: null } }).state;
  assertEquals(pass(opened, 300).citizens.length, s.citizens.length);
  const p = at(now, from), gone = act(act(now, { type: "move", x: p.x + 1, y: p.y }).state, { type: "dismantle", id: from });
  assert(gone.events.some((e) => e.type === "dismantled"));
});

Deno.test("sendAway: a growing home, by kind, then a piece can be taken out", () => {
  const g = game(1), id = g.put("grow_home1", 0, 0);
  g.finish(id);
  g.order(id, g.at(id).grow!.done[0].kind);
  g.order(id, "hearth"); // the fire that draws people is a block of the home quarter
  for (let i = 0; i < 600; i++) g.step(1);
  const lodged = lodgedAt(g.s, id);
  assert(lodged > 0);
  assertEquals(g.at(id).conf?.beds, undefined);
  assert(growRemovable(rules, g.at(id)).length > 0);
  let no = "";
  try {
    g.act({ type: "sendAway", id, kind: "townsman" });
  } catch (e) {
    no = (e as Error).message;
  }
  assertEquals(no, "sendAway: Personne de ce genre n'habite ici.");
  g.act({ type: "sendAway", id, kind: "villager", n: lodged });
  assertEquals([lodgedAt(g.s, id), bedsOf(g.s, rules, g.at(id))], [0, bedsOf(g.s, rules, g.at(id), true) - lodged]);
  g.act({ type: "growRemove", id, units: [1] });
  assertEquals(g.at(id).grow!.cut!.units, [1]);
});
