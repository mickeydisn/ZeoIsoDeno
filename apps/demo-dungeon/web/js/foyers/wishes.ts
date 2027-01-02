/**
 * « Les Foyers », what each building asks of the train as it goes by (an « exigence »): a speed, a push, a height or a figure,
 * within so many tiles of it. Which one comes from the deck the building is of: its kind of game gives the sort, its age how
 * hard it is; the seed of the town how far it looks. Measured by the test ride of « La Fonderie ». Pure.
 */
import { DECKS } from "../decks/decks.ts";
import type { ActionId, DeckId } from "../decks/types.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { UP } from "../foundry/shape.ts";
import { rated } from "../foundry/ride.ts";
import { KMH, METRES } from "../foundry/speed.ts";
import { type Dir, type Make, spanOf } from "../foundry/types.ts";
import { stepOf } from "../foundry/ground.ts";
import { type Errand, isFigure, trainOf } from "./loop.ts";
import { chance, free, type Kind, near, type Town } from "./town.ts";

/** The rails stand so many levels over their ground. */
const RAIL = UP / LEVEL_Z;
/** What is looked at: speed (slow, fast), push to the side (soft, tight), weight (light, float), height (high, low), figures (calm, or this one). */
export type Ask = "slow" | "fast" | "soft" | "tight" | "light" | "float" | "high" | "low" | "calm" | "loop" | "twist" | "hill" | "jump" | "dive";
interface Sort {
  sign: string;
  /** What it asks at age 1, and at age 7. */
  easy: number;
  hard: number;
  /** most: nowhere in the zone more than that; least: somewhere in it that much at least. */
  way: "most" | "least";
  /** The order (from 0) from which one has the pieces for it. */
  from: number;
  says(n: number): string;
  /** A number of it, as it is read. */
  reads(n: number): string;
  /** How to get it. */
  tip: string;
  /** The figures that do. */
  makes?: readonly Make[];
}
const dec = (n: number) => n.toFixed(1).replace(".", ","), kmh = (n: number) => `${Math.round(n * KMH)} km/h`, gs = (n: number) => `${dec(n)} G`, metres = (n: number) => `${Math.round(n * METRES)} m`;
const figure = (sign: string, name: string, from: number, tip: string, ...makes: Make[]): Sort => ({ sign, easy: 1, hard: 1, way: "least", from, makes, tip, says: () => name, reads: (n) => n ? "fait" : "absent" });
export const SORTS: Record<Ask, Sort> = {
  slow: { sign: "🐢", easy: 3.5, hard: 2.5, way: "most", from: 0, says: (n) => `${kmh(n)} au plus`, reads: kmh, tip: "Un Quai ou une montée juste avant" },
  fast: { sign: "⚡", easy: 4.5, hard: 7, way: "least", from: 1, says: (n) => `${kmh(n)} au moins`, reads: kmh, tip: "Une chute ou un lanceur juste avant" },
  soft: { sign: "🥛", easy: 2.5, hard: 1.5, way: "most", from: 0, says: (n) => `${gs(n)} de côté au plus`, reads: gs, tip: "Tout droit, ou lentement dans les virages" },
  tight: { sign: "🌪️", easy: 1.5, hard: 2.8, way: "least", from: 1, says: (n) => `${gs(n)} de côté au moins`, reads: gs, tip: "Un virage pris vite" },
  light: { sign: "🪶", easy: 3, hard: 2, way: "most", from: 0, says: (n) => `${gs(n)} de poids au plus`, reads: gs, tip: "À plat : pas de creux pris vite" },
  float: { sign: "🎈", easy: 0.5, hard: 0.1, way: "least", from: 1, says: (n) => `tomber à ${gs(n)} de poids`, reads: gs, tip: "Une bosse ou un haut de chute pris vite" },
  high: { sign: "🦅", easy: 4, hard: 8, way: "least", from: 0, says: (n) => `passer à ${metres(n)} de haut`, reads: metres, tip: "Monte à la chaîne avant d’arriver" },
  low: { sign: "🦔", easy: 2, hard: 1, way: "most", from: 0, says: (n) => `rester à ${metres(n)} du sol au plus`, reads: metres, tip: "Redescends avant d’arriver" },
  calm: { sign: "🤫", easy: 0, hard: 0, way: "most", from: 0, says: () => "aucune figure", reads: (n) => `${n} figure${n > 1 ? "s" : ""}`, tip: "Garde les figures pour plus loin" },
  hill: figure("🐫", "une bosse", 1, "Pose une Bosse dans la zone", "hill"),
  dive: figure("🪂", "une grande pente", 2, "Pose-la dans la zone", "dive", "slide"),
  twist: figure("🌀", "une vrille", 3, "Pose une Vrille dans la zone", "twist"),
  jump: figure("🦘", "un trampoline", 3, "Pose un Trampoline dans la zone", "jump"),
  loop: figure("➰", "un looping", 4, "Pose un Looping dans la zone : il faut arriver vite", "loop", "bigloop"),
};
/** What the buildings of a deck like, by what one does with it: the first is most its own. */
const LIKES: Record<ActionId, readonly Ask[]> = {
  dungeon: ["twist", "low", "tight", "calm"],
  mission: ["jump", "high", "fast", "light"],
  fire: ["fast", "dive", "high", "slow"],
  haul: ["hill", "soft", "slow", "low"],
  feast: ["loop", "float", "tight", "slow"],
};
/** Else, what suits the building; and what it never asks for. */
const SUITS: Record<Kind, readonly Ask[]> = { maison: ["slow", "calm", "soft"], cantine: ["soft", "low", "slow"], etude: ["light", "calm", "high", "soft"], champ: ["fast", "low", "high"] };
const NEVER: Partial<Record<Kind, readonly Ask[]>> = {
  // (the vials that are brought there break on a figure: and without one, nothing is fast)
  etude: ["fast", "tight", "float", "hill", "dive", "twist", "jump", "loop"],
};

