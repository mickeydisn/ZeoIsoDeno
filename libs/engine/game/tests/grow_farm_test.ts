/** The farm of age 2, with the real rules and the real generator: each kind of part does its job. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { groveOf, growMissing, growRoom } from "../growing.ts";
import type { GrowAsk } from "../growTypes.ts";
import { haulOf } from "../herds.ts";
import { parse, serialize } from "../save.ts";
import { zoneAt } from "../zones.ts";
import { missingBuilds } from "../research.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Placed, WorldView } from "../types.ts";
import { oldHut } from "./helpers.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
// the relay of the older games: no longer placed alone (a bonus of the stores), still the porters of this chain
delete rules.builds.find((b) => b.id === "relay")!.hidden;
const farm = rules.builds.find((b) => b.id === "grow_farm2")!;
// one farm with every part, to see each do its job: the branches of a quarter are held by its own tests
farm.grows!.levels = farm.grows!.levels!.map(({ start }) => ({ start }));
const KINDS = ["garden", "kitchen", "smokehouse", "field", "reaper", "goat", "sheep", "henhouse", "stable"];
const amount = (l: readonly { id: string; n: number }[], id: string) => l.reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
// ripe wheat, sown round the reaper once it has grown
const wheat: { x: number; y: number; sheet: string; label: string }[] = [];
const view: WorldView = { near: (x, y, r) => wheat.filter((p) => Math.hypot(p.x - x, p.y - y) <= r) };

Deno.test("the farm research is open at its age, with none of its own researches", () => {
  const u = rules.unlocks.find((u) => u.id === "ferme")!;
  assertEquals(u.effects.builds, ["grow_farm2"]);
  const s = newGame(rules);
  s.age = 2;
  // a group: no single workshop is asked, its researches are a choice; the knowledge of the age comes first
  assertEquals([u.needsBuilds, u.needs], [undefined, ["maison_savoir"]]);
  assert(u.group!.includes("cuisson") && u.group!.includes("semailles"));
  assertEquals(missingBuilds(s, rules, u), []);
  s.unlocks = ["maison_savoir"];
  assertEquals(reduce(s, { type: "research", unlock: "ferme" }, rules).state.research?.unlock, "ferme");
  assertEquals(rules.unlocks.find((x) => x.id === "cuisson")!.age, 2);
  // no research done: the yard, the workers and the garden can start it
  const room = growRoom(farm.grows!, [], [], []), locked = room.kinds.filter((k) => k.locked).map((k) => k.id);
  assert(["yard", "worker", "garden"].every((k) => room.next.includes(k)), `${room.next}`);
  assertEquals(KINDS.filter((k) => !locked.includes(k)), ["garden"]);
});

Deno.test("the farm grows every kind, and each part does its job", () => {
  const g = farm.grows!;
  let s: GameState = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 2, calm: true, unlocks: rules.unlocks.filter((u) => (u.age ?? 1) <= 2).map((u) => u.id), placed: [], paths: {} });
  const asks: GrowAsk[] = [], made = new Set<string>(), planted = new Set<string>();
  const act = (a: Action) => {
    const r = reduce(s, a, rules, view);
    s = r.state;
    for (const e of r.events) {
      if (e.type === "refused") throw new Error(`${a.type}: ${e.text}`);
      if (e.type === "growReady") asks.push(e.ask);
      if (e.type === "growFailed") throw new Error("growFailed");
      if (e.type === "workshopMade") made.add(e.item);
      if (e.type === "planted") planted.add(e.label);
    }
  };
  const fill = () => void (s.inventory = { size: 200, slots: rules.items.map((i) => ({ id: i.id, n: 60 })) });
  const put = (b: string, x: number, y: number) => {
    fill();
    act({ type: "move", x: x + 1, y });
    act({ type: "place", build: b, x, y, r: 0, cells: [{ x, y }] });
    const id = s.placed.at(-1)!.id;
    act({ type: "work", id, dt: 1000 });
    return id;
  };
  const huts = [0, -2, -4, -6, -8, -10].map((x) => oldHut(s, x, -1));
  const pile = put("woodpile", -12, 1), relay = put("relay", 16, 2), id = put("grow_farm2", 20, 1);
  act({ type: "path", tiles: Array.from({ length: 33 }, (_, i) => ({ x: i - 12, y: 0 })), on: true });
  const placed = (n: number) => s.placed.find((p) => p.id === n)!;
  const step = () => {
    act({ type: "tick", dt: 0.25 });
    const ask = asks.shift();
    if (ask) act({ type: "grown", id, answer: grow(normalizeConfig(structuredClone(BUILDINGS[g.config])), ask) });
  };
  const order = (kind: string) => {
    fill();
    act({ type: "growOrder", id, units: [{ kind, n: 1 }] });
    act({ type: "move", x: 21, y: 0 });
    for (const st of growMissing(rules, placed(id))) act({ type: "deposit", id, item: st.id, n: st.n });
    for (let i = 0; i < 400 && placed(id).grow!.order; i++) step();
  };
  for (let i = 0; i < 100; i++) step();
  placed(id).level = 3;
  for (const kind of ["yard", "worker", "garden", "yard", "worker", ...KINDS.slice(1, -1), "yard", "yard", "worker", "stable"]) order(kind);
  const part = (kind: string): Placed => s.placed.find((p) => p.part?.of === id && p.part.kind === kind)!;
  assertEquals(placed(id).grow!.done.reduce((n, d) => n + (KINDS.includes(d.kind) ? d.n : 0), 0), KINDS.length, "all grown");
  assertEquals(KINDS.map((k) => part(k).build), ["jardin", "grow_farm2.kitchen~cooked_meat", "smokehouse", "field", "reaper", "pen_goat", "pen_sheep", "henhouse", "stable"]);

  // the pens and the stable are empty, as placed alone, until beasts are put in
  const pens = ["goat", "sheep", "henhouse", "stable"];
  assertEquals(pens.map((k) => part(k).heads), [0, 0, 0, 0]);
  s.inventory.slots = [];
  for (let i = 0; i < 10; i++) step();
  assertEquals(haulOf(s, rules, relay), { load: 1, speed: 1 });
  for (const k of pens) {
    fill();
    act({ type: "stock", id: part(k).id, how: "buy" });
  }
  // one stable a farm now: the relay within its reach
  const stable = part("stable").cells[0];
  const near = { ...s, placed: s.placed.map((p) => p.id === relay ? { ...p, x: stable.x - 8, y: stable.y, cells: [{ x: stable.x - 8, y: stable.y }] } : p) };
  assert(haulOf(near, rules, relay).load > 1, "the stable helps the relay");

  for (let i = 0; i < 6; i++) {
    const n = s.nextId++;
    s.citizens.push({ id: n, name: `n${n}`, home: huts[i], job: null, depot: null, phase: "idle", x: -i * 2, y: -1, carry: null, route: [], leg: 0, timer: 0, why: null });
  }
  s.inventory.slots = [];
  placed(pile).store = [{ id: "seed_tree", n: 20 }, { id: "grain", n: 20 }];
  // one workshop at a time: its materials are brought by hand, the people go to it
  const works = [["kitchen", "cooked_meat"], ["smokehouse", "smoked_meat"], ["goat", "milk"], ["sheep", "wool"], ["henhouse", "egg"]];
  const off = (but: string) => {
    for (const k of KINDS) part(k).conf = k === but ? undefined : { off: true };
  };
  for (const [kind, item] of works) {
    off(kind);
    fill();
    act({ type: "move", x: part(kind).x, y: part(kind).y });
    for (const item of ["meat", "wood", "fiber", "grain"]) {
      const r = reduce(s, { type: "deposit", id: part(kind).id, item, n: 8 }, rules, view);
      if (!r.events.some((e) => e.type === "refused")) s = r.state;
    }
    for (let i = 0; i < 4 * 400 && !made.has(item); i++) step();
    assert(made.has(item), `${kind}: ${JSON.stringify(part(kind))}`);
  }
  off("reaper");
  const at = part("reaper");
  wheat.push(...[-4, -3, 3, 4].flatMap((dx) => [-2, -1, 1, 2].map((dy) => ({ x: at.x + dx, y: at.y + dy, sheet: "VoxFlower", label: "vox_crops_wheatStageB" }))));
  at.supply = null;
  let grain = 0;
  for (let i = 0; i < 4 * 400 && !grain; i++) step(), grain += amount(part("reaper").store, "grain") + s.citizens.reduce((n, z) => n + (z.carry?.id === "grain" ? 1 : 0), 0);
  assert(grain > 0, "wheat reaped");
  for (const k of KINDS) part(k).conf = undefined;
  placed(pile).store = [{ id: "seed_tree", n: 20 }, { id: "grain", n: 20 }];
  for (let i = 0; i < 4 * 200; i++) step();
  assertEquals([...planted].sort(), ["vox_crops_wheatStageB"]);

  // the wheat grows on the field's own tiles, and nowhere else
  // not on the sower's house, which came with the field
  const field = () => part("field"), tiles = () => new Set(groveOf(placed(id)).map((c) => `${c.x},${c.y}`));
  const own = new Set(field().cells.map((c) => `${c.x},${c.y}`));
  assert([...tiles()].every((k) => own.has(k)) && [16, 20].includes(own.size) && tiles().size === own.size - 4, `${own.size} ${tiles().size}`);
  const sown = () => Object.keys(s.planted ?? {});
  assert(sown().length > 0 && sown().every((k) => tiles().has(k)), `sown ${sown()} on ${[...tiles()]}`);
  assertEquals(zoneAt(s, rules, field())!.tiles!.length, tiles().size);
  // it is cut where it stands, once ripe, then there again
  part("reaper").store = [];
  wheat.length = 0;
  const cut = new Set<string>();
  for (let i = 0; i < 4 * 400; i++) {
    step();
    for (const k of sown()) if (s.hits[k] || s.harvested[k] !== undefined) cut.add(k);
  }
  assert(cut.size > 0, "cut on its tiles");
  // a save keeps the plants and the plots; an old farm (no plots written) gets them back
  const back = parse(serialize(s)).state!;
  assertEquals(back.planted, s.planted);
  delete placed(id).grow!.grove;
  step();
  assertEquals(placed(id).grow!.grove!.length, field().cells.length - 4);
  // grown again: the plants stay, and there is more to sow on
  const had = sown(), before = tiles().size;
  order("field");
  assert(tiles().size >= before + 12 && had.every((k) => k in s.planted!), "growth keeps the wheat");
});
