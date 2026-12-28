/**
 * The groups: a big research whose frame holds optional researches (`group`, and the workshops of `needsAny`). Its
 * building may be researched, placed and grown without them; each piece waits for its own research, and for that only.
 */
import { assert, assertEquals } from "@std/assert";
import { boxCount, boxOf, choiceCount, frameRole, groupText, isGroup, layoutTree } from "../../../web/gameUi/researchTree.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { growRoom, heldOf, stepGrow } from "../growing.ts";
import { roomContext } from "../quarterRoom.ts";
import type { GrowsDef } from "../growTypes.ts";
import { ageOf, ancestorsOf, missingBuilds, parentsOf } from "../research.ts";
import { availableBuilds, checkRules, openBuilds } from "../rules.ts";
import { parse, serialize } from "../save.ts";
import { newGame, reduce } from "../state.ts";
import type { BuildDef, GameState, Placed, Rules, UnlockDef } from "../types.ts";
import { game } from "./growGame.ts";

const { rules, problems } = checkRules(JSON.parse(await readGameText())) as { rules: Rules; problems: string[] };
const unlock = (id: string) => rules.unlocks.find((u) => u.id === id) as UnlockDef;
const build = (id: string) => rules.builds.find((b) => b.id === id) as BuildDef;

/** The group, its building, what it still needs (from outside its frame), what is only of its group. */
const ALL: [string, string, string[], string[]][] = [
  ["camp_recolte", "grow_harvest1", [], ["gatherer", "fibrepicker", "rootpicker", "hunter", "trapper", "camp_lin"]],
  ["camp_artisans", "grow_craft1", [], []],
  ["depot", "grow_store1", [], []],
  ["charpente", "grow_home2", ["maison_savoir"], ["grande_cabane", "halle"]],
  ["cour_artisans", "grow_craft2", ["maison_savoir"], ["tissage", "four_briques", "mortier", "fosse_goudron", "bas_fourneau"]],
  ["ferme", "grow_farm2", ["maison_savoir"], ["cuisson", "fumage", "semailles", "moisson", "elevage", "bergerie", "poulailler", "ecurie"]],
  ["greniers", "grow_store2", ["cour_artisans"], ["grenier", "lampes"]],
  ["maconnerie", "grow_stone", ["charpente", "grand_scriptorium"], ["entrepot"]],
  ["pan_de_bois", "grow_home3", ["charpente", "poutres"], ["colombages"]],
  ["manufacture", "grow_craft3", ["cour_artisans", "grand_scriptorium"], ["four_cuivre", "forge_clous", "poutres", "pain"]],
  ["magasins_cite", "grow_store4", ["maconnerie", "academie"], []],
  ["ateliers_cite", "grow_craft4", ["manufacture", "academie"], ["lavoir_sable", "saunerie", "verrerie", "acier", "moulin_vent"]],
  ["academie", "grow_research4", ["grand_scriptorium"], []],
  ["ateliers_vapeur", "grow_craft5", ["ateliers_cite", "quartier_sciences"], []],
  ["quartier_brique", "grow_home5", ["cite_pierre", "quartier_sciences"], []],
  ["quartier_sciences", "grow_research5", ["academie"], []],
  ["grands_entrepots", "grow_store5", ["magasins_cite", "quartier_sciences"], []],
  ["cite_electrique", "grow_craft6", ["ateliers_vapeur", "piece_lab6"], []],
  ["jardins_suspendus", "grow_home6", ["quartier_brique", "quartier_sciences"], []],
];
/** Those with nothing optional left: what only served the whole city is in no quarter. */
const EMPTY = ["camp_artisans", "depot", "magasins_cite", "academie", "ateliers_vapeur", "quartier_brique", "quartier_sciences", "grands_entrepots", "cite_electrique", "jardins_suspendus"];
/** Those made of workshops. */
const GROUPS = ALL.filter(([id]) => ["camp_recolte", "camp_artisans", "cour_artisans", "ferme", "manufacture"].includes(id));

