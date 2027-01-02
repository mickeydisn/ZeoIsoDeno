/** The mayor and the current (mayor/lever/power.ts): a generator when short, a line to who is apart, nothing when fed. */
import { assert, assertEquals } from "@std/assert";
import { playRules } from "../../../server/play/playRules.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { power } from "../mayor/lever/power.ts";
import { Quarters } from "../mayor/place/quarters.ts";
import { newGame } from "../state.ts";
import type { Hands } from "../mayor/act/hands.ts";

const rules = await playRules();
loadHabits(rules);

/** A city of age 5 that knows and has everything: quarters on one street, each holding `held`; one with no dynamo is of age 5. */
function city(...held: string[][]) {
  return town(6, 999, held);
}

/** The same with quarters `apart` tiles from each other, and `has` of everything. */
function town(apart: number, has: number, held: string[][]) {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.age = 5;
  s.unlocks = rules.unlocks.map((u) => u.id);
  held.forEach((kinds, i) => {
    const id = i + 1, x = i * apart, build = kinds.length ? "grow_craft4" : "grow_craft5";
    s.placed.push({ id, build, level: 4, x, y: 0, r: 0, cells: [{ x, y: 0 }], built: true, input: [], store: [], grow: { done: kinds.map((kind) => ({ kind, n: 1 })), grown: [{}], pylon: { x, y: 1, side: 0 } } } as never);
    if (kinds.includes("dynamo4")) s.placed.push({ id: 100 + id, build: "winddynamo", x, y: 0, r: 0, cells: [{ x, y: 0 }], built: true, input: [], store: [], part: { of: id, kind: "dynamo4", n: 1 } } as never);
  });
  for (let x = 0; x <= apart * 2; x++) s.paths[`${x},1`] = "earth";
  const sent: { type: string; steps?: { key: string }[] }[] = [];
  const p = {
    s, rules, world: { view: {} }, have: () => has, held: () => has, stored: () => 0, lacks: () => null, parts: () => [], cost: () => [], def: (id: string) => rules.builds.find((b) => b.id === id)!,
    at: (id: number) => s.placed.find((q) => q.id === id), all: (id: string) => s.placed.filter((x) => x.build === id), land: { isOutpost: () => false, beyond: () => false, hidden: () => null },
    send: (a: { type: string }) => (sent.push(a), []), fetch: function* () {
      return true;
    },
  };
  Object.assign(p, { quarters: new Quarters(p as never) });
  return { s, p: p as unknown as Hands, acts: () => [...power(p as never)].filter((a) => a !== null), sent };
}

Deno.test("mayor: short of current, he adds a generator", () => {
  const [act] = city([]).acts();
  assert(act?.do === "pay" && act.because?.startsWith("Ajoute une génératrice"), JSON.stringify(act));
});

Deno.test("mayor: a quarter apart gets its line to the one that gives", () => {
  const { acts, sent } = city(["dynamo4"], []);
  const act = acts().find((a) => a.do === "pay" && a.what === "ligne q2");
  assert(act?.do === "pay", JSON.stringify(acts()));
  act.run().next();
  assertEquals([sent[0].type, sent[0].steps?.length], ["wire", 7]);
});

Deno.test("mayor: nothing to do when all is fed", () => {
  // one dynamo for the next quarter, none that asks yet (an age 4 quarter needs nothing)
  assertEquals(city(["dynamo4"], ["forge3"]).acts(), []);
});

Deno.test("mayor: a long line is laid in pieces, the nearest quarter first, from where it stopped", () => {
  const { s, acts, sent } = town(30, 20, [["dynamo4"], [], []]);
  const piece = () => {
    const act = acts().find((a) => a.do === "pay" && a.what.startsWith("ligne"));
    assert(act?.do === "pay", JSON.stringify(acts()));
    assert(act.cost[0].n <= 12, "only the least piece is asked of the purse");
    act.run().next();
    const steps = sent.at(-1)!.steps as { key: string; links: number }[];
    const wires = { ...s.wires };
    for (const x of steps) wires[x.key] = (wires[x.key] ?? 0) | x.links;
    s.wires = wires;
    return [act.what, steps.length];
  };
  // 31 tiles to the second quarter: 20 that he has, then the 11 left (and the end of the first piece, linked on)
  assertEquals([piece(), piece()], [["ligne q2", 20], ["ligne q2", 12]]);
  assertEquals(piece()[0], "ligne q3");
});

