/** « Le Rempart »: its ground and its rules, on a bare ground and on real arenas of sectors, played without a picture. */
import { assert, assertEquals } from "@std/assert";
import { deckPack } from "../kits.ts";
import { fill, goalOf } from "../web/js/decks/fill.ts";
import { kitDecksOf } from "../web/js/decks/ground.ts";
import { growingFor, walled } from "../web/js/decks/walled.ts";
import type { Kits } from "../web/js/fire/stage.ts";
import { unlockedBy } from "../web/js/foundry/picks.ts";
import { begin, dirOf, lay, nextPiece, remove, route } from "../web/js/foundry/track.ts";
import { arenaOf, cardsOf, trySector } from "../web/js/linked/core.ts";
import { packArena } from "../web/js/pack.ts";
import { fieldOf, type Ground } from "../web/js/rempart/field.ts";
import { AXES, LONG, MID, needOf, WALL } from "../web/js/rempart/walls.ts";
import { type Box, type BoxId, COSTS, MINE, Siege, thing, type WeaponId, WEAPONS } from "../web/js/rempart/rules.ts";

const DT = 1 / 20;
const DIR = new URL("../../../iso-config/asset-voxel-building-kit", import.meta.url).pathname;
const flat = (): Ground => ({ grid: { x: -24, y: -24, w: 48, h: 48, level: new Int16Array(2304), solid: new Uint8Array(2304) } });
const siege = (ground: Ground, seed = 7, age = 1) => new Siege(fieldOf(ground, cardsOf(age).slice(0, 2), seed, COSTS.start), seed, 2, age);
const run = (s: Siege, seconds: number, until = () => false) => { for (let t = 0; t < seconds && !s.over && !until(); t += DT) s.step(DT); };
const far = (s: Siege, a: number, b: number) => { const { w } = s.p.grid; return Math.hypot(a % w - b % w, Math.floor(a / w) - Math.floor(b / w)); };

/** All the lines the list asks for, each by the shortest way; no way out left: a machine is laid in a line, where the game offers it. Those that cannot be laid, and why. */
function join(s: Siege): string[] {
  const { p } = s, bad = new Map<number, string>();
  for (let n = 0; n < 60; n++) {
    const l = s.links().find((l) => (l.state === "locked" || l.state === "todo" && !l.track) && !bad.has(l.door) && l.from.kind === "building");
    if (!l || l.from.kind !== "building") break;
    if (l.state === "locked") {
      const turret = s.ownerOf(l), best = turret && s.offer(turret);
      if (!best) { const why = turret && turret.kind !== "mine" && p.tracks.length === 1 ? anew(s, l.door) : l.why; if (why) bad.set(l.door, why); continue; }
      const { track: t, at } = best, box = s.cut(best.kind, t, at, dirOf(p.grid, t.path[at].cell, t.path[at + 1].cell), p.ports[turret!.ports[0]].cell);
      if (typeof box === "string") bad.set(l.door, box);
      continue;
    }
    const t = begin(p, { port: l.from.port });
    if (typeof t === "string") { bad.set(l.door, t); continue; }
    const way = route(p, t, p.ports[l.door].cell), why = typeof way === "string" ? way : lay(p, t, way);
    if (why) remove(p, t), bad.set(l.door, why);
  }
  return [...bad.values()];
}
/** The belts all in the air: the one of the gate is begun again on the ground, and the machine laid at its open end. */
function anew(s: Siege, door: number): string {
  const { p } = s, from = s.field.doors[0];
  remove(p, s.outOf(from)!);
  const t = begin(p, { port: from });
  if (typeof t === "string") return t;
  for (let n = 0; n < 6; n++) {
    for (const d of [0, 1, 2, 3] as const) {
      if (t.path.length > 1 && typeof s.cut("split", t, t.path.length - 1, d, p.ports[door].cell) !== "string") return "";
    }
    const next = nextPiece(p, t, 0, 0, "belt");
    if (typeof next === "string") break;
    t.path.push(next);
  }
  return remove(p, t), "no room on the ground";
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
    if (join(s).length) { const m = s.mineOn(o)!; for (const t of [...s.p.tracks]) if (s.lineOf(m) === t) remove(s.p, t); s.remove(m), s.tidy(); }
  }
  return s.shipping >= many ? "" : `${s.shipping} of ${many}: ${s.links().map((l) => l.why).join()}`;
}
const box = (s: Siege, kind: BoxId) => s.boxes.find((b) => !b.gone && b.kind === kind)!;