export interface Wish { stop: number; /** The order (from 0) it comes with. */ day: number; ask: Ask; n: number; /** Tiles round the building. */ reach: number; deck?: DeckId; /** In the words of the player. */ says: string; sign: string; tip: string }

/** What the buildings of this town ask for, each from the order that first goes there. */
export function wishesOf(t: Town, errands: readonly Errand[], decks: readonly DeckId[], seed: number): Wish[] {
  const R = chance(seed * 31 + 17), had = new Map<Ask, number>(), list: Wish[] = [];
  const days = t.stops.map((_, i) => Math.min(...errands.filter((e) => e.from === i || e.to === i).map((e) => e.day)));
  for (const stop of t.stops.map((_, i) => i).filter((i) => days[i] < Infinity).sort((a, b) => days[a] - days[b] || a - b)) {
    const { kind, cells, deck: own } = t.stops[stop], day = days[stop], deck = own ?? decks[stop % (decks.length || 1)], of = deck && DECKS[deck];
    const reach = 2 + Math.floor(R() * 3), hard = of ? (Math.max(1, Math.min(7, of.age)) - 1) / 6 : 0;
    const may = (a: Ask) => SORTS[a].from <= day && !NEVER[kind]?.includes(a) && (!SORTS[a].makes || SORTS[a].makes.some((m) => holds(t, cells, reach, m)));
    // (first what its deck likes, then what suits it; and as few alike in a town as can be)
    const all = [...new Set([...(of ? LIKES[of.game] : []), ...SUITS[kind]])].filter(may);
    const ask = all.map((a, i) => ({ a, s: (had.get(a) ?? 0) * 10 + i + R() * 2 })).sort((a, b) => a.s - b.s)[0]?.a;
    if (!ask) continue;
    had.set(ask, (had.get(ask) ?? 0) + 1);
    const { easy, hard: top, says, sign, tip } = SORTS[ask], round = ask === "high" || ask === "low" ? 1 : 10, n = Math.round((easy + (top - easy) * hard) * round) / round;
    list.push({ stop, day, ask, n, reach, deck, says: says(n), sign, tip });
  }
  return list;
}
/** Whether there is room in the zone to lay this figure straight, and to come to it. */
function holds(t: Town, cells: readonly number[], reach: number, make: Make): boolean {
  const { grid } = t.plant;
  for (let c = 0; c < grid.w * grid.h; c++) {
    if (!free(t, c) || !cells.some((d) => near(grid, c, d) <= reach)) continue;
    for (const d of [0, 1, 2, 3] as Dir[]) {
      let at = stepOf(grid, c, (d + 2) % 4 as Dir), ok = at >= 0 && free(t, at);
      at = c;
      for (let i = 0; ok && i <= spanOf(make); i++) ok = at >= 0 && free(t, at) && grid.level[at] <= grid.level[c], at = at < 0 ? -1 : stepOf(grid, at, d);
      if (ok) return true;
    }
  }
  return false;
}

