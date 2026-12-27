/** The homes about a court (grow_home1 to 4), and the huts, timber houses and longères of before: real rules, real generator. */
import { assert, assertEquals } from "@std/assert";
import { grow } from "../../generator/building/grow/grow.ts";
import { HOME_COURT, HOME_KINDS, homesUpTo } from "../../generator/building/grow/homesKinds.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { guide } from "../../../web/gameUi/tutorial.ts";
import { courtOf, isWayTile } from "../courts.ts";
import { bedGroups } from "../dwellers.ts";
import { growRoom, growsOf, newGrow } from "../growing.ts";
import { growRemovable } from "../growRemove.ts";
import { progressOf } from "../objectives.ts";
import { availableBuilds } from "../rules.ts";
import { parse, serialize } from "../save.ts";
import { reduce } from "../state.ts";
import type { GrowAsk } from "../growTypes.ts";
import type { Action, GameState, Placed, WorldView } from "../types.ts";
import { bedsOf } from "../walking.ts";
import { def, game, problems, rules } from "./growGame.ts";

const HOMES = [1, 2, 3, 4];
const WHO: Record<number, string> = { 1: "villager", 2: "villager", 3: "craftsman", 4: "townsman" };
const units = (p: Placed) => p.grow!.done.reduce((n, u) => n + u.n, 0);
const pack = (o: Partial<Placed>) => ({ x: 0, y: 0, r: 0, age: 1, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...o }) as unknown as Placed;
const hut = (id: number, x: number) => pack({ id, build: "hut", x, cells: [{ x, y: 0 }] });
const oldHome = (id: number) => pack({ id, build: "grow_colombage", age: 3, cells: [{ x: 0, y: 0 }], grow: newGrow(77, 0, 1) });

Deno.test("each home is offered at its age; the hut and the longère no longer are", () => {
  assertEquals(problems, []);
  const open = (age: number) => availableBuilds(game(age).s, rules).map((b) => b.id);
  assert(open(1).includes("grow_home1") && !open(1).includes("grow_home3"));
  assert(open(2).includes("grow_home2") && !open(1).includes("grow_home2") && !open(2).includes("grow_home3"));
  assert(open(3).includes("grow_home3") && !open(3).includes("grow_home4"));
  assert(open(4).includes("grow_home4"));
  for (const id of ["hut", "grow_timber", "grow_colombage"]) assert(!open(4).includes(id), id);
});

Deno.test("the rules name the pieces the generator knows, with their beds and who lives there", () => {
  for (const n of HOMES) {
    const d = def(`grow_home${n}`);
    for (const k of d.grows!.kinds) {
      // the great place of the age is one more piece, with no beds
      if (k.id === HOME_COURT[n] || k.way) continue; // nor do the free pieces of way
      const own = HOME_KINDS[k.id];
      assert(homesUpTo(n).includes(k.id), k.id);
      assertEquals([k.gives?.beds, k.target], [own.beds, k.id]);
      if (own.beds) assertEquals([k.gives!.dweller, k.gives!.dwellerAge], [WHO[own.age], own.age], k.id);
    }
    assertEquals([d.dweller, d.dwellerAge], [WHO[n], n]);
    assert(BUILDINGS[d.grows!.config].startTileOptions[0].name!.length && HOME_COURT[n]);
  }
});

