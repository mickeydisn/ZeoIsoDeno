/** « Le Rempart »: its ground and its rules, on a bare ground and on real arenas of sectors, played without a picture. */
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { deckPack } from "../kits.ts";
import { fill, goalOf } from "../web/js/decks/fill.ts";
import { kitDecksOf } from "../web/js/decks/ground.ts";
import { growingFor, walled } from "../web/js/decks/walled.ts";
import type { Kits } from "../web/js/fire/stage.ts";
import { unlockedBy } from "../web/js/foundry/picks.ts";
import { add, begin, beginAt, dirAt, lay, remove, route } from "../web/js/foundry/track.ts";
import { isLoose, type Track } from "../web/js/foundry/types.ts";
import { arenaOf, cardsOf, trySector } from "../web/js/linked/core.ts";
import { packArena } from "../web/js/pack.ts";
import { fieldOf, type Ground, ORE } from "../web/js/rempart/field.ts";
import { AXES, LONG, MID, needOf, WALL } from "../web/js/rempart/walls.ts";
import { type Box, BOX_IDS, type BoxId, COSTS, eatsOf, isBox, MINE, SHAPES, Siege, thing, type WeaponId, WEAPONS } from "../web/js/rempart/rules.ts";

const DT = 1 / 20;
const DIR = new URL("../../../iso-config/asset-voxel-building-kit", import.meta.url).pathname;
const flat = (): Ground => ({ grid: { x: -24, y: -24, w: 48, h: 48, level: new Int16Array(2304), solid: new Uint8Array(2304) } });
const siege = (ground: Ground, seed = 7, age = 1) => new Siege(fieldOf(ground, cardsOf(age).slice(0, 2), seed, COSTS.start), seed, 2, age);
const run = (s: Siege, seconds: number, until = () => false) => { for (let t = 0; t < seconds && !s.over && !until(); t += DT) s.step(DT); };
const far = (s: Siege, a: number, b: number) => { const { w } = s.p.grid; return Math.hypot(a % w - b % w, Math.floor(a / w) - Math.floor(b / w)); };