Deno.test("mayor: the line goes through wires and track for nothing", () => {
  const { s, acts, sent } = town(30, 999, [["dynamo4"], []]);
  s.mono = { track: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`${i + 5},1`, { links: (i ? 4 : 0) | (i < 20 ? 1 : 0) }])), stations: [], trains: [], signals: {}, lines: [] } as never;
  const act = acts().find((a) => a.do === "pay" && a.what === "ligne q2");
  assert(act?.do === "pay", JSON.stringify(acts()));
  act.run().next();
  // 0..4 to the rails, 26..30 after them: no wire over the track
  assertEquals(sent[0].steps?.length, 10);
});

Deno.test("mayor: once steam is known, the engine first and no quarter founded for a dynamo", () => {
  const acts = city([]).acts().filter((a) => a.do === "pay" && a.sort !== "street");
  assert(acts[0]?.do === "pay" && acts[0].first && acts[0].because?.includes("à vapeur"), JSON.stringify(acts));
  assert(!acts.some((a) => a.do === "pay" && a.sort === "quarter" && a.build === "grow_craft4"), JSON.stringify(acts));
});

Deno.test("mayor: short of current, no second quarter that would stand in the dark, a workshop one yes", () => {
  const { s, p } = town(6, 999, [[]]);
  s.placed.push({ ...s.placed[0], id: 2, build: "grow_home5", x: 12 });
  const place = (id: string) => p.quarters.place(p.def(id), undefined, { x: 0, y: 0 }).do;
  assertEquals([place("grow_home5"), place("grow_craft5")], ["wait", "pay"]);
});

Deno.test("mayor: a new quarter for an engine is founded by the coal mine", () => {
  const { s, p } = town(6, 999, []);
  s.placed.push({ id: 7, build: "coalmine", x: 40, y: 0, r: 0, cells: [{ x: 40, y: 0 }], built: true, input: [], store: [] } as never);
  const pulls: unknown[] = [], place = p.quarters.place.bind(p.quarters);
  p.quarters.place = (def, item, pull) => (pulls.push(pull), place(def, item, pull));
  [...power(p)];
  assert(pulls.includes(s.placed[0]), JSON.stringify(pulls));
});

Deno.test("mayor: a pylon on the live track has its current, the next quarter gets its line", () => {
  const { s, acts } = town(30, 999, [["dynamo4"], ["forge3"], []]);
  s.mono = { track: { "30,1": { links: 0 } }, stations: [], trains: [], signals: {}, lines: [] } as never;
  s.wires = { ...Object.fromEntries(Array.from({ length: 30 }, (_, x) => [`${x},1`, (x ? 4 : 0) | 1])) };
  s.placed.find((q) => q.id === 2)!.build = "grow_craft5";
  const lines = acts().flatMap((a) => a.do === "pay" && a.what.startsWith("ligne") ? [a.what] : []);
  assertEquals(lines, ["ligne q3"]);
});

Deno.test("mayor: a road cut by a new quarter is joined again round it, so the line can pass", () => {
  const { s, p, acts, sent } = town(12, 999, [["dynamo4"], []]);
  Object.assign(p.world.view, { blocked: () => false });
  // a quarter grew on the road between them
  const wall = Array.from({ length: 5 }, (_, y) => ({ x: 6, y: y - 1 }));
  for (const c of wall) delete s.paths[`${c.x},${c.y}`];
  s.placed.push({ id: 9, build: "grow_home1", x: 6, y: 0, r: 0, cells: wall, built: true, input: [], store: [] } as never);
  const act = acts().find((a) => a.do === "pay" && a.sort === "street" && a.what.endsWith("q2"));
  assert(act?.do === "pay", JSON.stringify(acts()));
  act.run().next();
  for (const t of (sent.at(-1) as unknown as { tiles: { x: number; y: number }[] }).tiles) s.paths[`${t.x},${t.y}`] = "earth";
  assert(acts().some((a) => a.do === "pay" && a.what === "ligne q2"));
});
