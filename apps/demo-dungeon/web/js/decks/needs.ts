/** What an arena must have to be played, and its shine (ARENAS.md 2.3 and 2.4), read on its grid. Pure. */
import { FAR, fieldTo, middle, roomAbout, tileAt } from "../beasts/field.ts";
import type { Grid } from "../walk.ts";
import type { ArenaStage } from "./ground.ts";
import { DECKS } from "./decks.ts";
import type { ActionId, ArenaGround, ArenaHouse, DeckId, EffectId, Role } from "./types.ts";

/** What is read of an arena: a packed one has all of it. */
export interface Ground { grid: Grid; start: { x: number; y: number }; arena: ArenaGround }
/** `wants`: the effect that answers it, `at`: where; `over`: there is too much of it. */
export interface Need { says: string; had: number; needs: number; ok: boolean; wants?: EffectId; at?: { x: number; y: number }; over?: boolean }
const EFFECTS: EffectId[] = ["guests", "hides", "spark", "water", "heals", "makes", "keeps", "loot", "guard", "spawn", "boss", "helps"];
export interface Shine { total: number; stars: 1 | 2 | 3; factor: number; parts: { says: string; had: number; most: number }[] }

/** The grid, the start and the houses by its cells, as `packArena` makes them. */
export function groundOf({ tiles, entrances, houses, ways, grass, out, tall, blocks }: ArenaStage, decks: DeckId[]): Ground {
  const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) + 1 - x0, h = Math.max(...ys) + 1 - y0;
  const grid: Grid = { x: x0, y: y0, w, h, level: new Int16Array(w * h).fill(-1), solid: new Uint8Array(w * h).fill(1), climb: 2 };
  for (const t of tiles) {
    const i = (t.y - y0) * w + t.x - x0;
    grid.level[i] = t.level, grid.solid[i] = t.solid && !(t.walls && t.solid === "fence") ? 1 : 0;
    if (t.walls) (grid.walls ??= new Uint8Array(w * h))[i] = t.walls;
  }
  const [a, b] = entrances;
  return { grid, start: { x: (a.x + b.x + 1) / 2, y: a.y - 1.5 }, arena: arenaOf({ houses, ways, grass, out, tall, blocks }, decks, grid) };
}
/** Tiles seen about what is built. */
const EDGES = 2;
/** The share of the ground left out of the picture at each side. */
const CUT = 0.012;
export function arenaOf({ houses, ways, grass, out, tall, blocks, yard, doors }: Pick<ArenaStage, "houses" | "ways" | "grass" | "out" | "tall" | "blocks" | "yard" | "doors">, decks: DeckId[], g: Grid): ArenaGround {
  const at = (c: { x: number; y: number }) => (c.y - g.y) * g.w + c.x - g.x, seen = houses.length ? houses.flatMap((h) => h.cells) : ways;
  // (all that is built, and the ground itself but for its last points: the yards of a dungeon have no house)
  const ground: { x: number; y: number }[] = [];
  g.level.forEach((l, i) => l >= 0 && ground.push({ x: g.x + i % g.w, y: g.y + Math.floor(i / g.w) }));
  const span = (of: (c: { x: number; y: number }) => number) => {
    const built = seen.map(of), all = ground.map(of).sort((a, b) => a - b), cut = Math.floor(all.length * CUT);
    return [Math.min(Math.min(...built) - EDGES, all[cut]), Math.max(Math.max(...built) + EDGES, all[all.length - 1 - cut])];
  };
  const u = span((l) => l.x - l.y), v = span((l) => l.x + l.y + 1);
  const arena: ArenaGround = {
    decks, shine: 0, blocks, ...(yard && { yard: yard.map(at) }), ...(doors && { doors: doors.map((d) => d.cells.map(at)) }), ways: ways.map(at), grass: grass.map(at), out: { x: (out[0].x + out[1].x + 1) / 2, y: out[0].y + 2.5 },
    houses: houses.map(({ target, deck, roles, does, cells, top }): ArenaHouse => ({ target, deck, roles, does, cells: cells.map(at), top })),
    frame: { x: (v[0] + v[1] + u[0] + u[1]) / 4, y: (v[0] + v[1] - u[0] - u[1]) / 4, wide: (u[1] - u[0]) * Math.SQRT1_2, deep: (v[1] - v[0]) * Math.SQRT1_2, tall },
  };
  return { ...arena, shine: shineOf({ grid: g, arena }).total };
}