/** A line from a way out to a way in, by the shortest way; "": laid. */
function link(s: Siege, from: number, door: number): string {
  const { p } = s, t = begin(p, { port: from });
  if (typeof t === "string") return t;
  const way = route(p, t, p.ports[door].cell), why = typeof way === "string" ? way : lay(p, t, way) || (t.to ? "" : "not joined");
  if (why) remove(p, t);
  return s.opens(), why;
}
/** What is before a thing, back to its source: the ways out a way in gets from. */
const fedBy = (s: Siege, k: number) => s.p.tracks.find((t) => t.to && "port" in t.to && t.to.port === k);
/** Each thing with no line gets one: from the nearest way out that is free and fits; with none, a machine is set on a line that has room for it. Those that cannot be fed, and why. */
function join(s: Siege): string[] {
  const { p } = s, bad: string[] = [];
  for (const b of [...s.boxes]) {
    if (b.gone || isBox(b.kind) || s.lineOf(b)) continue;
    const mine = b.kind === "mine", [k] = b.ports, eats = eatsOf(b.kind) ?? 0;
    let why = "no way";
    const fits = (o: number) => { const good = s.passes(o); return mine ? good.some((g) => g >= ORE) : good.includes(eats); };
    const tries = () => {
      if (mine && !fedBy(s, s.field.ship)) return why = link(s, k, s.field.ship);
      if (mine) for (const j of s.boxes) if (!j.gone && j.kind === "join") for (const i of s.ins(j)) if (!fedBy(s, i) && !(why = link(s, k, i))) return why;
      if (!mine) for (const o of [...(eats === 2 ? [s.field.stones] : s.held >= 3 ? s.field.doors : [s.field.doors[0]]), ...s.boxes.filter((x) => !x.gone && isBox(x.kind)).flatMap((x) => s.outs(x))]) if (!s.outOf(o) && fits(o) && !(why = link(s, o, k))) return why;
      return why;
    };
    if (tries()) {
      const spots: { cell: number; kind: BoxId }[] = [];
      for (const t of p.tracks) {
        if (!("port" in t.from) || t.from.port < 0 || !fits(t.from.port)) continue;
        const good = s.passes(t.from.port), end = s.turrets.find((x) => t.to && "port" in t.to && x.ports[0] === t.to.port);
        const kind: BoxId = mine ? "join" : good.length > 1 && end && WEAPONS[end.kind].eats !== eats && s.level >= 1 ? "sort" : "split";
        for (const q of t.path) if (s.pieceAt(q.cell)?.t === t) spots.push({ cell: q.cell, kind });
      }
      spots.sort((a, c) => far(s, a.cell, p.ports[k].cell) - far(s, c.cell, p.ports[k].cell));
      for (const { cell, kind } of spots.slice(0, 40)) {
        const kept = s.save();
        if (s.place(kind, cell)) continue;
        if (!tries()) break;
        s.load(kept);
      }
    }
    const now = s.boxAt(b.cell)!;
    if (!s.lineOf(now)) bad.push(why);
  }
  return bad;
}
/** A turret on the best tile: by the ways of the wave, toward the store. */
function put(s: Siege, kind: WeaponId, but: ReadonlySet<number> = new Set()): Box | undefined {
  const { p } = s, gate = p.ports[s.field.doors[0]].cell, door = s.ways[0].at(-1)!;
  // (the way the least covered first, where the turret sees the most of it)
  const sees = (c: number, k: WeaponId, way: number[]) => way.filter((r) => far(s, r, c) < WEAPONS[k].reach - 0.3).length;
  const bare = s.ways.map((way) => ({ way, n: s.turrets.reduce((n, t) => n + sees(t.cell, t.kind, way), 0) })).sort((a, b) => a.n - b.n)[0].way;
  const score = (c: number) => -3 * sees(c, kind, bare) + far(s, c, gate) + 0.5 * far(s, c, door);
  const spots = [...p.grid.level.keys()].filter((c) => Math.min(far(s, c, gate), far(s, c, door)) < 24 && !but.has(c) && !s.free(c) && !s.boxes.some((b) => !b.gone && far(s, b.cell, c) < 3)).map((c) => ({ c, s: score(c) })).sort((a, b) => a.s - b.s);
  const spot = spots.slice(0, 200).find(({ c }) => !s.why(kind, c));
  return spot && !s.place(kind, spot.c) ? s.boxes.at(-1) : undefined;
}
/** Mines enough for the wave to come, each with its line to the way out; why not. */
function dig(s: Siege, many = s.wave!.mines): string {
  for (const o of s.field.patches) {
    if (s.shipping >= many) break;
    if (s.mineOn(o) || s.placeMine(o)) continue;
    if (join(s).length) s.remove(s.mineOn(o)!);
  }
  return s.shipping >= many ? "" : `${s.shipping} of ${many}: ${s.links().map((l) => l.why).join()}`;
}
const box = (s: Siege, kind: BoxId) => s.boxes.find((b) => !b.gone && b.kind === kind)!;