/** How a wish stands. `ok` undefined: the train does not go by yet. */
export interface Met { wish: Wish; ok?: boolean; /** What was measured, as it is read. */ now: string; /** The last piece of the track in the zone. */ k: number }
/** What the train gives each building as it goes by, on the track as it lies. */
export function metBy(t: Town, wishes: readonly Wish[]): Met[] {
  const k = trainOf(t), none = (wish: Wish): Met => ({ wish, now: "", k: -1 });
  if (!k || k.path.length < 2) return wishes.map(none);
  const { grid } = t.plant, ride = rated(t.plant, k), { at } = ride.line, far = ride.line.stops?.i ?? Infinity;
  return wishes.map((wish) => {
    const { cells } = t.stops[wish.stop], sort = SORTS[wish.ask], foot = Math.max(...cells.map((c) => grid.level[c]));
    let got: number | undefined, last = -1, by = false;
    const pieces = new Set<number>();
    ride.felt.forEach((f, i) => {
      if (i >= far) return;
      const x = Math.floor(at[i][0] - grid.x), y = Math.floor(at[i][1] - grid.y);
      if (!cells.some((c) => Math.max(Math.abs(c % grid.w - x), Math.abs(Math.floor(c / grid.w) - y)) <= wish.reach)) return;
      // (an attraction cannot be mended: it may please, never spoil)
      by = true;
      if (sort.way === "most" && k.path[f.k].fixed !== undefined) return;
      last = f.k, pieces.add(f.k);
      const n = wish.ask === "slow" || wish.ask === "fast" ? f.v : wish.ask === "soft" || wish.ask === "tight" ? Math.abs(f.side)
        : wish.ask === "light" || wish.ask === "float" ? f.down : wish.ask === "high" ? f.z - RAIL - foot : f.z - RAIL - (grid.level[y * grid.w + x] ?? 0);
      got = got === undefined ? n : wish.ask === "float" ? Math.min(got, n) : Math.max(got, n);
    });
    if (!by) return none(wish);
    if (sort.makes || wish.ask === "calm") got = [...pieces].filter((i) => sort.makes ? sort.makes.includes(k.path[i].make) : isFigure(k.path[i].make)).length;
    // (only an attraction goes by: nothing of one's own to blame)
    got ??= wish.n;
    const ok = sort.way === "most" || wish.ask === "float" ? got <= wish.n + 0.05 : got >= wish.n - 0.05;
    return { wish, ok, now: sort.reads(Math.max(0, got)), k: last };
  });
}
/** How many of those asked for up to an order are met. */
export const gladOf = (met: readonly Met[], day: number): number => met.filter((m) => m.wish.day <= day && m.ok).length;
/** How many an order wants: one may always be left out, past the first orders. */
export const wantedOf = (wishes: readonly Wish[], day: number): number => {
  const n = wishes.filter((w) => w.day <= day).length;
  return n && Math.max(1, n - 1);
};
