/**
 * The seals that hold the boss, each broken in its own way: a camp to clear, an altar to hold while waves come at it, an
 * elite to bring down, a light to run after before it goes out. Each dungeon has its own (`seals` in catalog.ts), a larger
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
    } else if (Math.hypot(prey.x - s.x, prey.y - s.y) < ALTAR.reach) {
      if (s.waves < WAVES.length && s.share >= s.waves / WAVES.length) call(w, s);
      s.share = Math.min(1, s.share + dt / ALTAR.seconds);
    }
    if (s.share >= 1) broken(w, s);
  }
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