Deno.test("the first level from end to end: a turret, its line, a split set on it, a second turret, a wave, what it brings", () => {
  const s = siege(flat());
  s.p.earned += 200;
  assertEquals(dig(s), "");
  put(s, "arrow");
  assertEquals(s.links().map((l) => [l.state, l.why]), [["ok", "Marche"], ["todo", "Rien n’arrive"], ["todo", "Aucune voie n’en part"], ["todo", "Aucune voie n’en part"]]);
  assertEquals(join(s), []);
  put(s, "hammer");
  // (the gate has one way out: the second turret waits for a machine)
  assertEquals(s.nearest(s.turrets[1].ports[0]), undefined);
  assertEquals(join(s), []);
  const split = box(s, "split"), [arrow, hammer] = s.turrets;
  // (and the quarry, that no wall waits for)
  assertEquals([s.outs(split).length, s.p.tracks.length, s.links().map((l) => l.state).join()], [2, 4, "ok,ok,ok,ok,todo"]);
  run(s, 60, () => arrow.ammo === WEAPONS.arrow.holds && hammer.ammo === WEAPONS.hammer.holds);
  assertEquals([arrow.ammo, hammer.ammo], [WEAPONS.arrow.holds, WEAPONS.hammer.holds]);
  assert(unlockedBy(s.p, "jump") > 0 && thing("sort").wave > s.level);
  assertEquals(s.why("sort", 0), "Gagne d’abord la vague 1");
  const had = s.gold;
  assert(s.ready()), run(s, 200, () => !s.running);
  assertEquals([s.held, s.over, s.life, s.fallen], [1, null, 100, 0]);
  assert(s.gold > had + COSTS.wave && s.mixed && thing("sort").wave <= s.level);
  // (taken away, paid back: its three lines stay, open)
  const gold = s.gold, lines = s.p.tracks.map((t) => t.path.length);
  assertEquals([s.remove(split), s.gold - gold, s.p.tracks.map((t) => t.path.length)], ["", 15, lines]);
  assertEquals(s.p.tracks.filter(isLoose).length, 2);
  assertEquals(s.links().map((l) => l.why).sort(), ["Aucune voie n’en part", "Finit dans le vide", "Marche", "Rien n’arrive", "Rien n’arrive"]);
  // (set there again, it takes them all)
  assertEquals([s.place("split", split.cell), s.p.tracks.filter(isLoose).length, s.links().filter((l) => l.state === "todo").length], ["", 0, 1]);
});

Deno.test("machines stand anywhere, like the turrets: set, turned, fed or not; at the end of a line, it is their way in", () => {
  const s = ready(), { p } = s, { w } = p.grid, free = [...p.grid.level.keys()].filter((c) => !s.why("trio", c) && [1, -1, w, -w].every((d) => !s.free(c + d) && !s.free(c + 2 * d)));
  assert(free.length > 50);
  for (const kind of BOX_IDS) {
    const cell = free.find((c) => !s.why(kind, c))!;
    assertEquals(s.place(kind, cell), "");
    const was = s.boxAt(cell)!.toward;
    assertEquals([s.rotate(s.boxAt(cell)!), s.boxAt(cell)!.toward !== was], ["", true]);
    assertEquals(s.remove(s.boxAt(cell)!), "");
  }
  assertEquals([s.gold, s.links().filter((l) => l.track).length], [3000, 0]);
  // (a line that goes nowhere, and a turret, a sorter, a wall at its end)
  for (const kind of ["arrow", "sort", "wall"] as const) {
    const t = begin(p, { port: s.field.doors[0] }) as Track;
    assertStringIncludes(String(s.atEnd(kind, t, 0, dirAt(p, t, 0))), "Avance");
    for (let n = 0; n < 3; n++) add(p, t, 0, 0, "belt");
    assertEquals(s.links().find((l) => l.track === t)!.why, "Finit dans le vide");
    const got = s.ends(kind, t, t.path.length - 1, dirAt(p, t, t.path.length - 1));
    assert(typeof got !== "string", String(got));
    assertEquals([t.to, s.links().find((l) => l.track === t)!.to], [{ port: got.ports[0] }, { kind: "building", port: got.ports[0] }]);
    // (turned away: the line is open; gone: it is still there)
    if (kind === "arrow") s.rotate(got), assertEquals(t.to, undefined);
    s.remove(s.boxAt(got.cell)!);
    assertEquals([p.tracks.includes(t), t.to, t.path.length], [true, undefined, 4]);
    remove(p, t);
  }
  // (refused on a line: nothing of it changed)
  const long = begin(p, { port: s.field.doors[0] }) as Track, had = s.gold;
  for (let n = 0; n < 4; n++) add(p, long, 0, 0, "belt");
  const [l, , r] = [-1, 0, 1].map((k) => long.path[3].cell + k * (long.path[3].cell - long.path[2].cell === 1 ? w : 1)), before = JSON.stringify(s.save().plant);
  p.grid.solid[l] = p.grid.solid[r] = 1;
  assert(s.place("split", long.path[3].cell) !== "");
  assertEquals(JSON.stringify(s.save().plant), before);
  p.grid.solid[l] = p.grid.solid[r] = 0;
  assertEquals([s.place("split", long.path[3].cell), p.tracks.length, had - s.gold > 0], ["", 2, true]);
  s.remove(s.boxes.at(-1)!);
  for (const t of [...p.tracks]) remove(p, t);
  // (a bit of line with neither beginning nor end, kept as it is)
  const bit = beginAt(p, free[9], 0) as Track;
  assertEquals([isLoose(bit), s.links().at(0)!.why], [true, "Ouvert des 2 côtés"]);
  const again = ready();
  again.load(JSON.parse(JSON.stringify(s.save())));
  assertEquals(again.p.tracks.map((t) => [isLoose(t), t.path]), [[true, bit.path]]);
});