Deno.test("the first level from end to end: a turret, its line, a split laid in it, a second turret, a wave, what it brings", () => {
  const s = siege(flat());
  s.p.earned += 200;
  assertEquals(dig(s), "");
  const ore = s.p.tracks.length, arrow = put(s, "arrow")!;
  assertEquals([ore, ...s.links().map((l) => l.state)], [1, "ok", "todo"]);
  assertEquals(join(s), []);
  const whole = s.p.tracks[1].path.length, hammer = put(s, "hammer")!;
  // (the gate has one way out: the second turret waits for a machine)
  assertEquals(s.links().map((l) => l.state).sort(), ["locked", "ok", "ok"]);
  assertEquals(join(s), []);
  const split = box(s, "split"), links = s.links();
  assertEquals([s.outs(split).length, s.p.tracks.length], [2, 4]);
  // (the line of the gate ends on it, the two others leave it; the gate's first in the list)
  assertEquals([links[1].door, (links[1].from as { port: number }).port], [split.ports[0], s.field.doors[0]]);
  assert([arrow, hammer].every((b) => s.outs(split).includes((links.find((l) => l.door === b.ports[0])!.from as { port: number }).port)));
  run(s, 60, () => arrow.ammo === WEAPONS.arrow.holds && hammer.ammo === WEAPONS.hammer.holds);
  assertEquals([arrow.ammo, hammer.ammo], [WEAPONS.arrow.holds, WEAPONS.hammer.holds]);
  assert(unlockedBy(s.p, "jump") > 0 && thing("sort").wave > s.level);
  assertEquals(s.cutAt("sort", s.p.tracks[1], 1, 0), "Gagne d’abord la vague 1");
  const had = s.gold;
  assert(s.ready()), run(s, 200, () => !s.running);
  assertEquals([s.held, s.over, s.life, s.fallen], [1, null, 100, 0]);
  assert(s.gold > had + COSTS.wave && s.mixed && thing("sort").wave <= s.level);
  // (taken away with one line left at its ways out: the belt is whole again)
  assert(s.remove(split), "two lines leave it");
  const off = s.outOf((s.links().find((l) => l.door === hammer.ports[0])!.from as { port: number }).port)!;
  remove(s.p, off);
  assertEquals([s.remove(split), s.p.tracks.length, s.p.tracks[1].path.length], ["", 2, whole]);
  assertEquals((s.p.tracks[1].to as { port: number }).port, arrow.ports[0]);
});

Deno.test("a sort parts the two resources; its ways out are turned, and go with its last line", () => {
  const s = siege(flat());
  s.held = s.ever = 1, s.p.earned = 2000, s.load(s.save());
  const arrow = put(s, "arrow")!;
  assertEquals(join(s), []);
  const fire = put(s, "fire")!;
  assertEquals(join(s), []);
  const sort = box(s, "sort");
  run(s, 60);
  assert(fire.ammo > 0 && arrow.ammo > 0);
  assert(s.links().every((l) => l.state === "ok"), JSON.stringify(s.links().map((l) => l.why)));
  const shut = [0, 1, 2].find((i) => !sort.open[i])!;
  assert(s.turnOut(sort, shut), "both have their line");
  s.swap(sort);
  assert(s.links().some((l) => l.state === "error" && l.why.startsWith("Il lui faut")));
  remove(s.p, s.outOf(s.outs(sort)[1])!);
  const had = s.outs(sort);
  s.turnOut(sort, shut);
  assertEquals([s.outs(sort).length, s.outs(sort).join() !== had.join()], [2, true]);
  const again = siege(flat());
  again.load(JSON.parse(JSON.stringify(s.save())));
  assertEquals([again.outs(box(again, "sort")), again.gold, again.p.tracks.length], [s.outs(sort), s.gold, s.p.tracks.length]);
  for (const t of [...s.p.tracks]) remove(s.p, t);
  assertEquals([s.tidy(), s.turrets.length, s.boxes.filter((b) => !b.gone).length], [true, 2, 2]);
});

Deno.test("turned, taken away and paid back, put away and come back", () => {
  const s = siege(flat()), had = s.gold, a = put(s, "arrow")!;
  assertEquals(s.rotate(a), "");
  const b = s.boxAt(a.cell)!;
  assert(b.toward !== a.toward);
  assertEquals(join(s), []);
  assert(s.rotate(b), "its line holds it");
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
  assertEquals([s.links()[0].state, s.links()[0].door], ["todo", ship]);
  assertEquals([join(s), s.shipping], [[], 1]);
  assertEquals([s.cutAt("split", s.p.tracks[0], 1, 0), s.placeMine(b)], ["Ici passe du minerai : prends une Réunion", ""]);
  assert(s.links().some((l) => l.state === "locked"));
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
  assertEquals(s.placeWall(mid, axis), "");
  const wall = s.boxes.at(-1)!, bars = new Set(s.plan(mid, axis, wall).filter((c) => c >= 0));
  assert(!s.lanes[0].some((c) => bars.has(c)) && s.lanes[0].length > way.length - 1, "round it");
  // (shut in on all sides: through)
  const ring = ready();
  ring.placeMine(ring.field.patches[1]);
  const end = ring.lanes[0].at(-3)!;
  ring.placeWall(end, 0);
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
    if (!here || s.placeMine(here) || s.lanes[0].filter((c) => all.includes(c)).length !== 1 || s.placeWall(way[k], axis)) continue;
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
      if (join(s).length) but.add(turret.cell), s.remove(turret), s.tidy();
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
  const held = [1, 4, 7].map((age) => { const s = siege(flat(), 3, age); return play(s), `${age}:${s.held}`; });
  assertEquals(held, ["1:6", "4:6", "7:6"]);
});

Deno.test("real arenas of sectors: the first level is there, and can be held", async () => {
  const held: string[] = [];
  for (const [age, seed] of [[1, 11], [2, 5], [3, 6], [4, 7], [5, 8], [6, 9], [7, 10]]) {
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
  assert(held.filter((h) => h.includes(":6")).length >= 3, held.join(" "));
});

Deno.test("each line has the style of what it carries: arms a monorail, ore wood, stones plain; colours picked stay", () => {
  const s = ready(), { doors, stones } = s.field;
  s.placeMine(s.field.patches[0]);
  for (const port of [doors[0], stones, s.mines[0].ports[0]]) assert(typeof begin(s.p, { port }) !== "string");
  s.p.tracks[1].look = { rail: 0x3f7fe8, style: "wood" };
  s.dress();
  assertEquals(s.p.tracks.map((t) => t.look), [{ style: "mono" }, { rail: 0x3f7fe8 }, { style: "wood" }]);
});