/** For each game of the decks: the effect it lives on, how much is enough and how much too much. */
const ENOUGH: Record<ActionId, { id: EffectId; min: number; most: number; says: string }[]> = {
  dungeon: [{ id: "spawn", min: 3, most: 90, says: "Des monstres à combattre" }, { id: "heals", min: 1, most: 99, says: "Un lieu pour te soigner" }],
  mission: [{ id: "loot", min: 1, most: 80, says: "Des trésors à prendre" }, { id: "guard", min: 2, most: 60, says: "Des gardes à éviter" }],
  fire: [{ id: "spark", min: 4, most: 120, says: "Des foyers à surveiller" }],
  haul: [{ id: "makes", min: 2, most: 60, says: "Des commandes à préparer" }, { id: "keeps", min: 1, most: 60, says: "Des lieux où prendre les colis" }],
  feast: [{ id: "guests", min: 8, most: 160, says: "Des invités à réveiller" }],
};
/** Tiles: water this near a fire, a guard this near a thing, dangers this far apart at least. */
const WATER = 16, GUARD = 14, APART = 10;
const DANGERS: Partial<Record<ActionId, EffectId[]>> = { dungeon: ["spawn", "boss"], fire: ["spark"], mission: ["guard"] };

const gamesOf = (arena: ArenaGround): ActionId[] => [...new Set(arena.decks.map((d) => DECKS[d].game))];
const amount = (h: ArenaHouse, id: EffectId) => h.does.find((e) => e.id === id)?.n ?? 0;
export function totalsOf({ houses }: ArenaGround): Record<EffectId, number> {
  const all = Object.fromEntries(EFFECTS.map((id) => [id, 0])) as Record<EffectId, number>;
  for (const h of houses) for (const e of h.does) all[e.id] += e.n;
  return all;
}
/** The ticks of a coherent arena, only for the games of its decks. */
export function needsOf({ grid, start, arena }: Ground): Need[] {
  const from = fieldTo(grid, start.x, start.y), room = roomAbout(grid, 6), games = gamesOf(arena), totals = totalsOf(arena);
  const spot = (h: ArenaHouse) => {
    const all = h.cells.map((c) => middle(grid, c));
    return { x: all.reduce((s, p) => s + p.x, 0) / all.length, y: all.reduce((s, p) => s + p.y, 0) / all.length };
  };
  const near = (h: ArenaHouse, others: ArenaHouse[], far: number) => others.some((o) => Math.hypot(spot(o).x - spot(h).x, spot(o).y - spot(h).y) <= far);
  const having = (id: EffectId) => arena.houses.filter((h) => amount(h, id));
  const tick = (says: string, had: number, needs: number, ok = had >= needs, more: Partial<Need> = {}): Need => ({ says, had, needs, ok, ...more });
  const out = games.flatMap((g) => ENOUGH[g].map((e) => {
    const had = totals[e.id], over = had > e.most;
    return tick(over ? `${e.says} : il y en a trop` : e.says, had, e.min, had >= e.min && !over, { wants: e.id, over });
  }));
  if (games.includes("feast")) {
    const mid = arena.ways.map((i) => middle(grid, i)), cx = mid.reduce((s, p) => s + p.x, 0) / mid.length, cy = mid.reduce((s, p) => s + p.y, 0) / mid.length;
    out.push(tick("Une place pour la fête", room.some((r, i) => r >= 2 && from[i] < FAR && Math.hypot(middle(grid, i).x - cx, middle(grid, i).y - cy) < 10) ? 1 : 0, 1));
  }
  if (games.includes("fire")) {
    const sparks = having("spark"), water = having("water"), dry = sparks.filter((h) => !near(h, water, WATER));
    out.push(tick("De l’eau près de chaque foyer", sparks.length - dry.length, sparks.length, !dry.length, { wants: "water", ...(dry.length ? { at: spot(dry[0]) } : {}) }));
  }
  if (games.includes("mission")) {
    const loot = having("loot"), guards = having("guard"), kept = loot.filter((h) => near(h, guards, GUARD));
    out.push(tick("Un trésor gardé", Math.min(1, kept.length), 1, kept.length >= 1, { wants: "guard", ...(loot.length ? { at: spot(loot[0]) } : {}) }));
  }
  const dangers = arena.houses.filter((h) => games.some((g) => DANGERS[g]?.some((id) => amount(h, id)))).map(spot);
  if (dangers.length > 1) {
    const apart = Math.max(...dangers.flatMap((a) => dangers.map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
    out.push(tick("Des dangers répartis", Math.round(apart), APART, apart >= APART, { wants: games.flatMap((g) => DANGERS[g] ?? [])[0] }));
  }
  const doors = arena.houses.filter((h) => h.cells.some((c) => [c - 1, c + 1, c - grid.w, c + grid.w, c].some((n) => from[n] !== undefined && from[n] < FAR))).length;
  out.push(tick("Toutes les portes reliées à l’entrée", doors, arena.houses.length, doors === arena.houses.length && doors > 0));
  return out;
}
export const completeOf = (ground: Ground): boolean => needsOf(ground).every((n) => n.ok);
/** Danger against reward, 0 to 100, of the games of the decks, and all of each effect. */
export function balanceOf({ arena }: Pick<Ground, "arena">): { danger: number; reward: number; totals: Record<EffectId, number> } {
  const totals = totalsOf(arena), games = gamesOf(arena), sum = (w: Partial<Record<EffectId, number>>) => Math.min(100, Math.round(Object.entries(w).reduce((s, [id, k]) => s + totals[id as EffectId] * k, 0)));
  const has = (g: ActionId, k: number) => games.includes(g) ? k : 0;
  return {
    danger: sum({ spawn: has("dungeon", 2), boss: has("dungeon", 15), spark: has("fire", 1.5), guard: has("mission", 3) }),
    reward: sum({ guests: has("feast", 1), hides: has("feast", 1), loot: has("mission", 3), makes: has("haul", 4), keeps: has("haul", 1), helps: 4, water: 2, heals: 2 }),
    totals,
  };
}

/** Kinds that go well side by side. */
const GOOD: [Role, Role][] = [["home", "decor"], ["work", "store"], ["home", "landmark"], ["post", "store"], ["lair", "decor"]];
export function shineOf({ grid, arena }: Pick<Ground, "grid" | "arena">): Shine {
  const { houses, decks } = arena, kinds = new Set(houses.map((h) => h.target)).size;
  const on = new Map<number, number>(), pairs = new Set<string>();
  houses.forEach((h, i) => h.cells.forEach((c) => on.set(c, i)));
  // good neighbours stand three tiles apart at most
  houses.forEach((h, i) => h.cells.forEach((c) => {
    for (let n = 1; n <= 3; n++) for (const d of [n, -n, n * grid.w, -n * grid.w]) {
      const j = on.get(c + d);
      if (j !== undefined && j !== i && GOOD.some(([a, b]) => h.roles.includes(a) && houses[j].roles.includes(b))) pairs.add(`${i} ${j}`);
    }
  }));
  const marks = new Set(houses.filter((h) => h.roles.includes("landmark")).map((h) => h.target)).size;
  const count = decks.map((d) => houses.filter((h) => h.deck === d).length), all = count.reduce((s, n) => s + n, 0);
  const balance = all < 2 || decks.length < 2 ? 0 : -count.reduce((s, n) => s + (n ? n / all * Math.log(n / all) : 0), 0) / Math.log(decks.length) * Math.min(1, all / (2 * decks.length));
  const part = (says: string, share: number, most: number) => ({ says, had: Math.round(Math.max(0, Math.min(1, share)) * most), most });
  // (an arena thrown at random has half of it, three stars once in ten: the rest is for who builds with care)
  const parts = [
    part("Variété", (kinds - 8) / 8, 30), part("Bons voisins", pairs.size / 10, 25), part("Monuments", marks / 2, 20), part("Équilibre des decks", (balance - 0.85) / 0.15, 15),
    part("Décor", houses.filter((h) => h.roles.includes("decor")).length / 6, 10),
  ];
  const total = parts.reduce((s, p) => s + p.had, 0);
  return { total, stars: total >= 70 ? 3 : total >= 45 ? 2 : 1, factor: 1 + total / 100, parts };
}