Deno.test("a machine opens any two of its sides, turned any way; the lines of a side it shuts stay", () => {
  for (const kind of ["split", "sort", "join"] as const) {
    const s = ready(), { p } = s, { w } = p.grid, cell = [...p.grid.level.keys()].find((c) => [0, 1, -1, w, -w, 2, -2, 2 * w, -2 * w].every((d) => !s.why("trio", c + d)))!, seen = new Set<string>();
    assertEquals(s.place(kind, cell), "");
    for (let n = 0; n < 4; n++) {
      for (const open of SHAPES[kind]!) {
        const b = s.boxAt(cell)!;
        assertEquals(s.shape(b, open), "");
        assertEquals([s.ins(b).length, s.outs(b).length], kind === "join" ? [2, 1] : [1, 2]);
        assertEquals([...p.portAt].filter(([, k]) => p.ports[k].m === b.m).map(([, k]) => k).sort(), s.portsOn(b).sort());
        seen.add([s.ins(b), s.outs(b)].map((l) => l.map((k) => p.ports[k].cell - cell).sort()).join(" > "));
      }
      const { open, toward } = s.boxAt(cell)!;
      assertEquals([s.rotate(s.boxAt(cell)!), s.boxAt(cell)!.open, s.boxAt(cell)!.toward], ["", open, (toward + 1) % 4 as 0]);
    }
    assertEquals(seen.size, 12);
  }
  // (both lines of a join come from its sides, none from behind: it works, and comes back from a save)
  const s = ready(flat(), 1), { p } = s, { w } = p.grid, cell = [...p.grid.level.keys()].find((c) => [0, 1, -1, w, -w, 2, -2, 2 * w, -2 * w].every((d) => !s.why("join", c + d)))!;
  s.place("join", cell);
  const b = s.boxAt(cell)!;
  s.shape(b, [true, true, true]);
  const again = ready(flat(), 1);
  again.load(JSON.parse(JSON.stringify(s.save())));
  const kept = again.boxAt(cell)!;
  assertEquals([kept.open, again.ins(kept).includes(kept.ports[0]), p.portAt.has(p.ports[b.ports[0]].cell)], [[true, true, true], false, false]);
  const [l, r] = s.ins(b), out = s.outs(b)[0];
  const t = begin(p, { port: out }) as Track;
  for (let n = 0; n < 2; n++) add(p, t, 0, 0, "belt");
  assertEquals(s.ins(b).length, 2), assert(l !== r);
  s.shape(b, [true, false, true]), assertEquals([p.tracks.includes(t), t.from], [true, { port: out }]);
});
Deno.test("a sort parts the two resources; its ways out are turned, its lines stay", () => {
  const s = ready(flat(), 1);
  put(s, "arrow"), assertEquals(join(s), []);
  put(s, "fire"), assertEquals(join(s), []);
  const sort = box(s, "sort"), [arrow, fire] = s.turrets;
  run(s, 60);
  assert(fire.ammo > 0 && arrow.ammo > 0);
  const laid = () => s.links().filter((l) => l.track);
  assert(laid().every((l) => l.state === "ok"), JSON.stringify(laid().map((l) => l.why)));
  s.swap(sort);
  assert(laid().some((l) => l.state === "error" && l.why.startsWith("Il lui faut")));
  remove(s.p, s.outOf(s.outs(sort)[1])!);
  const had = s.outs(sort);
  const other = SHAPES.sort!.find((o) => o.join() !== sort.open.join() && s.mayShape(sort, o))!, gave = (k: number) => s.p.ports[k].gives!.item, was = new Map(had.map((k) => [k, gave(k)]));
  assertEquals(s.shape(sort, other), "");
  assertEquals([s.outs(sort).length, s.outs(sort).join() !== had.join()], [2, true]);
  // (the side it keeps gives what it gave)
  for (const k of s.outs(sort)) if (was.has(k)) assertEquals(gave(k), was.get(k));
  const again = siege(flat());
  again.load(JSON.parse(JSON.stringify(s.save())));
  assertEquals([again.outs(box(again, "sort")), again.gold, again.p.tracks.length], [s.outs(sort), s.gold, s.p.tracks.length]);
  for (const t of [...s.p.tracks]) remove(s.p, t);
  assertEquals([s.turrets.length, s.boxes.filter((b) => !b.gone).length], [2, 3]);
});