for (const n of HOMES) {
  Deno.test(`the home of age ${n} houses people at once, then grows piece by piece to its full size`, () => {
    const g = game(n), id = g.put(`grow_home${n}`, 0, 0), d = def(`grow_home${n}`), p = () => g.at(id);
    const base = bedsOf(g.s, rules, p(), true);
    assert(base >= d.houses!);
    g.finish(id);
    assertEquals(p().grow!.done, [{ kind: d.grows!.first!, n: 1 }]);
    p().level = 3; // its top size
    for (let i = 0, k = 0; units(p()) < d.grows!.max && i < d.grows!.max + 8; i++) {
      const next = growRoom(growsOf(rules, p())!, p().grow!.done, [], g.s.unlocks).next, before = bedsOf(g.s, rules, p(), true), kind = next[k++ * 5 % next.length], had = units(p());
      g.order(id, kind);
      if (units(p()) > had) assertEquals(bedsOf(g.s, rules, p(), true) - before, def(`grow_home${n}`).grows!.kinds.find((q) => q.id === kind)!.gives?.beds ?? 0, kind);
    }
    assertEquals(units(p()), d.grows!.max, `${g.events.filter((e) => e === "growFailed").length} pieces with no room`);
    // every bed belongs to a piece, and says who lives in it
    const groups = bedGroups(g.s, rules, p());
    assertEquals(groups.reduce((sum, b) => sum + b.beds, 0), bedsOf(g.s, rules, p()));
    assert(groups.slice(1).every((b) => b.kind === WHO[b.age]));
    assert(bedsOf(g.s, rules, p(), true) > base);
    assert(!p().grow!.names.some((x) => /fence/i.test(x)));
  });

  Deno.test(`pieces of the home of age ${n} are taken back one by one`, () => {
    const g = game(n), id = g.put(`grow_home${n}`, 0, 0), p = () => g.at(id);
    p().level = 3; // the small homes hold fewer than eight pieces below
    const base = bedsOf(g.s, rules, p(), true);
    g.finish(id);
    for (let i = 0; i < 7; i++) {
      const next = growRoom(growsOf(rules, p())!, p().grow!.done, [], g.s.unlocks).next;
      g.order(id, next[i * 5 % next.length]);
    }
    for (let left = units(p()); left > 0; left--) {
      const all = p().grow!.done.flatMap((u) => Array(u.n).fill(u.kind)), kind = growRemovable(rules, p()).find((r) => !r.why)!.kind;
      g.act({ type: "growRemove", id, units: [all.lastIndexOf(kind)] });
      for (let i = 0; i < 80 && p().grow!.cut; i++) g.step(1);
      assertEquals(units(p()), left - 1, kind);
    }
    assertEquals(bedsOf(g.s, rules, p(), true), base);
  });
}

Deno.test("a new game houses its first people: the first home stands for the hut in the quest and the tutorial", () => {
  const g = game(1), quest = rules.objectives.find((o) => o.id === "m_hut")!, fire = g.put("campfire", 8, 8);
  assert(fire);
  assertEquals(progressOf(quest.when, g.s, rules).have, 0);
  g.s.done = rules.objectives.slice(0, rules.objectives.indexOf(quest)).map((o) => o.id);
  const id = g.put("grow_home1", 4, 0);
  assertEquals(progressOf(quest.when, g.s, rules).have, 1);
  assert(guide(g.s, rules, 50, null)?.id !== "hut");
  g.s.calm = false;
  for (let i = 0; i < 600 && g.s.citizens.length < 2; i++) g.step(1);
  assertEquals(g.s.citizens.length >= 2 && g.s.citizens.every((z) => z.home === id), true);
});

Deno.test("an old save with huts and a longère loads as it was; they count as the new homes", () => {
  const g = game(3);
  g.s.placed.push(oldHome(501), hut(500, 30));
  g.finish(501);
  for (const k of ["yard", "rooms", "yard"]) g.order(501, k);
  // the beds the researches add are not counted here
  g.s.unlocks = [];
  const before = structuredClone(g.s.placed), { state } = parse(serialize(g.s));
  assertEquals(state!.placed.map((p) => [p.id, p.build, p.cells, p.grow?.grown, p.grow?.closed, p.grow?.done]), before.map((p) => [p.id, p.build, p.cells, p.grow?.grown, p.grow?.closed, p.grow?.done]));
  assertEquals([bedsOf(state!, rules, state!.placed.at(-1)!, true), bedsOf(state!, rules, state!.placed.at(-2)!, true)], [2, 4 + 2]);
  const have = (build: string, type: "built" | "grown") => progressOf({ type, build, n: 3 }, state!, rules).have;
  assertEquals([have("grow_home1", "built"), have("grow_home3", "built"), have("grow_home3", "grown")], [1, 1, 3]);
  // it still grows and shrinks with its own pieces
  g.order(501, "wing");
  assertEquals(units(g.at(501)), 4);
  g.act({ type: "growRemove", id: 501, units: [3] });
  for (let i = 0; i < 80 && g.at(501).grow!.cut; i++) g.step(1);
  assertEquals(units(g.at(501)), 3);
});

