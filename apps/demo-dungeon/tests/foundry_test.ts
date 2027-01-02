/** « La Fonderie »: parcels on roller-coaster tracks, the orders of an arena. A small ground made by hand. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import type { ArenaHouse } from "../web/js/decks/types.ts";
import type { Book } from "../web/js/haul/book.ts";
import { cutsOf, type Link, linksOf } from "../web/js/foundry/chain.ts";
import { needsOf } from "../web/js/foundry/deal.ts";
import { unmet } from "../web/js/foundry/needs.ts";
import { rideOf } from "../web/js/foundry/ride.ts";
import { sample, STRIDE } from "../web/js/foundry/shape.ts";
import { copyFrom, paste } from "../web/js/foundry/copy.ts";
import { plantOf } from "../web/js/foundry/plant.ts";
import { AGES, cardsOf } from "../web/js/linked/core.ts";
import { sectorAsked, sectorItems, sectorStars } from "../web/js/foundry/sector.ts";
import { step, wrong } from "../web/js/foundry/run.ts";
import { add, begin, canMake, cut, lay, load, remove, route, save, swap, undo } from "../web/js/foundry/track.ts";
import { THRILL, type Trick } from "../web/js/foundry/types.ts";
import type { Make, Order, Plant, Track, Want } from "../web/js/foundry/types.ts";

const W = 32, at = (x: number, y: number) => y * W + x;
const house = (x: number, y: number, roles: ArenaHouse["roles"], does: ArenaHouse["does"] = []): ArenaHouse => ({ target: "x", deck: null, roles, does, cells: [at(x, y), at(x + 1, y)], top: 1 });
const recipe = (id: string, out: string, ...ins: string[]) => ({ id, name: id, in: ins.map((i) => ({ id: i, n: 1 })), out: [{ id: out, n: 1 }], seconds: 2 });
const book: Pick<Book, "recipes" | "items"> = {
  items: {},
  recipes: { saw: recipe("saw", "plank", "wood"), kiln: recipe("kiln", "brick", "clay", "coal"), loom: recipe("loom", "cloth", "fiber"), chair: recipe("chair", "chair", "plank", "cloth") },
};
function arena(seed = 0, many = 12) {
  const level = new Int16Array(W * W), solid = new Uint8Array(W * W);
  // (some trees, and a terrace)
  for (let i = 0; i < W * W; i += 37 + seed % 5) solid[i] = 1;
  for (let y = 0; y < 8; y++) for (let x = 24; x < W; x++) level[at(x, y)] = 1;
  const roles: ArenaHouse["roles"][] = [["work"], ["store"], ["decor"], ["landmark"], ["work"], ["store"]];
  const houses = Array.from({ length: many }, (_, i) =>
    house(4 + (i % 4) * 7, 4 + Math.floor(i / 4) * 7 + seed % 3, roles[i % 6], i % 6 === 0 ? [{ id: "makes", n: 1, what: "saw" }] : i % 6 === 1 ? [{ id: "keeps", n: 1 }] : []));
  return { grid: { x: 0, y: 0, w: W, h: W, level, solid }, houses, out: { x: 16, y: -1 } };
}
const plant = (seed: number, rank: number, many = 12): Plant => {
  const a = arena(seed, many);
  return plantOf(a.grid, a, book, seed, rank);
};
const outOf = (p: Plant, o: Order, item: string) => o.ports.find((i) => p.ports[i].out && p.ports[i].gives!.item === item && !p.tracks.some((t) => "port" in t.from && t.from.port === i))!;
const begun = (got: Track | string): Track => {
  assert(typeof got !== "string", String(got));
  return got;
};
/** Led to a tile by the shortest way; false: none. */
function lead(p: Plant, t: Track, cell: number): boolean {
  const way = route(p, t, cell);
  return typeof way !== "string" && lay(p, t, way) === "";
}
/** A track from `port` with these pieces on a straight run, then on to the door. */
function through(p: Plant, port: number, door: number, makes: Make[]): Track {
  for (let cell = 0; cell < W * W; cell += 3) {
    const t = begun(begin(p, { port }));
    if (lead(p, t, cell) && makes.every((make) => !add(p, t, 0, 0, make)) && lead(p, t, p.ports[door].cell) && t.to) return t;
    remove(p, t);
  }
  throw new Error("no straight run");
}