Deno.test("turned, taken away and paid back, put away and come back", () => {
  const s = siege(flat()), had = s.gold, a = put(s, "arrow")!;
  assertEquals(s.rotate(a), "");
  const b = s.boxAt(a.cell)!;
  assert(b.toward !== a.toward);
  assertEquals(join(s), []);
  // (one step back does not empty the turrets that stay, nor the lines)
  run(s, 3), s.boxAt(b.cell)!.ammo = 5;
  const rode = s.p.tracks[0].riders.length;
  s.load(s.save());
  const kept = s.boxAt(b.cell)!;
  assertEquals([kept.ammo, s.p.tracks[0].riders.length, rode > 0], [5, rode, true]);
  for (const t of [...s.p.tracks]) remove(s.p, t);
  s.remove(kept);
  assertEquals([s.gold, s.turrets.length, s.p.house.has(b.cell)], [had, 0, false]);
});

const ready = (ground = flat(), held = 2) => { const s = siege(ground); s.held = s.ever = held, s.p.earned = 3000, s.load(s.save()); return s; };
Deno.test("mines: on their patches only, two on one belt, their ore out; one that falls is built again", () => {
  const s = ready(), [a, b] = s.field.patches, { ship } = s.field;
  assert(s.field.patches.length >= 3);
  for (const o of s.field.patches) assert(o.core.every((c) => s.trodden.has(c) || s.free(c) === ""));
  assertEquals([s.placeMine(a), s.placeMine(a)], ["", "Ce gisement a déjà sa mine"]);
  assertEquals([s.links()[0].state, s.links()[0].why, s.nearest(ship)], ["todo", "Son minerai n’a pas de voie", s.mines[0].ports[0]]);
  assertEquals([join(s), s.shipping], [[], 1]);
  assertEquals(s.placeMine(b), "");
  assertEquals([join(s), s.shipping, s.ins(box(s, "join")).length], [[], 2, 2]);
  run(s, 90);
  assert(Math.abs(s.rate - 2 * 60 / MINE.every) <= 4, `${s.rate} a minute`);
  const again = ready();
  again.load(JSON.parse(JSON.stringify(s.save())));
  assertEquals([again.shipping, again.mines.length, again.gold], [2, 2, s.gold]);
  // (nobody guards them: they fall one after the other)
  const [first] = s.mines;
  s.ready(), run(s, 400);
  assertEquals([s.over, s.fallen, s.standingMines.length], ["lost", 2, 0]);
  s.over = null;
  assertEquals([s.rebuild(first), first.parts, s.shipping], ["", [MINE.life], 1]);
});
Deno.test("the monsters go for the nearest mine, round a wall, and through it where there is no way round", () => {
  const s = ready(), o = s.field.patches[1], { w } = s.p.grid;
  assertEquals(s.placeMine(o), "");
  const mine = s.mineOn(o)!, near = (c: number) => Math.min(...o.core.map((t) => far(s, t, c)));
  for (const way of s.lanes) assertEquals(near(way.at(-1)!), 1);
  const way = [...s.lanes[0]], mid = way[Math.floor(way.length / 2)], axis = ([0, 1] as const).find((a) => s.plan(mid, a).filter((c) => way.includes(c)).length === 1)!;
  assertEquals(s.place("wall", mid, axis), "");
  const wall = s.boxes.at(-1)!, bars = new Set(s.plan(mid, axis, wall).filter((c) => c >= 0));
  assert(!s.lanes[0].some((c) => bars.has(c)) && s.lanes[0].length > way.length - 1, "round it");
  // (shut in on all sides: through)
  const ring = ready();
  ring.placeMine(ring.field.patches[1]);
  const end = ring.lanes[0].at(-3)!;
  ring.place("wall", end, 0);
  for (let x = 0; x < w; x++) { const c = Math.floor(end / w) * w + x; if (!ring.plan(end, 0, ring.boxes.at(-1)).includes(c)) ring.p.grid.solid[c] = 1; }
  ring.resize(ring.boxes.at(-1)!, -1), ring.resize(ring.boxes.at(-1)!, 1);
  assert(ring.lanes[0].length > 1 && mine.parts[0] === MINE.life);
});
/** A pass the monsters must take, and a wall across it. */
function pass(): { s: Siege; wall: Box } {
  const plain = ready(), o = plain.field.patches[0], { w, h } = plain.p.grid;
  plain.placeMine(o);
  const way = plain.lanes[0];
  for (let k = way.length - 7; k > 3; k--) for (const axis of [0, 1] as const) {
    const all = plain.plan(way[k], axis);
    if (all.filter((c) => c >= 0).length < 7 || all.filter((c) => way.includes(c)).length !== 1) continue;
    const ground = flat(), x = way[k] % w, y = Math.floor(way[k] / w);
    for (let i = 0; i < (axis ? h : w); i++) { const c = axis ? i * w + x : y * w + i; if (!all.includes(c)) ground.grid.solid[c] = 1; }
    const s = ready(ground, 1);
    // (the wall alone: no viaduct sends its line across it)
    s.p.sections = [];
    const here = s.field.patches.find((q) => far(s, q.core[0], o.core[0]) < 4);
    if (!here || s.placeMine(here) || s.lanes[0].filter((c) => all.includes(c)).length !== 1 || s.place("wall", way[k], axis)) continue;
    if (s.lanes[0].some((c) => all.includes(c))) return { s, wall: s.boxes.at(-1)! };
  }
  throw new Error("no pass");
}
Deno.test("a wall: as many stones as it has tiles; longer, shorter; it holds while they come", () => {
  const { s, wall } = pass(), up = () => wall.parts.filter((n) => n > 0).length;
  assertEquals([wall.parts.length, s.flux(wall).tiles, s.flux(wall).needs], [LONG, 7, needOf(7)]);
  assertEquals([s.resize(wall, -1), s.flux(wall).tiles, s.resize(wall, 1)], ["", 5, ""]);
  run(s, 20), assertEquals(up(), 0);
  assertEquals(join(s), []);
  run(s, 200, () => up() === 7 && wall.parts.every((n) => !n || n > 80));
  assertEquals([up(), wall.parts[MID] > 80], [7, true]);
  run(s, 60);
  const { needs, gets } = s.flux(wall);
  assert(Math.abs(gets - needs) <= 4, `${gets} for ${needs}`);
  const again = ready({ grid: s.p.grid });
  again.load(JSON.parse(JSON.stringify(s.save())));
  assertEquals(again.boxAt(wall.cell)!.parts, wall.parts);
  // the monsters stop before it and strike it; with no more stones it falls, and they pass
  s.ready(), run(s, 16);
  assert(s.life === 100 && s.foes.some((f) => f.lane === 0), "held");
  for (const t of [...s.p.tracks]) if (s.lineOf(wall) === t) remove(s.p, t);
  wall.ammo = 0, run(s, 300, () => s.life < 100);
  assert(s.life < 100 && up() < 7);
});
Deno.test("what is in the way stops a wall on that side, and it asks for fewer stones", () => {
  const { s, wall } = pass(), all = s.plan(wall.cell, wall.axis, wall);
  s.p.grid.solid[all[MID + 2]] = 1;
  assertEquals([s.flux(wall).tiles, s.flux(wall).needs], [5, needOf(5)]);
  wall.parts = Array(LONG).fill(9), s.shrinks();
  assertEquals(wall.parts.slice(MID), [9, 9, 0, 0, 0, 0]);
});

