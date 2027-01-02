/** Where all stands at the first second, read from what the blocks do (ARENAS.md 3): nothing is thrown over the map. Pure. */
import { middle, tileAt } from "../beasts/field.ts";
import type { Role } from "../beasts/catalog.ts";
import { type Block, effect, type Grand, type Spot, stands } from "./ground.ts";
import { FOLK } from "../beasts/catalog.ts";
import { BEAST_NAMES } from "../docs/book.ts";

/** Tiles from the gate no monster is put. */
const QUIET = 7;

export interface At extends Spot { block: Block }
export interface Nest extends At { roles: Role[] }
export interface Plan {
  nests: Nest[];
  boss: At | null;
  guards: At[];
  /** The look-outs. */
  outs: At[];
  loot: At[];
  homes: (At & { lives: number })[];
  nooks: At[];
  /** Where the guests of a home hide while monsters are near it, one for each home. */
  shelters: Spot[];
  /** The blocks that work, and those that keep. */
  makers: At[];
  keeps: At[];
  /** The fires to come: when, and the block. */
  fires: (At & { when: number })[];
  water: At[];
  heals: At[];
  helps: (At & { what: string })[];
  lamps: At[];
  /** Where the great vault stands, in an arena with no Donjon (vault.ts). */
  vault: At | null;
}

/** The open tiles about a place, the nearest first. */
export function about(g: Grand, at: Spot, far = 4): Spot[] {
  const grid = g.made.grid, out: Spot[] = [];
  for (let dx = -far; dx <= far; dx++) for (let dy = -far; dy <= far; dy++) {
    const i = tileAt(grid, at.x + dx, at.y + dy);
    if (i >= 0 && g.inside.has(i)) out.push(middle(grid, i));
  }
  return out.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
}

/** How many of the tiles before it, toward the one who looks, are built: they hide what lies there. */
export const hides = ({ made: { grid } }: Grand, p: Spot): number => [1, 2, 3, 4, 5].filter((k) => [0, 1].some((o) => grid.solid[tileAt(grid, p.x - k - o, p.y - k)])).length;

/** So many of them, the richest first, then each as far as it can be from those taken. */
export function spread<T extends { block: Block; n: number }>(all: T[], most: number, rng: () => number): T[] {
  const rest = all.map((t) => ({ t, r: t.n + rng() })).sort((a, b) => b.r - a.r).map((o) => o.t), out = rest.splice(0, 1);
  while (out.length < most && rest.length) {
    const far = (t: T) => Math.min(...out.map((o) => Math.hypot(o.block.mid.x - t.block.mid.x, o.block.mid.y - t.block.mid.y)));
    const best = rest.reduce((a, b) => far(b) > far(a) ? b : a);
    out.push(...rest.splice(rest.indexOf(best), 1));
  }
  return out;
}