/** Everything drawn in the frame of a group but the big research. */
const framed = (id: string) => layoutTree(rules).nodes.filter((n) => n.frame === id && n.id !== id && !n.build && !unlock(n.id).start && !unlock(id).needs?.includes(n.id)).map((n) => n.id);
/** All that a research surely has before it, and nothing more. */
const before = (id: string) => [...ancestorsOf(rules, unlock(id))].filter((x) => id !== "manufacture" || !framed(id).includes(x));

Deno.test("a group needs what comes from outside its frame only; its own researches are optional", () => {
  assertEquals(problems, []);
  for (const [id, b, needs, group] of ALL) {
    const u = unlock(id);
    assertEquals(isGroup(u), !EMPTY.includes(id) || !!u.needsAny, id);
    assertEquals([u.needs ?? [], u.group ?? [], u.effects.builds], [needs, group, [b]], id);
    for (const x of group) assert(ageOf(rules, unlock(x)) === ageOf(rules, u), `${id}: ${x}`);
    // neither before it, nor in its parents (one workshop of the manufacture is still asked)
    if (id !== "manufacture") for (const x of framed(id)) assert(!ancestorsOf(rules, u).has(x) && !parentsOf(rules, u).includes(x), `${id}: ${x}`);
  }
  assertEquals(rules.unlocks.filter(isGroup).map((u) => u.id).sort(), ALL.map(([id]) => id).filter((id) => !EMPTY.includes(id)).sort());
});

/** What may come, judged as in a game of the age of `id`: courts, branches, `asks`. No monument asked of anybody. */
const roomIn = (s: GameState, g: GrowsDef, done: ReadonlyMap<string, number>, units: { kind: string; n: number }[] = [], unlocks = s.unlocks) =>
  growRoom(g, [...done].map(([kind, n]) => ({ kind, n })), units, unlocks, g.max, { ...roomContext(s, rules)!, short: undefined });

/** A game where only what a group must have is known; the manufacture has one workshop. */
function bare(id: string): GameState {
  const s = newGame(rules), u = unlock(id);
  return Object.assign(s, { age: ageOf(rules, u), unlocks: [...before(id), ...(id === "manufacture" ? ["four_cuivre"] : [])] });
}

Deno.test("every group is researched, offered and grown to its full size with none of its optional researches", () => {
  for (const [id, b] of ALL) {
    const s = bare(id), g = build(b).grows!;
    assertEquals(framed(id).filter((x) => s.unlocks.includes(x)), id === "manufacture" ? ["four_cuivre"] : [], id);
    assertEquals(reduce(s, { type: "research", unlock: id }, rules).state.research?.unlock, id);
    // the researches of single big pieces can always be had: they stand behind their quarter alone
    s.unlocks.push(id, ...rules.unlocks.filter((u) => u.id.startsWith("piece_")).map((u) => u.id));
    assert(availableBuilds(s, rules).some((x) => x.id === b), b);
    // any order fills it: always the first kind that may come, then always the last one
    for (const pick of [0, -1]) {
      const done = new Map<string, number>();
      for (;;) {
        const room = roomIn(s, g, done), pieces = room.next.filter((k) => !g.kinds.find((x) => x.id === k)!.way);
        const court = pieces.find((k) => g.kinds.find((x) => x.id === k)!.role === "court"), next = court ?? pieces.at(pick);
        if (!next) {
          assertEquals(room.total, g.max, `${b} (${pick})`);
          break;
        }
        done.set(next, (done.get(next) ?? 0) + 1);
      }
    }
  }
});

Deno.test("what a group's building and its free pieces cost can be made without its optional researches", () => {
  for (const [id, b] of ALL) {
    const s = bare(id), age = s.age;
    // the hall and the belfry are behind: what they needed is known, and what their stages asked for was made (the bricks of the hall)
    const past = rules.builds.filter((x) => x.ageUp && x.ageUp <= age), paid = new Set(past.flatMap((x) => (x.stages ?? []).flatMap((g) => g.cost.map((c) => c.id))));
    // and what those are made of: the beams of the belfry ask for nails (the first workshop that makes a thing tells it)
    for (const item of paid) rules.builds.filter((x) => x.workshop?.out.some((o) => o.id === item)).sort((a, b) => a.age - b.age)[0]?.workshop!.in.forEach((x) => paid.add(x.id));
    for (const m of past) {
      const by = rules.unlocks.find((u) => u.effects.builds?.includes(m.id));
      if (by) s.unlocks.push(by.id, ...ancestorsOf(rules, by));
    }
    // a hidden single is had as a piece of a composed building
    const open = new Set(openBuilds(s, rules).map((x) => x.id)), made = (item: string) => {
      const shops = rules.builds.filter((x) => x.workshop?.out.some((o) => o.id === item) && !x.tableOf);
      return paid.has(item) || !shops.length || rules.recipes.some((r) => r.out.id === item && !r.needs) || shops.some((x) => open.has(x.id));
    };
    for (const c of build(b).cost) assert(made(c.id), `${b}: ${c.id}`);
  }
});

