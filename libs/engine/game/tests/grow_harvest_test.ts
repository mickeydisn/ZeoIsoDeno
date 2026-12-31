/** The harvest camp, with the real rules and the real generator: the flax part and the nursery part. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { partReach } from "../growing/parts.ts";
import { itemAge } from "../sites/levels.ts";
import { missingBuilds } from "../research/research.ts";
import { parse, serialize } from "../saves/save.ts";
import { zoneAt } from "../work/zones.ts";
import type { GrowAsk } from "../growing/types.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Placed, WorldView } from "../types.ts";
import { oldHut } from "./helpers.ts";
import { growRoom } from "../growing/room.ts";
import { growMissing } from "../growing/pay.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const camp = rules.builds.find((b) => b.id === "grow_harvest1")!;
// forest and plants never share a camp; here one camp holds both, to see each do its work
camp.grows!.levels = camp.grows!.levels!.map(({ start }) => ({ start }));
rules.settings.quarters!.neighbours.harvest = undefined;
const amount = (l: readonly { id: string; n: number }[], id: string) => l.reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
// flax grows all round, a few tiles away; no wild tree at all
// the camp is wide: some of it past its walls
const flax = [-9, -8, -7, -4, -3, -2, 2, 3, 4, 7, 8, 9].flatMap((dx) => [-6, -5, -4, 3, 4, 5].map((y) => ({ x: 20 + dx, y, sheet: "VoxFlower", label: "vox_flower_blue" })));
const view: WorldView = { near: (x, y, r) => flax.filter((p) => Math.hypot(p.x - x, p.y - y) <= r) };

Deno.test("flax and nursery: locked before their research, then the flax is picked and the camp's woodcutters cut what it planted", () => {
  const g = camp.grows!;
  const locked = growRoom(g, [], [], []).kinds.filter((k) => k.locked).map((k) => k.id);
  assert(["flax", "nursery", "flax_field"].every((k) => locked.includes(k)), `${locked}`);
  let s: GameState = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 2, unlocks: rules.unlocks.filter((u) => (u.age ?? 1) <= 2).map((u) => u.id), placed: [], paths: {} });
  const asks: GrowAsk[] = [], planted: { x: number; y: number }[] = [];
  const act = (a: Action) => {
    const r = reduce(s, a, rules, view);
    s = r.state;
    for (const e of r.events) {
      if (e.type === "refused") throw new Error(`${a.type}: ${e.text}`);
      if (e.type === "growReady") asks.push(e.ask);
      if (e.type === "growFailed") throw new Error("growFailed");
      if (e.type === "planted") planted.push({ x: e.x, y: e.y });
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
  const huts = [0, -2, -4].map((x) => oldHut(s, x, -1));
  const pile = put("woodpile", 6, 1), id = put("grow_harvest1", 20, 1);
  act({ type: "path", tiles: Array.from({ length: 33 }, (_, i) => ({ x: i - 8, y: 0 })), on: true });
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
  placed(id).level = 2; // nine parts: past the first size
  for (const kind of ["yard", "yard", "yard", "worker", "flax", "wood", "nursery", "wood", "nursery"]) order(kind);
  const part = (b: string) => s.placed.find((p: Placed) => p.part?.of === id && p.build === b)!;
  const nursery = part("nursery_tree"), single = rules.builds.find((b) => b.id === "nursery_tree")!.planter!;
  assertEquals([part("flaxpicker").part!.kind, nursery.part!.n], ["flax", 2]);
  const reach = partReach(s, rules, nursery)!;
  assert(reach.radius >= single.radius);
  // the research sends its people farther
  assertEquals(zoneAt({ ...s, unlocks: [] }, rules, nursery)!.radius + single.more!.radius, zoneAt({ ...s, unlocks: ["piece_grove"] }, rules, nursery)!.radius);
  for (let i = 0; i < 6; i++) {
    const n = s.nextId++;
    s.citizens.push({ id: n, name: `n${n}`, home: huts[i % 3], job: null, depot: null, phase: "idle", x: -(i % 3) * 2, y: -1, carry: null, route: [], leg: 0, timer: 0, why: null });
  }
  s.inventory.slots = [];
  placed(pile).store = [{ id: "seed_tree", n: 20 }];
  act({ type: "move", x: 0, y: 3 });
  // the reserve is small: what comes in is noted and taken out
  let flaxIn = 0, woodIn = 0, walked = false;
  const sowers = new Set<number>();
  for (let i = 0; i < 4 * 900; i++) {
    // two people for the whole camp: once the flax comes in, it is stopped and they go to the wood
    if (flaxIn && !part("flaxpicker").conf) part("flaxpicker").conf = { off: true };
    step();
    for (const z of s.citizens) if (z.job === nursery.id) {
      sowers.add(z.id);
      if (z.phase === "toPlant" && z.carry?.id === "seed_tree") walked = true;
    }
    flaxIn += amount(placed(pile).store, "flax"), woodIn += amount(placed(pile).store, "wood");
    placed(pile).store = placed(pile).store.filter((x) => x.id === "seed_tree");
  }
  assert(flaxIn > 0, "flax picked");
  assert(planted.length > 0, "trees planted");
  assert(sowers.size > 0 && walked, "somebody walked out to plant them");
  // twice as fast as the rules' seconds
  assert(Object.values(s.planted!).every((e) => e.t <= s.time + single.grow / 2), "planted trees grow fast");
  const taken = new Set([...s.placed.flatMap((p) => p.cells.map((c) => `${c.x},${c.y}`)), ...Object.keys(s.paths)]);
  for (const t of planted) {
    assert(Math.hypot(t.x - reach.x, t.y - reach.y) <= reach.radius, "inside its reach");
    assert(!taken.has(`${t.x},${t.y}`), "on free ground");
  }
  assert(woodIn > 0, `the planted trees are cut: ${JSON.stringify({ wood: part("gatherer"), jobs: s.citizens.map((z) => [z.job, z.why?.code]) })}`);
});

Deno.test("flax is prehistory: its research, its post and the camp's kind, all with goods of age 1", () => {
  const u = rules.unlocks.find((x) => x.id === "camp_lin")!, post = rules.builds.find((b) => b.id === "flaxpicker")!;
  assertEquals(post.age, u.age);
  assert(post.cost.every((c) => itemAge(rules, c.id) <= u.age!), "paid with goods of its age");
  const s = newGame(rules);
  // the camp is a group that asks for no single post; the flax post itself waits for its research
  const camp = rules.unlocks.find((x) => x.id === "camp_recolte")!;
  assertEquals([camp.needsBuilds, camp.group!.includes("camp_lin"), missingBuilds(s, rules, camp)], [undefined, true, []]);
  // an old save that knows the camp but not the flax: it loads with its camp and its flax picker
  s.age = 2;
  s.unlocks = ["camp_recolte"];
  for (const [id, build, x] of [[901, "grow_harvest1", 5], [902, "flaxpicker", 9]] as const) {
    s.placed.push({ id, build, x, y: 5, r: 0, cells: [{ x, y: 5 }], built: true, progress: 1, input: [], store: [], output: [], worker: null, supply: null } as unknown as Placed);
  }
  const back = parse(serialize(s));
  assertEquals([back.problems, back.state!.placed.filter((p) => p.id > 900).map((p) => p.build), back.state!.unlocks], [[], ["grow_harvest1", "flaxpicker"], ["camp_recolte"]]);
});