/** An honest player: turrets by the ways, all joined; each wave taken once they are full. */
function play(s: Siege): void {
  while (!s.over) {
    for (const m of s.mines) if (m.parts[0] <= 0) s.rebuild(m);
    const short = dig(s);
    if (short) return;
    const but = new Set<number>();
    for (let n = 0; n < 16 && s.gold > 150; n++) {
      const turret = put(s, (["arrow", "hammer", "arrow", "lance"] as const).filter((k) => thing(k).wave <= s.level)[n % 3] ?? "arrow", but);
      if (!turret) break;
      if (join(s).length) but.add(turret.cell), s.remove(s.boxAt(turret.cell)!);
    }
    run(s, 150, () => s.turrets.every((t) => t.ammo + WEAPONS[t.kind].fills > WEAPONS[t.kind].holds));
    const { held } = s;
    s.ready(), run(s, 300, () => s.held > held);
    if (s.held === held && !s.over) throw new Error("a wave that does not end");
  }
}
Deno.test("nothing done: lost; well held: won, at every age", () => {
  const bare = siege(flat(), 3);
  assertEquals(dig(bare), ""), bare.ready(), run(bare, 300, () => !bare.running);
  assertEquals([bare.over, bare.stars], ["lost", 0]);
  // (this player sets its turrets without much thought: one of three grounds is enough)
  const held = [1, 4, 7].map((age) => `${age}:${Math.max(...[3, 4, 5].map((seed) => { const s = siege(flat(), seed, age); return play(s), s.held; }))}`);
  assertEquals(held, ["1:6", "4:6", "7:6"]);
});