Deno.test("the third order: unwrap, the empty wraps away, the new wrap brought, deliveries", () => {
  const p = plant(2, 0), o = p.orders[2];
  o.state = "open";
  const doors = o.ports.filter((i) => p.ports[i].m === o.shop && !p.ports[i].out);
  const redo = doors.find((i) => { const w = p.ports[i].wants; return w !== "any" && needsOf(w!).unwrap; })!;
  const want = p.ports[redo].wants as Exclude<Plant["ports"][number]["wants"], "any" | undefined>;
  // (the lines to lay, before anything stands: what plugs into a machine waits for it)
  const asked = linksOf(p, o), plugs = asked.filter((l) => l.from.kind === "machine" || l.to.kind === "machine");
  assert(asked.every((l, i) => l.n === i + 1) && plugs.length >= 2 && plugs.every((l) => l.state === "locked"));
  assert(asked.filter((l) => !plugs.includes(l)).every((l) => l.state === "todo"));
  assert(asked.some((l) => l.maker === 1), "the product of order 1 comes in again");
});

Deno.test("a dirty thing goes in through a wash, and a join ties the thing brought from the side", () => {
  const p = plant(1, 0), [first, second] = p.orders;
  const doorOf = (o: Order) => o.ports.find((i) => p.ports[i].m === o.shop && !p.ports[i].out)!;
  const run = () => {
    for (let i = 0; i < 400; i++) step(p, 0.1);
  };
  const door = doorOf(first), want = p.ports[door].wants as Want;
  assert(want.clean);
  const plain = begun(begin(p, { port: outOf(p, first, want.item) }));
  assert(lead(p, plain, p.ports[door].cell) && plain.to);
  run();
  assertEquals(plain.stuck, "Trop sale : il faut une Laveuse");
  remove(p, plain);
  const washed = through(p, outOf(p, first, want.item), door, ["wash", "belt"]);
  run();
  assertEquals(washed.stuck, "Rien ne part : Laveuse est à sec");
  const water = begun(begin(p, { port: outOf(p, first, "@water") }));
  assert(lead(p, water, washed.path[washed.path.findIndex((q) => q.make === "wash")].cell) && water.to);
  run();
  assert(p.machines[first.shop].made > 0);

  second.state = "open";
  const tied = doorOf(second), both = p.ports[tied].wants as Want;
  assert(both.with);
  const main = through(p, outOf(p, second, both.item), tied, ["join", "belt"]);
  run();
  // (nothing leaves for a machine that could not take it)
  assertEquals([main.stuck, main.riders.length], ["Rien ne part : il manque la chose à assembler", 0]);
  const side = begun(begin(p, { port: outOf(p, second, both.with) }));
  side.to = { track: main.id, piece: main.path.findIndex((q) => q.make === "join") };
  run();
  assert(p.machines[second.shop].made > 0, `${main.stuck}|${side.stuck}`);
  assertEquals(load(p, save(p)), undefined);
  assert(p.tracks.length);
});

Deno.test("every order of any arena has the ways, the supplies and the sources it needs", () => {
  for (let seed = 1; seed <= 20; seed++) {
    for (let rank = 0; rank <= 8; rank++) {
      const p = plant(seed, rank), where = `seed ${seed} rank ${rank}`;
      assert(p.orders.length >= 6, `${where}: ${p.orders.length} orders`);
      assertEquals(new Set(p.ports.map((q) => q.cell)).size, p.ports.length);
      for (const o of p.orders) o.state = "open";
      for (const o of p.orders) {
        const mine = o.ports.map((i) => ({ i, ...p.ports[i] }));
        for (const door of mine.filter((q) => !q.out && q.wants !== "any")) {
          const want = door.wants as Exclude<typeof door.wants, "any" | undefined>;
          // (its store first: a second shop may make the same thing)
          const handing = mine.filter((q) => q.out && q.gives!.item === want!.item);
          const from = handing.find((q) => p.machines[q.m].kind !== "shop") ?? handing[0];
          assert(from, `${where}: nothing hands out ${want!.item}`);
          if (door.m === o.shop) assertEquals(!!from.gives!.dirty, !!want!.clean, `${where}: dirt of ${want!.item}`);
          if (want!.with) {
            assert(mine.some((q) => q.out && q.gives!.item === want!.with && !q.gives!.dirty), `${where}: nothing hands out ${want!.with}`);
            assert(!mine.some((q) => q.m === o.shop && !q.out && q.wants !== "any" && q.wants!.item === want!.with), `${where}: a way in for ${want!.with}`);
          }
          const { supplies, unwrap } = needsOf(want!);
          for (const s of supplies) assert(mine.some((q) => q.out && q.gives!.item === `@${s}`), `${where}: no depot of ${s}`);
          if (unwrap) assert(mine.some((q) => q.wants === "any"), `${where}: no burner`);
          const t = begun(begin(p, { port: from.i }));
          const way = route(p, t, door.cell);
          assert(typeof way !== "string", `${where} order ${o.n}: ${way}`);
          remove(p, t);
        }
      }
    }
  }
  for (const many of [0, 1, 3]) assert(plant(2, 5, many).orders.length > 0);
});