Deno.test("an old save with a timber house loads as it was: same tiles, beds and people, and it still grows and shrinks", () => {
  const g = game(3), ids = [10, 11];
  g.s.placed.push(pack({ id: 502, build: "grow_timber", age: 2, cells: [{ x: 0, y: 0 }], grow: newGrow(41, 0, 1) }));
  g.finish(502);
  for (const k of ["yard", "rooms", "yard", "rooms"]) g.order(502, k);
  g.s.unlocks = [];
  g.s.citizens = ids.map((id) => ({ id, home: 502, job: null, x: 0, y: 0, phase: "idle", route: [] })) as unknown as GameState["citizens"];
  const before = structuredClone(g.at(502)), { state } = parse(serialize(g.s)), p = state!.placed.find((q) => q.id === 502)!;
  assertEquals([p.build, p.cells, p.grow!.names, p.grow!.grown, p.grow!.closed, p.grow!.done], [before.build, before.cells, before.grow!.names, before.grow!.grown, before.grow!.closed, before.grow!.done]);
  assertEquals([bedsOf(state!, rules, p, true), state!.citizens.filter((z) => z.home === 502).length], [2 + 2, 2]);
  assertEquals([progressOf({ type: "built", build: "grow_home2", n: 1 }, state!, rules).have, progressOf({ type: "grown", build: "grow_home2", n: 3 }, state!, rules).have], [1, 4]);
  g.order(502, "wing");
  assertEquals(units(g.at(502)), 5);
  g.act({ type: "growRemove", id: 502, units: [4] });
  for (let i = 0; i < 80 && g.at(502).grow!.cut; i++) g.step(1);
  assertEquals(units(g.at(502)), 4);
});

Deno.test("a hut becomes the first home where it stands, and keeps its people", () => {
  const g = game(1);
  g.s.unlocks = [];
  g.s.placed.push(hut(500, 0));
  g.s.citizens = [10, 11].map((id) => ({ id, home: 500, job: null, x: 0, y: 0, phase: "idle", route: [] })) as unknown as GameState["citizens"];
  g.fill(50);
  g.act({ type: "move", x: 1, y: 0 });
  g.act({ type: "upgrade", id: 500, build: "grow_home1" });
  for (let i = 0; i < 20; i++) g.step();
  const p = g.at(500);
  assertEquals([p.build, p.grow!.was, p.grow!.done, bedsOf(g.s, rules, p, true)], ["grow_home1", undefined, [{ kind: "hut", n: 1 }], 4]);
  assertEquals(g.s.citizens.filter((z) => z.home === 500).length, 2);
});

Deno.test("a home with no room for its court starts once the ground round it is cleared, without loading the game again", () => {
  let hill = true;
  const view: WorldView = { near: () => [], growLand: () => ({ water: () => false, level: (x, y) => hill && Math.max(Math.abs(x), Math.abs(y)) > 2 ? 9 : 0 }) };
  let s = game(3).s, ask: GrowAsk | undefined;
  const act = (a: Action) => {
    const r = reduce(s, a, rules, view);
    s = r.state;
    for (const e of r.events) if (e.type === "growReady") ask = e.ask;
  };
  const answer = () => act({ type: "grown", id: s.placed[0].id, answer: grow(BUILDINGS.grow_home3, ask!) });
  s.inventory = { size: 400, slots: rules.items.filter((i) => !i.tool).map((i) => ({ id: i.id, n: 200 })) };
  act({ type: "move", x: 1, y: 0 });
  act({ type: "place", build: "grow_home3", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }] });
  act({ type: "work", id: s.placed[0].id, dt: 1000 });
  act({ type: "tick", dt: 1 });
  answer();
  assertEquals(s.placed[0].grow!.grown.length, 0);
  // nothing changed: the generator is not run again, and the player walking about changes nothing
  ask = undefined;
  act({ type: "move", x: -2, y: -2 });
  for (let i = 0; i < 30; i++) act({ type: "tick", dt: 1 });
  assertEquals(ask, undefined);
  hill = false;
  ask = undefined;
  for (let i = 0; i < 6; i++) act({ type: "tick", dt: 1 });
  assert(ask);
  assert(!(ask as GrowAsk).blocked.includes("-2,-2"), "the player is moved off what grows: their tile forbids nothing");
  answer();
  assert(s.placed[0].grow!.grown.length > 0);
});