Deno.test("in the real game each family is placed and grown with a free piece, a closed one waits for its research", () => {
  for (const [id, b, free, shut, by] of [["greniers", "grow_store2", "reserve", "granary", "grenier"], ["charpente", "grow_home2", "cabin2", "lodge2", "grande_cabane"], ["ferme", "grow_farm2", "garden", "kitchen", "cuisson"], ["academie", "grow_research4", "wing", "scope", "piece_scope"], ["ateliers_cite", "grow_craft4", "paper4", "steel4", "acier"]]) {
    const t = game(ageOf(rules, unlock(id)));
    t.s.unlocks = [...before(id), id, ...rules.unlocks.filter((u) => u.id.startsWith("piece_") && u.id !== by).map((u) => u.id)];
    const at = t.put(b, 0, 0);
    t.finish(at);
    t.at(at).level = 3;
    const n = () => t.at(at).grow!.done.find((d) => d.kind === free)?.n ?? 0;
    // the free piece first, then whatever may come, until the closed one has its place
    for (let i = 0; i < 6; i++) {
      const next = t.room(at).next;
      if (!next.length) break;
      t.bring(at, n() < 1 && next.includes(free) ? free : next[i % next.length]);
    }
    assert(n() >= 1, b);
    const ask = () => reduce(t.s, { type: "growOrder", id: at, units: [{ kind: shut, n: 1 }] }, rules).events.find((e) => e.type === "refused");
    const no = ask();
    assert(no?.type === "refused" && no.reason === "grow_locked" && no.text.includes(unlock(by).name), `${b}: ${JSON.stringify(no)}`);
    t.s.unlocks.push(by);
    assert(t.room(at).kinds.find((k) => k.id === shut)!.why !== "locked", `${b} ${shut}`);
  }
});

Deno.test("a piece is closed by the research of its single building, in every building that grows it", () => {
  const PIECES: Record<string, string> = {
    lodge2: "grande_cabane", hall2: "piece_hall2", house3: "colombages", granary: "grenier", lamp: "lampes",
    timber: "entrepot", strong: "piece_strong", barn: "piece_barn", market: "piece_market", salt: "piece_salt", ware: "piece_ware", scope: "piece_scope",
  };
  const gated = new Map(rules.unlocks.filter((u) => !u.start).flatMap((u) => (u.effects.builds ?? []).map((b) => [b, u.id] as const)));
  for (const b of rules.builds.filter((x) => x.grows && !x.hidden)) {
    for (const k of b.grows!.kinds) {
      const work = k.gives?.work?.build;
      if (k.id in PIECES) assertEquals(k.unlock, PIECES[k.id], `${b.id} ${k.id}`);
      if (work && gated.has(work)) assertEquals(k.unlock, gated.get(work), `${b.id} ${k.id}`);
      // courts and the first piece are never closed
      if (k.target === "FP" || b.grows!.first === k.id) assertEquals(k.unlock, undefined, `${b.id} ${k.id}`);
    }
  }
  assertEquals(build("grow_research3").grows!.kinds.find((k) => k.id === "loft")!.unlock, "piece_scrolls");
});

/** A building with closed pieces, from a save where nothing closed them. */
function old(b: string, done: { kind: string; n: number }[], more: Partial<NonNullable<Placed["grow"]>> = {}): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const n = done.reduce((a, d) => a + d.n, 0), cells = Array.from({ length: n + 1 }, (_, i) => ({ x: i, y: 0 }));
  Object.assign(s, { age: build(b).age, citizens: [] });
  s.placed.push({ id: 700, build: b, x: 0, y: 0, r: 0, cells, level: 3, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { seed: 1, level: 0, base: 1, names: b === "grow_stone" ? ["HouseStart", "PathIn", "Entry"] : ["HouseStart"], grown: cells.map((c) => [c.x, 0, 0, 0, 0]), closed: [], tiles: Array(n).fill(1), done, ...more } } as unknown as Placed);
  return s;
}