Deno.test("pieces go up, over, are swapped, cut, undone and kept; refusals are said", () => {
  const p = plant(1, 2), o = p.orders[0], port = o.ports.find((i) => p.ports[i].out)!;
  const goal = o.ports.find((i) => !p.ports[i].out && p.ports[i].wants !== "any")!;
  const t = begun(begin(p, { port }));
  assert(typeof begin(p, { port }) === "string");
  assert(lead(p, t, at(16, 16)) || lead(p, t, at(16, 26)));
  assertEquals([add(p, t, 0, 1, "belt"), add(p, t, 0, 1, "belt"), add(p, t, 0, 0, "slide"), add(p, t, 0, 0, "belt"), add(p, t, 0, 0, "brake")].filter(Boolean), []);
  const k = t.path.length - 1, had = JSON.stringify(save(p));
  assert(add(p, t, 1, 0, "belt").startsWith("Tout droit"));
  const flat = t.path.findIndex((_, i) => canMake(p, t, i, "launch") === "");
  assert(flat > 0);
  assertEquals(swap(p, t, flat, "launch"), "");
  assertEquals(t.path[flat].make, "launch");
  assert(swap(p, t, 0, "launch").length > 0);
  undo(p, t);
  assertEquals(t.path.length, k);
  load(p, JSON.parse(had));
  assertEquals(p.tracks[0].path.length, k + 1);
  load(p, { v: 1, tracks: [{ id: "x" }, null, 3], orders: "no" });
  assertEquals(p.tracks, []);
  load(p, "junk");
  const u = begun(begin(p, { port }));
  cut(p, u, 0);
  undo(p, u);
  assertEquals(p.tracks, []);
  assert(wrong({ item: "?", paint: 0, stamp: false, ribbon: false, pep: 0 }, p.ports[goal].wants as never).length > 0);
});

/** A town large enough for the whole chain: 25 buildings, well apart. */
function town(seed: number): Plant {
  const S = 56, level = new Int16Array(S * S), solid = new Uint8Array(S * S), roles: ArenaHouse["roles"][] = [["work"], ["store"], ["decor"], ["landmark"], ["work"], ["store"]];
  const houses: ArenaHouse[] = Array.from({ length: 25 }, (_, i) => {
    const x = 8 + (i % 5) * 9, y = 8 + Math.floor(i / 5) * 9;
    return { target: "x", deck: null, roles: roles[i % 6], does: [], cells: [y * S + x, y * S + x + 1], top: 1 };
  });
  return plantOf({ x: 0, y: 0, w: S, h: S, level, solid }, { houses, out: { x: 16, y: -1 } }, book, seed, 0);
}
/**
 * A line laid as a player would lay it, piece by piece, but on bare ground of its own: what counts here is what rides it,
 * not the way round the town (that every door can be reached is tried above). Then plugged into the plant.
 */