// (in two parts, that may run side by side: --filter "arenas 1" and "arenas 2")
for (const [part, list, whole] of [[1, [[1, 11], [3, 6], [5, 8], [7, 10]], 1], [2, [[2, 5], [4, 7], [6, 9]], 2]] as const) Deno.test(`real arenas ${part}: the first level is there, and can be held`, async () => {
  const held: string[] = [];
  for (const [age, seed] of list) {
    const save = arenaOf({ ...trySector("rempart"), cards: cardsOf(age).slice(0, 2), seed }), kits: Kits = {};
    for (const id of kitDecksOf(save.decks)) Object.assign(kits, (await deckPack(id, DIR)).kits);
    const arena = growingFor("rempart", save), draw = arena.drawings(kits, 0.0015);
    let n = seed;
    fill(arena, () => (n = (n * 48271) % 2147483647) / 2147483647, draw, goalOf(save.size!, false), 48);
    const { packed } = packArena(walled("rempart", arena, draw), arena.seed, "medium", arena.decks);
    const s = siege(packed, seed, age);
    assert(!s.ready(), "no ore goes out yet");
    assertEquals([age, dig(s)], [age, ""]);
    assert(put(s, "arrow"), `age ${age}`);
    assertEquals([age, join(s)], [age, []]);
    assert(put(s, "hammer"), `age ${age}`);
    assertEquals([age, join(s), s.boxes.length], [age, [], 4]);
    assertEquals([age, s.gold >= 0], [age, true]);
    run(s, 60), s.ready(), run(s, 300, () => !s.running);
    assertEquals([age, s.held], [age, 1]);
    play(s), held.push(`${age}:${s.held}`);
  }
  assert(held.filter((h) => h.includes(":6")).length >= whole, held.join(" "));
});

Deno.test("each line has the style of what it carries: arms a monorail, ore wood, stones plain; colours picked stay", () => {
  const s = ready(), { doors, stones } = s.field;
  s.placeMine(s.field.patches[0]);
  for (const port of [doors[0], stones, s.mines[0].ports[0]]) assert(typeof begin(s.p, { port }) !== "string");
  s.p.tracks[1].look = { rail: 0x3f7fe8, style: "wood" };
  s.dress();
  assertEquals(s.p.tracks.map((t) => t.look), [{ style: "mono" }, { rail: 0x3f7fe8 }, { style: "wood" }]);
});