Deno.test("a save with closed pieces loads as it was, and they can be taken down", () => {
  for (const [b, court, kind] of [["grow_store2", "yard", "granary"], ["grow_home2", "cabin2", "lodge2"], ["grow_stone", "yard", "strong"]] as const) {
    const s = old(b, [{ kind: court, n: 2 }, { kind: "bench", n: 1 }, { kind: "garden2", n: 1 }, { kind, n: 1 }].filter((d) => build(b).grows!.kinds.some((k) => k.id === d.kind)));
    assert(!s.unlocks.includes(build(b).grows!.kinds.find((k) => k.id === kind)!.unlock!));
    const back = parse(serialize(s)).state!, p = back.placed.find((q) => q.id === 700)!;
    assertEquals(p.grow, s.placed.find((q) => q.id === 700)!.grow, b);
    const units = p.grow!.done.flatMap((d) => Array(d.n).fill(d.kind)), gone = reduce(back, { type: "growRemove", id: 700, units: [units.lastIndexOf(kind)] }, rules);
    assertEquals(gone.events.filter((e) => e.type === "refused"), [], b);
    assertEquals(gone.state.placed.find((q) => q.id === 700)!.grow!.cut!.units, [units.lastIndexOf(kind)]);
  }
});

Deno.test("an order that already holds a closed piece goes on: it is not dropped, and no other one is added", () => {
  const order = { units: [{ kind: "granary", n: 2 }], got: [], paid: [build("grow_store2").grows!.kinds.find((k) => k.id === "granary")!.cost.map((c) => ({ ...c }))], since: 1 };
  const s = parse(serialize(old("grow_store2", [{ kind: "yard", n: 2 }], { order }))).state!;
  const p = () => s.placed.find((q) => q.id === 700)!, c = { s, rules, events: [] as never[] };
  stepGrow(c as never, 0.5);
  assertEquals([p().grow!.order!.units, heldOf(p().grow!.order)], [[{ kind: "granary", n: 2 }], "granary"]);
  const run = (units: { kind: string; n: number }[]) => reduce(s, { type: "growOrder", id: 700, units }, rules);
  const refused = (r: ReturnType<typeof run>) => r.events.flatMap((e) => e.type === "refused" ? [e.reason] : []);
  assertEquals(refused(run([{ kind: "granary", n: 2 }, { kind: "reserve", n: 1 }])), []);
  assertEquals(refused(run([{ kind: "granary", n: 3 }])), ["grow_locked"]);
  assertEquals(refused(run([{ kind: "granary", n: 2 }, { kind: "lamp", n: 1 }])), ["grow_locked"]);
  assertEquals(refused(run([{ kind: "granary", n: 1 }])), []);
});

Deno.test("no single workshop is asked any more: the researches of a group are a choice, a need outside still stops it", () => {
  const s = newGame(rules);
  s.age = 3;
  s.unlocks = [];
  assertEquals(rules.unlocks.filter((u) => u.needsAny).map((u) => u.id), []);
  const u = unlock("manufacture"), box = boxOf(rules, u)!;
  assertEquals(missingBuilds(s, rules, u), []);
  s.unlocks = [...u.needs!]; // what comes from outside its frame
  assertEquals(reduce(s, { type: "research", unlock: "manufacture" }, rules).state.research?.unlock, "manufacture");
  assertEquals(groupText(s, rules, u, box), "Tu peux l’ouvrir tout de suite. Chaque recherche du groupe ajoute ses morceaux.");
  assertEquals(choiceCount(s, box), { done: 0, total: 4 });
  // what is optional counts as a choice, never as a condition
  const store = unlock("greniers"), in_ = boxOf(rules, store)!;
  assertEquals([boxCount({ ...s, unlocks: [...store.needs!] }, store, in_), choiceCount({ ...s, unlocks: ["lampes"] }, in_)], [{ done: 1, total: 1 }, { done: 1, total: 2 }]);
  // a real need outside the frame still stops it
  const wall = reduce({ ...s, unlocks: [] }, { type: "research", unlock: "maconnerie" }, rules);
  assert(wall.events.some((e) => e.type === "refused" && e.reason === "needs_first"));
  assert(groupText({ ...s, unlocks: [] }, rules, unlock("maconnerie"), boxOf(rules, unlock("maconnerie"))!).startsWith("Pas besoin de tout chercher"));
});