function draw(p: Plant, l: Link): string {
  const S = p.grid.w, bare: Plant = { ...p, grid: { x: 0, y: 0, w: S, h: S, level: new Int16Array(S * S), solid: new Uint8Array(S * S) }, house: new Map(), portAt: new Map(), tracks: [], earned: 1e6 };
  const port = l.from.kind === "building" ? l.from.port : p.ports.findIndex((q) => q.out);
  // (same width, so that the ride is the same in the plant; the way out looks the way the run goes)
  p.ports[port].toward = 2;
  bare.ports = p.ports.map((q, k) => k === port ? { ...q, cell: 8 * S + 1 } : q);
  // (the first of these shapes that gives what the door asks: no trick, one fall, a push then a fall, two falls)
  const shapes: Make[][] = [[], ["lift", "drop"], ["launch", "lift", "drop"], ["jump"], ["launch", "jump"], ["jump", "belt", "launch"], ["lift", "drop", "belt", "jump"], ["jump", "belt", "lift", "drop"], ["lift", "drop", "belt", "hill"]];
  const pep = l.wants?.pep ?? 0;
  const end = (e: Link["to"]) => e.kind === "building" ? { port: e.port } : { track: e.track!, piece: e.piece! };
  let t: Track | undefined, why = "";
  for (const shape of shapes) {
    bare.tracks = [];
    t = begun(begin(bare, { port }));
    why = "";
    for (const m of [...l.steps.flatMap((s) => [s.make, "belt"] as Make[]), ...shape, "belt", "belt", "belt", "belt"] as Make[]) why ||= add(bare, t, 0, 0, m);
    t.to = end(l.to);
    why ||= l.wants ? unmet(l.wants, rideOf(bare, t)) : "";
    // (the pep the tricks give, less what the flat takes back)
    why ||= shape.reduce((n, m) => n + (THRILL[m as Trick] ?? 0), 0) < pep + 3 * +!!pep ? "not enough pep" : "";
    if (!why) break;
  }
  if (why || !t) return why;
  p.tracks.push({ ...t, id: p.nextId++, from: end(l.from), to: end(l.to), riders: [] });
  return "";
}

Deno.test("the whole chain: eight orders, from the entry gate to the exit gate, each served one after the other", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const p = town(seed);
    p.earned = 1e6;
    assertEquals(p.orders.length, 8, `seed ${seed}`);
    const last = p.orders[7];
    assertEquals([p.machines[p.ports[last.goal].m].name, p.machines[p.ports[last.goal].m].target], ["Sortie", "gate"]);
    assert(p.ports.some((q) => p.machines[q.m].name === "Porte d’entrée" && q.out));
    assert(p.orders.filter((o) => linksOf(p, o).some((l) => l.maker)).length >= 4, "later orders take the products of earlier ones");
    for (const o of p.orders) {
      assertEquals(o.state, "open", `seed ${seed} order ${o.n}`);
      // (what plugs into a machine comes once its line stands: look again after each)
      for (let i = 0; i < 20; i++) {
        const l = linksOf(p, o).find((l) => l.state !== "locked" && !l.track?.to);
        if (!l) break;
        assertEquals(draw(p, l), "", `seed ${seed} order ${o.n} line ${l.n}`);
      }
      for (let i = 0; i < 6000 && o.state === "open"; i++) step(p, 0.1);
      assertEquals(o.state, "done", `seed ${seed} order ${o.n}: ${linksOf(p, o).map((l) => `${l.n} ${l.why}`).join(" | ")}`);
    }
    // (a line taken down in the first order: it is told, and the order that takes its product says which)
    assertEquals(cutsOf(p), [], `seed ${seed}`);
    remove(p, linksOf(p, p.orders[0]).find((l) => l.door >= 0 && l.to.kind === "building")!.track!);
    assertEquals(cutsOf(p)[0].order, 1);
    assertEquals(linksOf(p, p.orders[2]).find((l) => l.maker === 1)!.after, 1);
  }
});

Deno.test("a sector of the map: one order a card, from the entry gate to the exit gate, and its stars", () => {
  const pairs = Array.from({ length: AGES }, (_, i) => cardsOf(i + 1)).flatMap((cards) => cards.flatMap((c, i) => [[c], ...cards.slice(i + 1).map((d) => [c, d])]));
  for (const two of pairs) {
    for (let seed = 1; seed <= 2; seed++) {
      const a = arena(seed), p = plantOf(a.grid, a, book, seed, 0, sectorAsked(two));
      assertEquals(p.orders.length, two.length, `${two} ${seed}`);
      assertEquals(p.orders.map((o) => o.state)[0], "open");
      for (const o of p.orders) {
        assertEquals(p.machines[p.ports[o.goal].m].name, "Sortie");
        for (const k of o.ports) {
          const port = p.ports[k];
          if (port.out && port.m !== o.shop && !port.gives!.item.startsWith("@")) assertEquals(p.machines[port.m].name, "Porte d’entrée");
        }
      }
    }
  }
  // (the carriers feed the feast: beside the deliveries, the meals take no meat)
  assertEquals(sectorAsked(["feast1"])[0].inputs.map((w) => w.item).sort(), ["meat", "root", "wood"]);
  assertEquals(sectorAsked(["haul1", "feast1"])[1].inputs.map((w) => w.item).sort(), ["root", "wood"]);
  const items: Book["items"] = {};
  sectorItems(items);
  assertEquals([items.root.name, items.cooked_meat.name, items.clay.name], ["Racines", "Repas", "Argile"]);
  const a = arena(1), p = plantOf(a.grid, a, book, 1, 0, sectorAsked(["barrows", "fire1"]));
  assertEquals(sectorStars(p, 2), 0);
  for (const o of p.orders) o.state = "done";
  assertEquals(sectorStars(p, 2), 1);
  for (const o of p.orders) o.wild = true, o.pep = o.star;
  assertEquals(sectorStars(p, 2), 2);
  for (const o of p.orders) o.pep = o.top!;
  assertEquals(sectorStars(p, 2), 3);
});

