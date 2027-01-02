/**
 * The ground of « Le Rempart », as a plant of « La Fonderie » (foundry/types.ts) so that its belts, its panel and its picture
 * are the very same, within a fence: at the top of the picture a gate where resources come in for ever and the way out of what
 * is mined; patches of ore over the ground; and the places the monsters come from, at the bottom. Same arena and seed: same ground. Pure.
 */
import { DECKS } from "../decks/decks.ts";
import type { ArenaGround, DeckId } from "../decks/types.ts";
import { chance } from "../foundry/deal.ts";
import { back, farOf, inYard, openCell, stepOf } from "../foundry/ground.ts";
import { addMachine, gatePost, kiosk, mainGround, portTiles } from "../foundry/place.ts";
import { layViaduct } from "../foundry/sections.ts";
import { itemOfGood } from "../foundry/sector.ts";
import type { Dir, Parcel, Plant } from "../foundry/types.ts";
import { AGE_OF, type Card, FACES, type Good, GOOD_ITEMS, goodOf } from "../linked/core.ts";
import type { Grid } from "../walk.ts";
import { FAR, flow, outside } from "./paths.ts";

export interface Ground { grid: Grid; arena?: Pick<ArenaGround, "houses" | "yard" | "doors"> & Partial<Pick<ArenaGround, "decks">> }
export interface Field {
  p: Plant;
  gate: number;
  /** The machine where the ore leaves, and its way in. */
  exit: number;
  ship: number;
  /** Where mines may stand. */
  patches: Patch[];
  /** The ways out of the gate; the second opens later. */
  doors: number[];
  /** Where the stones of the walls come in, and the way out of it. */
  quarry: number;
  stones: number;
  /** The two resources of the turrets, each with how much of the stream it is; then the stones, that come apart; then one or two ores. */
  goods: { good: Good; many: number }[];
  /** Where the monsters gather, out of their doors. */
  heads: number[];
}
export const LANES = 3;
/** Tiles out of their door where the monsters gather. */
const AWAY = 6;
/** Patches of ore: so many if there is room, and as few as will do. */
const PATCHES = 5, LEAST = 3;
/** Viaducts on the ground, at most; their colours, one for each deck of the arena. */
const VIADUCTS = 3, PAINTED = [0xff8a3d, 0x43c7ff, 0xff7ab6, 0x8fe36a];

/** The age of some cards: that of the oldest-grown. */
export const ageFor = (cards: readonly Card[]): number => Math.max(1, ...cards.map((c) => AGE_OF[c] ?? 1));
/** What a Rempart of these cards takes (arms, with how many), and what it gives. */
export function goodsFor(cards: readonly Card[]): { takes: Field["goods"]; gives: Good[] } {
  const takes = new Map<Good, number>(), gives = new Set<Good>(), age = ageFor(cards);
  for (const c of cards) for (const [good, n] of Object.entries(FACES.rempart[c]?.flux ?? {}) as [Good, number][]) n < 0 ? takes.set(good, (takes.get(good) ?? 0) - n) : gives.add(good);
  // (two kinds at least: the arms of the age complete what the cards ask)
  for (const k of ["w1", "w2"] as const) if (takes.size < 2 && !takes.has(goodOf(age, k))) takes.set(goodOf(age, k), 1);
  return { takes: [...takes].slice(0, 2).map(([good, many]) => ({ good, many })), gives: [...gives] };
}
/** What lies in the ground, by its item in the rules, and how it looks there. */
export const ORES: Readonly<Record<string, number>> = { stone: 0xaaa79e, clay: 0xb5653a, iron_ore: 0x96503f, copper_ore: 0x35a58c, coal: 0x2b2831, sand: 0xe8cf86, salt: 0xf4f2f6, crude_oil: 0x1c1922 };
/** What the mines of these cards bring: of what they give, all that is dug; else the ore of the age. */
export function oresFor(cards: readonly Card[]): Good[] {
  const age = ageFor(cards), dug = (g: Good) => GOOD_ITEMS[g] in ORES, given = goodsFor(cards).gives.filter(dug).slice(0, 2);
  return given.length ? given : [(["b", "c", "a"] as const).map((k) => goodOf(age, k)).find(dug) ?? goodOf(age, "b")];
}
/** What rides the belts: one of the two resources of the turrets, the stones of the walls, one of the two ores. */
export type Feed = 0 | 1 | 2 | 3 | 4;
export const STONES: Good = "pierres", ORE = 3;
/** A parcel of the resource `i`: each has its box and its colour, to be told apart on a belt. */
export const parcelOf = (good: Good, i: number): Parcel => ({ item: good === STONES ? "stone" : itemOfGood(good), wrap: i >= 2 ? "sack" : i ? "barrel" : "crate", paint: ([1, 2, 0, 4, 6] as const)[i], stamp: false, ribbon: false, pep: 0 });
export const feedOf = ({ paint }: Parcel): Feed => Math.max(0, [1, 2, 0, 4, 6].indexOf(paint)) as Feed;