Deno.test("a group list is checked: it must exist, and nothing is both optional and needed", () => {
  const raw = async (group: string[]) => {
    const file = JSON.parse(await readGameText());
    file.unlocks.find((u: { id: string }) => u.id === "maconnerie").group = group;
    return checkRules(file).problems;
  };
  return Promise.all([raw(["nulle_part"]), raw(["charpente"]), raw(["maconnerie"])]).then((all) => all.forEach((list) => assert(list.some((p) => p.includes("maconnerie") && p.includes("group")), JSON.stringify(list))));
});

Deno.test("the tree says each tile's part in a group", () => {
  const roles = new Map(layoutTree(rules).nodes.map((n) => [n.id, frameRole(rules, n)]));
  for (const [id] of ALL) {
    assertEquals(roles.get(id), EMPTY.includes(id) ? undefined : "free", id);
    for (const x of framed(id)) assertEquals(roles.get(x), "any", x);
  }
  // the upgrades and the lone researches are in no frame
  for (const x of ["grands_gestes", "jardins", "paysagistes", "observatoire", "beffroi"]) assertEquals(roles.get(x), undefined, x);
  assertEquals([framed("cite_pierre"), framed("magasins_cite"), framed("ateliers_cite").sort()], [[], [], ["acier", "lavoir_sable", "moulin_vent", "saunerie", "verrerie"]]);
});

/** The most units: the parts with no work and the working kinds among `trades`, one unit at a time. */
function reach(s: GameState, id: string, trades: string[], unlocks: string[]) {
  const g = build(id).grows!, done = new Map<string, number>(), kind = (k: string) => g.kinds.find((x) => x.id === k)!;
  for (;;) {
    const can = roomIn(s, g, done, [], unlocks).next.filter((k) => !kind(k).way && (trades.includes(k) || !kind(k).gives?.work));
    // a court first for its places, then the trades, so that the free parts never fill the building
    const next = can.find((k) => kind(k).role === "court") ?? can.find((k) => trades.includes(k)) ?? can[0];
    if (!next) return roomIn(s, g, done, [], unlocks).total;
    done.set(next, (done.get(next) ?? 0) + 1);
  }
}

/** Every research surely done with the group's: what it needs and what comes before that. */
const surely = (u: UnlockDef) => [...new Set((u.needs ?? []).flatMap((id) => [id, ...ancestorsOf(rules, unlock(id))]))];

Deno.test("with one trade researched a building grows to its full size; the others are refused", () => {
  const table: string[] = [];
  for (const [group, id] of GROUPS) {
    const g = build(id).grows!, base = surely(unlock(group));
    const works = g.kinds.filter((k) => k.gives?.work);
    for (const k of works) {
      const unlocks = [...base, ...(k.unlock ? [k.unlock] : [])];
      // what no research closes is there whatever the choice
      const free = works.filter((o) => !o.unlock || unlocks.includes(o.unlock) && o.unlock !== k.unlock).map((o) => o.id);
      const s = bare(group), alone = reach(s, id, [k.id], unlocks), real = reach(s, id, [k.id, ...free], unlocks);
      table.push(`${id} ${k.id}: ${alone}/${g.max} alone, ${real} with what is free`);
      assertEquals(real, g.max, `${id} ${k.id}`);
      if (id === "grow_craft3") assertEquals(alone, g.max, `${id} ${k.id} alone`);
      for (const other of works.filter((o) => o.unlock && !unlocks.includes(o.unlock))) {
        assertEquals(roomIn(s, g, new Map(), [{ kind: other.id, n: 1 }], unlocks).refused?.why, "locked", `${id} ${other.id}`);
      }
    }
  }
  console.log(table.join("\n"));
});