Deno.test("a bit of line copied is laid again at the end of another track", () => {
  const p = plant(2, 0), o = p.orders[0];
  const doors = o.ports.filter((i) => p.ports[i].out);
  let done = false;
  for (let cell = 0; cell < W * W && !done; cell += 5) {
    const t = begun(begin(p, { port: doors[0] }));
    if (lead(p, t, cell) && !add(p, t, 0, 0, "hill") && !add(p, t, 0, 0, "belt") && !add(p, t, 1, 0, "belt")) {
      const from = t.path.findIndex((q) => q.make === "hill"), bit = copyFrom(p, t, from);
      assertEquals(bit.map((g) => g.make), ["hill", "belt", "belt"]);
      remove(p, t);
      for (let other = 0; other < W * W && !done; other += 7) {
        const u = begun(begin(p, { port: doors[0] }));
        if (lead(p, u, other)) {
          const n = u.path.length, got = paste(p, u, bit);
          if (got.laid === bit.length) assertEquals(u.path.slice(n).map((q) => q.make), ["hill", "belt", "belt"]), done = true;
        }
        remove(p, u);
      }
    } else remove(p, t);
  }
  assert(done);
});

Deno.test("a sector takes any card and good of the core: more than three goods come tied", () => {
  const faces = { later: { flux: { bois: -1, pierre: -1, fibres: -1, viande: -1, racines: -1, repas: 2 }, science: 0 } };
  const card = "later" as Parameters<typeof sectorAsked>[0][number];
  const [asked] = sectorAsked([card], faces);
  assertEquals(asked.inputs.map((w) => [w.item, w.with]), [["wood", "meat"], ["stone", "root"], ["fiber", undefined]]);
  assertEquals(asked.out, "cooked_meat");
  const a = arena(3), p = plantOf(a.grid, a, book, 3, 0, [asked]);
  assertEquals(p.orders.length, 1);
});

Deno.test("a hollow of one tile is passed over level, also in a bend; a wider one is followed", () => {
  const level = new Int16Array(W * W).fill(1), cells = [at(5, 5), at(6, 5), at(7, 5), at(8, 5), at(8, 6), at(8, 7)];
  const run = (holes: number[]) => {
    for (const c of cells) level[c] = holes.includes(c) ? 0 : 1;
    const p = { grid: { x: 0, y: 0, w: W, h: W, level, solid: new Uint8Array(W * W) }, house: new Map(), ports: [{ m: 0, cell: cells[0], toward: 2, out: true }], portAt: new Map(), machines: [], orders: [], tracks: [] } as unknown as Plant;
    const t: Track = { id: 1, from: { port: 0 }, path: cells.map((cell) => ({ cell, h: level[cell], make: "belt" })), riders: [], stuck: "", stuckAt: 0 };
    p.tracks.push(t);
    const low = () => Math.min(...cells.flatMap((_, k) => { const s = sample(p, t, k); return Array.from({ length: s.length / STRIDE }, (_, i) => s[i * STRIDE + 2]); }));
    return { p, t, low };
  };
  const flat = run([]).low();
  assertEquals(run([cells[2]]).low(), flat), assertEquals(run([cells[3]]).low(), flat);
  assert(run([cells[1], cells[2]]).low() < flat - 0.2);
  // (another track just over the hollow: it goes under, as the ground does)
  const { p, t, low } = run([cells[2]]);
  p.tracks.push({ ...t, id: 2, path: [{ cell: cells[2], h: 2, make: "belt" }] });
  assert(low() < flat - 0.2);
  p.tracks[1].path[0].h = 3;
  assertEquals(low(), flat);
});
