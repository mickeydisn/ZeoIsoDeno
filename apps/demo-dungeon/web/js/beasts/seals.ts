/**
 * The seals that hold the boss, each broken in its own way: a camp to clear, an altar to hold while waves come at it, an
 * elite to bring down, a light to run after before it goes out, braziers to light all at once with charged blows, a load to
 * carry to its place (no dodge meanwhile, and a blow makes it fall). Each dungeon has its own (`seals` in catalog.ts), a larger
 * one more camps. The last one lets the boss out; when it falls the dungeon is won. Pure.
 */
import type { Arena, Beast, Spot } from "./arena.ts";
import type { Role, SealKind } from "./catalog.ts";
import { fieldTo, wayLeft } from "./field.ts";
import { landing } from "./tools.ts";

export interface Seal extends Spot {
  kind: SealKind;
  z: number;
  done: boolean;
  /** How much of it is done, 0 to 1; the waves that came, or the lights reached. */
  share: number;
  waves: number;
  /** Of a camp: its group. */
  group: number;
  /** Of a light: where it goes, seconds from the one before to each, seconds left. */
  spots: { x: number; y: number; z: number; time: number }[];
  left: number;
  /** Where it was first. */
  first: Spot & { z: number };
}
/** Tiles about the altar one holds it from, and for how many seconds in all. */
export const ALTAR = { reach: 3, seconds: 16 };
/** Who comes to the altar, wave after wave, evenly over that time. */
export const WAVES: Role[][] = [["hunter", "hunter"], ["hunter", "caster"], ["brute", "hunter"]];
/** The light: how many places it goes to, tiles between two; how much more time than one who runs straight, and seconds more; tiles it is reached from. */
export const RUN = { places: 4, apart: 9, times: 1.9, more: 1.6, reach: 1.4 };
const PACE = 7.14;
/** The groups of the camps, in the order they are asked for, the others in larger dungeons; that of the elite (GROUPS in catalog.ts), and the first of the waves. */
const CAMPS = [1, 3], MORE = [5, 8], ELITE = 2, FIRST = 100;
/** The braziers: how many, tiles about their middle, seconds one stays lit, how near a charged blow lights one. */
export const TORCHES = { many: 3, around: 3.5, lit: 14, reach: 1.9 };
/** The load: tiles it is taken from and set down from, seconds before it can be taken again once it fell. */
export const LOAD = { take: 1.4, put: 1.8, rest: 1.2 };
/** Tiles from the altar a wave comes at; the life a broken seal gives. */
const FROM = 5, GIVES = 30;

const eliteOf = (w: Arena): Beast | undefined => w.beasts.find((b) => b.size > 1);

/** `camps`: where each group lives, by its number. */
export function placeSeals(w: Arena, camps: readonly Spot[], altar: Spot, run: readonly Spot[]): Seal[] {
  const elite = w.beasts.find((b) => b.group === ELITE && b.role === "brute");
  if (!elite) return [];
  const seal = (kind: SealKind, { x, y }: Spot, group = 0): Seal => {
    const first = { x, y, z: w.ground(x, y) };
    return { kind, ...first, first, done: false, share: 0, waves: 0, group, spots: [], left: 0 };
  };
  let n = 0;
  const all = w.folk.seals.map((kind): Seal => {
    if (kind === "camp") return seal(kind, camps[CAMPS[n]], CAMPS[n++]);
    if (kind === "elite") return w.crown(elite), seal(kind, elite);
    if (kind === "torches") {
      const spots = Array.from({ length: TORCHES.many }, (_, k) => {
        const a = k / TORCHES.many * 6.283, at = landing(w, { x: altar.x + Math.cos(a) * TORCHES.around, y: altar.y + Math.sin(a) * TORCHES.around }, 0.4) ?? altar;
        return { x: at.x, y: at.y, z: w.ground(at.x, at.y), time: 0 };
      });
      return { ...seal(kind, spots[0]), spots };
    }
    // (from a far place of the light to the altar)
    if (kind === "load") {
      const off = (p: Spot) => Math.hypot(p.x - altar.x, p.y - altar.y), from = run.reduce((a, b) => off(b) > off(a) ? b : a, run[0] ?? altar);
      return { ...seal(kind, from), spots: [{ x: altar.x, y: altar.y, z: w.ground(altar.x, altar.y), time: 0 }] };
    }
    if (kind === "altar") return WAVES.forEach((roles, n) => roles.forEach((role) => w.addWave(role, altar, FIRST + n))), seal(kind, altar);
    const spots = run.map((p, k) => ({ x: p.x, y: p.y, z: w.ground(p.x, p.y), time: k ? wayLeft(w.grid, fieldTo(w.grid, p.x, p.y), run[k - 1].x, run[k - 1].y) / PACE * RUN.times + RUN.more : 0 }));
    return { ...seal(kind, run[0]), spots };
  });
  return [...all, ...MORE.filter((g) => camps[g]).map((g) => seal("camp", camps[g], g))];
}