/** A piece of ground with ore in it. `core`: the four tiles a mine stands on, the corner first; `cells`: all that hold ore. */
export interface Patch { core: number[]; cells: number[]; ore: 0 | 1 }
/** The four tiles of what is two by two, its corner first. */
export const square = (w: number, c: number): number[] => [c, c + 1, c + w, c + w + 1];
/** Up to `MOST` patches, each on level ground with room about it, far from one another, from the gates and from where the monsters come in. */
function patchesOf(p: Plant, main: ReadonlySet<number>, walked: Int32Array, middle: number, gates: readonly number[], raids: readonly number[], ores: number, R: () => number): Patch[] {
  const { w, level, solid } = p.grid, bare = (c: number) => main.has(c) && inYard(p, c) && !solid[c] && !p.portAt.has(c) && !p.house.has(c), far = (a: number, b: number) => Math.hypot(a % w - b % w, Math.floor(a / w) - Math.floor(b / w));
  const found = [...main].flatMap((c) => {
    const core = square(w, c);
    if (c % w > w - 3 || !core.every((t) => bare(t) && level[t] === level[c] && walked[t] < FAR)) return [];
    const about = [-2, -1, 0, 1, 2, 3].flatMap((y) => [-2, -1, 0, 1, 2, 3].map((x) => ({ t: c + x + y * w, r: Math.hypot(x - 0.5, y - 0.5) }))).filter(({ t, r }) => !core.includes(t) && r < 2.6 && bare(t) && Math.abs(level[t] - level[c]) <= 1);
    return about.filter((o) => o.r < 1.7).length < 7 ? [] : [{ c, core, about, luck: R() }];
  });
  const list: Patch[] = [];
  // (the first in the middle; then as far apart as may be; the less room, the less is asked)
  for (const [apart, off, door] of [[11, 8, 11], [9, 7, 9], [7, 5, 7], [5, 4, 4]]) {
    while (list.length < PATCHES) {
      let best: (typeof found)[number] | undefined, top = -Infinity;
      for (const f of found) {
        const near = Math.min(14, ...list.map((o) => far(o.core[0], f.c)));
        if (near < apart || gates.some((g) => far(g, f.c) < off) || raids.some((g) => far(g, f.c) < door)) continue;
        const s = (list.length ? near : 0) - 0.35 * far(f.c, middle) + 0.15 * f.about.length + 2 * f.luck;
        if (s > top) top = s, best = f;
      }
      if (!best) break;
      list.push({ core: best.core, cells: [...best.core, ...best.about.filter((o) => o.r < 2 || R() < 0.6).map((o) => o.t)], ore: (list.length % ores) as 0 | 1 });
    }
    if (list.length >= LEAST) break;
  }
  return list;
}
/** Viaducts on the long ways of the town, round its buildings: from the gates to the patches the farthest off. One may take them or not. */
function viaducts(p: Plant, patches: readonly Patch[], ports: readonly number[], gates: readonly number[], decks: readonly DeckId[] | undefined, R: () => number): void {
  const { w } = p.grid, near = (c: number, by: number) => Array.from({ length: (2 * by + 1) ** 2 }, (_, i) => c + i % (2 * by + 1) - by + (Math.floor(i / (2 * by + 1)) - by) * w);
  const keep = new Set([...gates.flatMap((c) => near(c, 2)), ...patches.flatMap((o) => o.core.flatMap((c) => near(c, 2)))]), list = p.sections ??= [];
  const outs = ports.filter((k) => p.ports[k].out), far = [...patches].sort((a, b) => farOf(p.grid, b.core[0], gates[0]) - farOf(p.grid, a.core[0], gates[0]));
  const most = Math.min(VIADUCTS, decks?.length || 2), lay = (o: Patch, from: number): void => {
    const to = o.cells.find((c) => !o.core.includes(c) && openCell(p, c) && !p.grid.solid[c] && !p.portAt.has(c));
    if (to === undefined || list.length >= most || !layViaduct(p, from, to, keep, decks ? `Viaduc · ${DECKS[decks[list.length]].name}` : "Viaduc", PAINTED[(list.length + Math.floor(R() * 4)) % 4])) return;
    // (the next one leaves it room)
    for (const q of list.at(-1)!.path) for (const c of near(q.cell, 2)) keep.add(c);
  };
  // (from each gate in turn; then from the other, where that gave nothing)
  for (const k of [0, 1]) far.forEach((o, i) => lay(o, outs[(i + k) % outs.length]));
}
const none = (): never => { throw new Error("pas de place pour un rempart dans cette arène"); };