/** `night`: its seconds. */
export function planOf(g: Grand, night: number, rng: () => number): Plan {
  const LIMITS = g.limits, { start } = g.made, far = (p: Spot) => Math.hypot(p.x - start.x, p.y - start.y);
  const having = (id: Parameters<typeof effect>[1]) => g.blocks.flatMap((block) => {
    const e = effect(block, id);
    return e ? [{ block, n: e.n, what: e.what, x: block.door.x, y: block.door.y }] : [];
  });
  const beside = (block: Block, k: number): Spot => {
    const all = about(g, block.door, 2);
    return all[Math.min(all.length - 1, k)] ?? block.door;
  };
  const runs = g.decks;

  const spawns = having("spawn").filter((s) => far(s) > QUIET), folk = FOLK[g.dungeon.id];
  // (the small ones are always there; the breakers and the throwers come if the building that carries them stands)
  const turn = (["hunter", "brute", "hunter", "caster"] as const).filter((r) => r === "hunter" || stands(g, BEAST_NAMES[folk[r].species] ?? folk[r].species)) as Role[];
  let k = 0;
  const nests = !runs.dungeon ? [] : spread(spawns.length ? spawns : having("spawn"), LIMITS.nests, rng).map(({ block, n, what }): Nest => {
    const many = Math.max(1, Math.min(LIMITS.perNest, n));
    return { block, ...block.door, roles: Array.from({ length: many }, () => (what as Role | undefined) ?? turn[k++ % turn.length]) };
  });
  // (no landmark for it: at the farthest place monsters come from)
  const lairs = having("boss"), lair = runs.dungeon ? (lairs.length ? lairs : spawns.length ? spawns : having("spawn")).sort((a, b) => far(b) - far(a))[0] : undefined;

  const guards: At[] = [];
  if (runs.mission) for (const { block, n } of spread(having("guard"), LIMITS.guards, rng)) {
    for (let i = 0; i < Math.min(n, LIMITS.post) && guards.length < LIMITS.guards; i++) guards.push({ block, ...beside(block, 1 + i * 6) });
  }
  const posts = having("guard").filter((s) => far(s) > QUIET), outs: At[] = !runs.mission ? [] : spread(posts, LIMITS.outs, rng).map(({ block }) => ({ block, ...beside(block, 9) }));
  const loot: At[] = !runs.mission ? [] : spread(having("loot"), LIMITS.loot, rng).map(({ block }) => ({ block, ...beside(block, 2) }));

  const homes: Plan["homes"] = [], nooks: At[] = [], shelters: Spot[] = [];
  if (runs.feast) {
    let all = 0;
    for (const { block, n } of having("guests").map((h) => ({ h, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.h)) {
      // (a surprise: half the guests of each home, round up)
      const lives = Math.min(g.thrown ? Math.ceil(n / 2) : n, LIMITS.sleep, LIMITS.guests - all);
      if (lives > 0) homes.push({ block, ...block.door, lives }), all += lives;
    }
    for (const { block, n } of spread(having("hides"), LIMITS.hides, rng)) {
      // (the farthest tiles from the door among those about the block)
      for (let i = 0; i < n && nooks.length < LIMITS.hides; i++) nooks.push({ block, ...beside(block, 9 + i * 4) });
    }
    // in fear, they hide at the nearest block to hide by, else behind their home
    const hides = having("hides");
    for (const home of homes) {
      const d = (p: Spot) => Math.hypot(p.x - home.x, p.y - home.y), by = hides.filter((h) => d(h) < 12).sort((a, b) => d(a) - d(b))[0];
      shelters.push(by ? beside(by.block, 6) : about(g, { x: 2 * home.block.mid.x - home.x, y: 2 * home.block.mid.y - home.y }, 4)[0] ?? home);
    }
  }

  const makers: At[] = !runs.haul ? [] : spread(having("makes"), LIMITS.orders, rng).map(({ block }) => ({ block, ...block.door }));
  const keeps: At[] = !runs.haul ? [] : having("keeps").map(({ block }) => ({ block, ...block.door }));

  // the more sparks a block has, the sooner it burns
  const sparks = !runs.fire ? [] : spread(having("spark").filter((s) => s.block.top > 0.5), LIMITS.burns, rng).sort((a, b) => b.n - a.n);
  const fires = sparks.map(({ block, n }, i) => ({ block, ...block.mid, when: Math.round(12 / Math.max(1, n) + 8 + i * night * 0.85 / sparks.length) }));

  const of = (id: "water" | "heals" | "helps") => having(id).map(({ block, what }) => ({ block, ...block.door, what: what ?? "" }));
  const lamps: At[] = [];
  if (runs.mission) for (const block of [...guards.map((p) => p.block), ...g.blocks]) {
    if (lamps.length >= 7) break;
    const p = beside(block, 1);
    if (lamps.every((l) => Math.hypot(l.x - p.x, l.y - p.y) > 5)) lamps.push({ block, ...p });
  }
  // the vault: far from the gate, at a block that keeps or has something great, where there is room about it
  const roomy = (b: Block) => about(g, b.door, 3).length, rich = [...having("helps"), ...having("loot"), ...having("keeps")].map((o) => o.block), taken = [...guards, ...outs, ...loot, ...having("water")];
  const safes = runs.dungeon ? [] : (rich.length ? rich : g.blocks).toSorted((a, b) => far(b.door) + Math.min(20, roomy(b)) - far(a.door) - Math.min(20, roomy(a)));
  const free = safes.length ? about(g, safes[0].door, 6).filter((p) => taken.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > 2.2)) : [];
  const round = (p: Spot) => about(g, p, 2).length - 4 * hides(g, p) - Math.hypot(p.x - safes[0].door.x, p.y - safes[0].door.y);
  const vault = safes.length ? { block: safes[0], ...(free.toSorted((a, b) => round(b) - round(a))[0] ?? safes[0].door) } : null;
  return { nests, boss: lair ? { block: lair.block, ...lair.block.door } : null, guards, outs, loot, homes, nooks, shelters, makers, keeps, fires, water: of("water"), heals: of("heals"), helps: of("helps"), lamps, vault };
}