export function watchSeals(w: Arena, dt: number): void {
  const prey = w.prey!;
  for (const s of w.seals) {
    if (s.done) continue;
    if (s.kind === "camp") {
      const all = w.beasts.filter((b) => b.group === s.group);
      s.share = all.filter((b) => b.life <= 0).length / all.length;
    } else if (s.kind === "elite") {
      const b = eliteOf(w)!;
      s.x = b.x, s.y = b.y, s.z = b.z, s.share = 1 - b.life / b.whole;
    } else if (s.kind === "run") {
      const near = Math.hypot(prey.x - s.x, prey.y - s.y) < RUN.reach;
      if (near) {
        const next = s.spots[++s.waves];
        s.share = s.waves / s.spots.length, w.puff(s, s.z + 0.6, 24, 4, true, GOLD);
        if (next) s.x = next.x, s.y = next.y, s.z = next.z, s.left = next.time / w.haste;
      } else if (s.waves && (s.left -= dt) <= 0) s.share = s.waves = 0, Object.assign(s, s.first);
    } else if (s.kind === "torches") {
      for (const t of s.spots) t.time = Math.max(0, t.time - dt);
      s.share = s.spots.filter((t) => t.time > 0).length / s.spots.length;
      const dark = s.spots.find((t) => t.time <= 0);
      if (dark) s.x = dark.x, s.y = dark.y, s.z = dark.z;
    } else if (s.kind === "load") {
      carry(w, s, dt);
    } else if (Math.hypot(prey.x - s.x, prey.y - s.y) < ALTAR.reach) {
      if (s.waves < WAVES.length && s.share >= s.waves / WAVES.length) call(w, s);
      s.share = Math.min(1, s.share + dt / ALTAR.seconds);
    }
    if (s.share >= 1) broken(w, s);
  }
}

/** A charged blow landed there: the braziers about it catch. */
export function kindle(w: Arena, at: Spot): void {
  for (const s of w.seals) {
    if (s.done || s.kind !== "torches") continue;
    for (const t of s.spots) if (Math.hypot(at.x - t.x, at.y - t.y) < TORCHES.reach) t.time = TORCHES.lit, w.puff(t, t.z + 1, 20, 3, true, GOLD);
  }
}

/** `waves` is 1 while it is carried: its place is then where it goes. `left`: seconds before it can be taken. */
function carry(w: Arena, s: Seal, dt: number): void {
  const prey = w.prey!, [to] = s.spots;
  s.left = Math.max(0, s.left - dt);
  if (!s.waves) {
    if (!s.left && Math.hypot(prey.x - s.x, prey.y - s.y) < LOAD.take) s.waves = 1, s.share = 0.5, w.hero.carrying = true, s.x = to.x, s.y = to.y, s.z = to.z, w.puff(prey, prey.z + 1, 24, 4, true, GOLD);
  } else if (!w.hero.carrying) {
    // struck: it falls where one stands
    s.waves = s.share = 0, s.left = LOAD.rest, s.x = prey.x, s.y = prey.y, s.z = prey.z;
  } else if (Math.hypot(prey.x - to.x, prey.y - to.y) < LOAD.put) s.share = 1, w.hero.carrying = false;
}

/** The next wave, round the altar. */
function call(w: Arena, s: Seal): void {
  const group = FIRST + s.waves++, turn = w.rng() * 6.283, all = w.beasts.filter((b) => b.group === group);
  all.forEach((b, i) => {
    const a = turn + i / all.length * 6.283, to = landing(w, { x: s.x + Math.cos(a) * FROM, y: s.y + Math.sin(a) * FROM }, b.half) ?? s;
    Object.assign(b, { x: to.x, y: to.y, z: w.ground(to.x, to.y), lift: 0, state: "alert", clock: -0.15 * i });
    w.puff(b, b.z + 0.5, 22, 3, true), w.say(b, 0);
  });
}

function broken(w: Arena, s: Seal): void {
  s.done = true;
  w.puff(s, s.z + 0.8, 40, 5, true, GOLD), w.hero.heal(GIVES);
  if (w.seals.some((o) => !o.done)) return;
  for (const b of w.beasts) if (b.shut) b.shut = false, b.cool = 1, w.puff(b, b.z + 0.8, 60, 5, true, GOLD);
}
export const GOLD = "#ffe14d";