export function fieldOf({ grid, arena }: Ground, cards: readonly Card[], seed: number, gold: number): Field {
  const p: Plant = { grid: grid, machines: [], house: new Map(), ports: [], portAt: new Map(), tracks: [], nextId: 1, orders: [], rank: 0, time: 0, delivered: 0, earned: gold, last: [], events: [], called: "vague", ...(arena?.yard && { yard: new Set(arena.yard) }) };
  const R = chance(seed), { w } = grid, at = (m: number) => p.machines[m].cells[0], X = (c: number) => c % w, Y = (c: number) => Math.floor(c / w);
  for (const h of arena?.houses ?? []) {
    const cells = h.cells.filter((c) => c >= 0 && grid.level[c] >= 0);
    if (cells.length) addMachine(p, "other", h.target, cells, h.top);
  }
  // (within a fence: what comes in, what goes out, then a door for each way of the monsters)
  const [into, off, ...raids] = arena?.doors ?? [];
  const main = mainGround(p), named = (m: number | undefined, name: string): number => (p.machines[m ?? none()].name = name, m!);
  let middle = -1, near = Infinity;
  for (const c of main) {
    const d = into && raids.length ? Math.hypot(X(c) - (X(into[0]) + X(raids[0][0])) / 2, Y(c) - (Y(into[0]) + Y(raids[0][0])) / 2) : Math.hypot(grid.x + X(c) + 0.5, grid.y + Y(c) + 0.5);
    if (d < near && !grid.solid[c]) middle = c, near = d;
  }
  if (middle < 0) none();
  // the gate: in a corner of the ground, near enough to the middle for the first belts to be short
  const range = (c: number) => Math.hypot(X(c) - X(middle), Y(c) - Y(middle)), around = [...main].filter((c) => range(c) >= 7 && range(c) <= 15);
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([i, j]) => {
    const found = around.filter((c) => (X(c) - X(middle)) * i > 3 && (Y(c) - Y(middle)) * j > 3);
    return found.length ? [found.reduce((a, b) => X(b) * i + Y(b) * j > X(a) * i + Y(a) * j ? b : a)] : [];
  });
  const gate = named(gatePost(p, main, into?.[0] ?? corners[Math.floor(R() * corners.length)] ?? around[0] ?? middle, R, into), "Porte d’entrée");
  p.machines[gate].kind = "box";
  // (what is mined leaves by the other)
  const ores = oresFor(cards), exit = named((off && gatePost(p, main, off[0], R, off)) ?? kiosk(p, main, at(gate), 5, "box", R), `Sortie · ${ores.join(" · ")}`);
  p.machines[exit].kind = "box";
  const goods = [...goodsFor(cards).takes, { good: STONES, many: 0 }, ...ores.map((good) => ({ good, many: 0 }))], gives = parcelOf(goods[0].good, 0);
  // (its ways out look at the town, with free ground before them)
  const doors: number[] = [], clear = (c: number) => openCell(p, c) && !grid.solid[c] && !p.portAt.has(c);
  const opens = (m: number, order: number, gives: Parcel, out = true): number => {
    const bad = ({ cell, toward }: { cell: number; toward: Dir }) => farOf(grid, cell, middle) + [1, 2, 3].reduce((n, far) => { let c = cell; for (let i = 0; i < far && c >= 0; i++) c = stepOf(grid, c, back(toward)); return n + (c >= 0 && clear(c) ? 0 : 4 / far); }, 0);
    const best = portTiles(p, main, m).sort((a, b) => bad(a) - bad(b))[0];
    if (!best) return -1;
    p.portAt.set(best.cell, p.ports.length);
    return p.ports.push({ m, ...best, out, held: 0, wait: 0, order, ...(out ? { gives } : { open: true, wants: { item: gives.item }, queue: [] }) }) - 1;
  };
  for (const order of [-1, 4]) { const k = opens(gate, order, gives); if (k >= 0) doors.push(k); }
  if (!doors.length) none();
  // the stones have an arch of their own beside it: two streams that never mix
  const quarry = named(gatePost(p, main, into?.[0] ?? at(gate), R, into) ?? kiosk(p, main, at(gate), 4, "box", R), "Carrière");
  p.machines[quarry].kind = "box";
  const stones = opens(quarry, -1, parcelOf(STONES, 2));
  if (stones < 0) none();

  const ship = opens(exit, -1, parcelOf(ores[0], ORE), false);
  if (ship < 0) none();

  // where they come from: far out, not by the gates, each as far as may be from the others
  const way = flow(p, [middle]);
  const angle = (c: number) => Math.atan2(Y(c) - Y(middle), X(c) - X(middle)), apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  let far: number[] = [];
  for (const least of [13, 11, 9, 7, 5]) {
    far = [...way.keys()].filter((c) => way[c] < FAR && range(c) >= least && range(c) <= 18 && !p.portAt.has(c) && farOf(grid, c, at(gate)) > 5 && farOf(grid, c, at(quarry)) > 3 && farOf(grid, c, at(exit)) > 3);
    if (far.length >= 24) break;
  }
  if (!far.length) none();
  const heads: number[] = [], ways = [angle(at(gate))];
  for (let i = 0; i < LANES; i++) {
    const before = raids.length ? outside(p, raids[i % raids.length], AWAY).filter((c) => way[c] < FAR) : [];
    if (before.length) { heads.push(before.at(-1)!); continue; }
    // (the first comes from across the gate)
    const score = new Map(far.map((c) => [c, Math.min(i ? 1.6 : 9, ...ways.map((o) => apart(angle(c), o))) + R() * 0.2]));
    const head = far.reduce((a, b) => score.get(b)! > score.get(a)! ? b : a);
    heads.push(head), ways.push(angle(head));
  }
  const patches = patchesOf(p, main, way, middle, [gate, quarry, exit].map(at), raids.length ? raids.map((d) => d[0]) : heads, ores.length, R);
  if (!patches.length) none();
  viaducts(p, patches, [stones, doors[0], ship], [gate, quarry, exit].map(at), arena?.decks, R);
  return { p, gate, exit, ship, patches, doors, quarry, stones, goods, heads };
}