Deno.test("a new stone storey is of stone; one of before stays of oak, and can still be taken out", () => {
  const g = game(4);
  g.s.placed.push(oldHome(501));
  g.finish(501);
  for (const k of ["yard", "rooms", "yard", "rooms", "rooms", "wing", "stone"]) g.order(501, k);
  const p = g.at(501), layer = (p: Placed) => new Set(p.grow!.grown.map((c) => p.grow!.names[c[2]].slice(0, 7)));
  assertEquals([p.grow!.done.at(-1)!.kind, layer(p).has("HouseH4"), layer(p).has("HouseH3")], ["stone", true, false]);
  // the save of before: the same storey in oak, and no count of the tiles of each unit
  p.grow!.names = p.grow!.names.filter((n) => !n.startsWith("HouseH4")).length ? p.grow!.names.map((n) => n.replace("HouseH4", "HouseH3")) : [];
  delete p.grow!.tiles;
  const ask = { config: "grow_house3", seed: p.grow!.seed, reach: 12, blocked: [], units: [], from: { names: p.grow!.names, grown: p.grow!.grown, closed: p.grow!.closed, done: p.grow!.done } };
  const same = grow(BUILDINGS.grow_house3, ask);
  assert(same.ok && !same.grown.some((c) => same.names[c[2]].startsWith("HouseH4")));
  g.act({ type: "growRemove", id: 501, units: [units(p) - 1] });
  for (let i = 0; i < 80 && g.at(501).grow!.cut; i++) g.step(1);
  const now = g.at(501);
  assertEquals([units(now), layer(now).has("HouseH3"), layer(now).has("HouseH4")], [6, false, false]);
});

Deno.test("the ways of a home are walked by all: its paths, galleries and passages, not its walls, fires and wells", () => {
  for (const n of ["Ground1InA", "Ground4EndC", "Gallery3Lone", "Gate3Line4", "Gate4Line3", "Ground2InB", "Gallery2Lone"]) assert(isWayTile(n), n);
  for (const n of ["Gate3Line1", "Gate3End4", "HearthLone12", "PlotLone12", "SquareLone12", "WellLone12", "Hall2Lone2", "Porch2Lone0", "Shed2Lone1", "Garden2Lone3", "Orchard2Lone2", "Cabin2Turn4", "HutLone4", "Thing3A", "Plants1A", "GroveB", "HouseStart"]) assert(!isWayTile(n), n);
  const g = game(1), id = g.put("grow_home1", 0, 0);
  g.finish(id);
  // the way round the hearth is one piece, from the lane to the door of the first hut
  const court = courtOf(g.at(id)), seen = new Set([[...court][0]]);
  for (const k of seen) {
    const [x, y] = k.split(",").map(Number);
    for (const q of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (court.has(q)) seen.add(q);
  }
  assert(court.size >= 8 && seen.size === court.size, `${seen.size} of ${court.size}`);
});

Deno.test("the stone houses of age 4 are laid tile by tile: inner corners, and each tile meets the next as the graph says", () => {
  const cfg = BUILDINGS.grow_home4, side = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const faces = new Map(cfg.listFaceKey.map((t) => [t.name!, t.face])), links = new Set(cfg.faceLinks!.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
  const g = game(4), id = g.put("grow_home4", 0, 0);
  g.finish(id);
  g.at(id).level = 3;
  // the houses of stone first, whatever else the rules ask for between them
  const stone = ["town4", "step4", "town4", "gate4", "tall4", "step4", "town4", "step4"];
  for (let i = 0; i < 16 && stone.length; i++) {
    const next = growRoom(growsOf(rules, g.at(id))!, g.at(id).grow!.done, [], g.s.unlocks).next;
    g.order(id, next.includes(stone[0]) ? stone.shift()! : next.find((k) => !stone.includes(k)) ?? next[0]);
  }
  const { names, grown, closed } = g.at(id).grow!, top = new Map([...grown, ...closed].map((c) => [`${c[0]},${c[1]}`, c]));
  const house = (c?: number[]) => !!c && /^(Town4|Step4|Tall4|Gate4)(End|Line|Turn|Fork)\d$/.test(names[c[2]]);
  let corners = 0;
  for (const [k, c] of top) {
    if (!house(c)) continue;
    const [x, y] = k.split(",").map(Number);
    if (/(Turn|Fork)4$/.test(names[c[2]])) corners++;
    side.forEach(([i, j], s) => {
      const next = top.get(`${x + i},${y + j}`);
      if (house(next)) assert(links.has(`${faces.get(names[c[2]])![(s - c[3] + 4) % 4]}|${faces.get(names[next![2]])![(s + 2 - next![3] + 4) % 4]}`), `${names[c[2]]} by ${names[next![2]]}`);
    });
  }
  assert(corners > 0);
  assert(closed.some((c) => /^Gate4Line4$/.test(names[c[2]])), "the way through");
});
