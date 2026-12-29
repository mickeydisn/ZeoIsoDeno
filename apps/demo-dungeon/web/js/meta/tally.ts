/**
 * One game while it is played: its three goals as they stand, its score, what is to be counted, and what is to be heard.
 * It only reads the rules of the six games. Pure.
 */
import type { Arena } from "../beasts/arena.ts";
import type { Role } from "../beasts/catalog.ts";
import { FAR, fieldTo, tileAt } from "../beasts/field.ts";
import { HERO_LIFE } from "../beasts/hero.ts";
import type { Blaze } from "../fire/blaze.ts";
import { aheadOf, type Round } from "../haul/round.ts";
import type { Parade } from "../feast/parade.ts";
import { PACE } from "../stealth/guards.ts";
import type { Watch } from "../stealth/watch.ts";
import type { Town } from "../town/town.ts";
import { type Counts, WORTH } from "./progress.ts";
import type { GameId } from "./places.ts";

/** `sure`: it is reached if the game is won as it stands; `lost`: it no longer can be. */
export interface Goal { says: string; now: string; state: "open" | "sure" | "lost" }
export type Sound = "hit" | "kill" | "boss" | "hurt" | "dodge" | "seal" | "loot" | "seen" | "splash" | "saved" | "blast";
/** The points of the two games that have none of their own. */
const FOE: Record<Role, number> = { hunter: 100, caster: 150, brute: 250, boss: 2000 }, SEAL = 400, DODGED = 100, HEALTH = 1000;
const TAKEN = 500, UNSEEN = 1500, ALIVE = 300;
/** Seconds within which time still gives points, and how many each. */
const QUICK = { dungeon: { small: 330, medium: 420, large: 520 }, points: 5 };
/** The numbers of the goals; seconds a dungeon may take. */
export const GOALS = { life: 0.5, dodges: 5, smashes: 4, stands: 0.88, row: 15, wave: 12, times: 5, quick: { small: 160, medium: 220, large: 280 }, line: { small: 14, medium: 18, large: 24 }, wishes: 3, kinds: 7, bonus: 15 };
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** What each game asks, before it begins; the third changes from a place to the next. */
const ASKED: Record<GameId, [string, string, string[]]> = {
  dungeon: ["Bats le boss", "Garde la moitié de ta vie", [`Réussis ${GOALS.dodges} esquives parfaites`, "Gagne avant la fin du temps", `Achève ${GOALS.smashes} monstres au coup chargé`]],
  mission: ["Prends tout et ressors", "Ne te fais jamais repérer", ["Bats le temps du lieu"]],
  fire: ["Éteins tous les feux", "Sauve tous ceux qui appellent", [`Garde ${Math.round(GOALS.stands * 100)} % du quartier debout`, `Éteins ${GOALS.row} flammes d’affilée`, `Noie ${GOALS.wave} flammes d’une grande vague`]],
  haul: ["Fais toutes les livraisons", "Jamais en retard", ["Finis avec de l’avance", `Monte les points à ×${GOALS.times}`]],
  feast: ["Réunis assez d’invités", "Ramène une longue file d’un coup", ["Trouve tous les timides cachés"]],
  // (the towns go age after age, family after family)
  town: ["Atteins les points demandés", "Finis sans aucun manque", [`Comble ${GOALS.wishes} vœux du conseil`, `Réunis ${GOALS.kinds} sortes de blocs`, `Atteins +${GOALS.bonus} % de bonus`, `Comble ${GOALS.wishes} vœux du conseil`, `Réunis ${GOALS.kinds} sortes de blocs`, `Comble ${GOALS.wishes} vœux du conseil`, `Atteins +${GOALS.bonus} % de bonus`]],
};
export const askedOf = (game: GameId, rank: number): [string, string, string] => { const [one, two, last] = ASKED[game]; return [one, two, last[rank % last.length]]; };

/** Seconds a mission may take: the way from thing to thing, and time to hide. */
export function parOf(w: Watch): number {
  const start = { x: w.hero!.x, y: w.hero!.y }, left = [...w.loot];
  let at: { x: number; y: number } = start, tiles = 0;
  while (left.length) {
    const field = fieldTo(w.grid, at.x, at.y), far = (l: { x: number; y: number }) => { const c = field[tileAt(w.grid, l.x, l.y)] ?? FAR; return c < FAR ? c / 10 : Math.hypot(l.x - at.x, l.y - at.y) * 1.4; };
    left.sort((a, b) => far(a) - far(b));
    tiles += far(left[0]), at = left.shift()!;
  }
  tiles += Math.hypot(at.x - start.x, at.y - start.y) * 1.3;
  return Math.ceil((tiles / PACE * 2.4 + w.loot.length * 8 + 15) / 5) * 5;
}

/** A goal that is a number to reach. */
const reach = (says: string, n: number, all: number, over: boolean): [string, string, Goal["state"]] => [says, `${Math.min(n, all)}/${all}`, n >= all ? "sure" : over ? "lost" : "open"];

export class Tally {
  score = 0;
  time = 0;
  goals: Goal[] = [];
  counts: Counts = {};
  sounds: Sound[] = [];
  /** Dodged at the last moment. */
  private dodges = 0;
  private from: number | null = null;
  private dead = new Set<number>();
  private seals = 0;
  private was = { struck: 0, n: 0, m: 0, k: 0 };
  private par = 0;
  private foes = 0;

  /** `rank`: of the place in its game. */
  constructor(private rank = 0) {}

  private set(...all: [string, string, Goal["state"]][]): void {
    this.goals = all.map(([says, now, state]) => ({ says, now, state }));
  }

  dungeon(a: Arena, size: keyof typeof QUICK["dungeon"]): void {
    const { hero, seals } = a, over = a.won || hero.dead, ask = askedOf("dungeon", this.rank), way = this.rank % 3;
    this.from ??= a.time;
    if (!over || !this.goals.length) this.time = a.time - this.from;
    if (a.evaded && !over) this.dodges++, this.sounds.push("dodge");
    if (hero.struck < this.was.struck) this.sounds.push("hurt");
    this.was.struck = hero.struck;
    // (a blow of this very moment; one that killed is told as such)
    const blows = a.hits.filter((h) => h.age === 0).length;
    let fell: "" | "kill" | "boss" = "";
    for (const b of a.beasts) {
      if (b.life > 0 || b.state !== "dead" || this.dead.has(b.id)) continue;
      this.dead.add(b.id);
      // all fall with the boss: only it was beaten
      if (a.won && b.role !== "boss") continue;
      this.foes += FOE[b.role], fell = b.role === "boss" ? "boss" : fell || "kill", this.counts.beasts = (this.counts.beasts ?? 0) + 1;
    }
    if (fell) this.sounds.push(fell);
    else if (blows) this.sounds.push("hit");
    const done = seals.filter((s) => s.done).length;
    if (done > this.seals) this.sounds.push("seal");
    this.seals = done;
    this.counts.dodges = this.dodges;
    const life = hero.life / HERO_LIFE;
    this.score = this.foes + done * SEAL + this.dodges * DODGED + (a.won ? Math.round(life * HEALTH) + Math.max(0, Math.round(QUICK.dungeon[size] - this.time)) * QUICK.points : 0);
    this.set([ask[0], done < seals.length ? `Sceaux ${done}/${seals.length}` : "", a.won ? "sure" : hero.dead ? "lost" : "open"], [ask[1], `${Math.round(life * 100)} %`, life >= GOALS.life ? "sure" : a.won || hero.dead ? "lost" : "open"], way === 1 ? [`Gagne en moins de ${clock(GOALS.quick[size])}`, clock(this.time), this.time <= GOALS.quick[size] ? "sure" : "lost"] : reach(ask[2], way ? a.smashed : this.dodges, way ? GOALS.smashes : GOALS.dodges, over));
  }

  mission(w: Watch): void {
    const got = w.loot.filter((l) => l.got >= 1).length, ask = askedOf("mission", this.rank);
    this.par ||= parOf(w), this.time = w.spent;
    if (got > this.was.n) this.sounds.push("loot"), this.counts.loot = (this.counts.loot ?? 0) + got - this.was.n;
    if (w.alarms > this.was.m) this.sounds.push("seen");
    this.was.n = got, this.was.m = w.alarms, this.counts.ghosts = w.won && !w.alarms ? 1 : 0;
    this.score = got * TAKEN + (w.won ? Math.max(0, UNSEEN - w.alarms * 500) + Math.max(0, w.hero?.lives ?? 0) * ALIVE + Math.max(0, Math.round(this.par - w.spent)) * 10 : 0);
    this.set([ask[0], `${got}/${w.loot.length}`, w.won ? "sure" : w.dead ? "lost" : "open"], [ask[1], w.alarms ? `Repéré ${w.alarms} fois` : "", w.alarms ? "lost" : "sure"], [`Finis en moins de ${clock(this.par)}`, clock(w.spent), w.spent <= this.par ? "sure" : "lost"]);
  }

  fire(b: Blaze): void {
    const safe = b.folk.filter((f) => f.state === "safe").length, called = b.folk.filter((f) => f.state !== "home").length, lost = b.folk.filter((f) => f.state === "lost").length, ask = askedOf("fire", this.rank), way = this.rank % 3, over = b.won || !!b.dead;
    this.time = b.time, this.score = b.score;
    if (b.doused > this.was.n) this.sounds.push("splash");
    if (safe > this.was.m) this.sounds.push("saved");
    if (b.flashes.some((f) => f.kind === "blast" && f.age === 0)) this.sounds.push("blast");
    if (b.hero && b.hero.lives < this.was.k) this.sounds.push("hurt");
    this.was.n = b.doused, this.was.m = safe, this.was.k = b.hero?.lives ?? 0;
    this.counts = { flames: b.doused, people: safe };
    const stands = b.kept >= GOALS.stands;
    this.set([ask[0], b.burning ? `${b.burning} en feu` : "", b.won ? "sure" : b.dead ? "lost" : "open"], [ask[1], `${safe}/${called}`, lost ? "lost" : safe === called ? "sure" : over ? "lost" : "open"], way ? reach(ask[2], way === 1 ? b.longest : b.drowned, way === 1 ? GOALS.row : GOALS.wave, over) : [ask[2], `${Math.floor(b.kept * 100)} %`, stands ? "sure" : "lost"]);
  }

  haul(r: Round): void {
    const ahead = aheadOf(r.level), ask = askedOf("haul", this.rank);
    this.time = r.time, this.score = r.score, this.counts = { parcels: r.done };
    this.set([ask[0], `${r.done}/${r.count.goal}`, r.won ? "sure" : r.lost ? "lost" : "open"], [ask[1], r.slow ? `${r.slow} en retard` : "", r.slow ? "lost" : "sure"], this.rank % 2 ? reach(ask[2], Math.min(r.longest, GOALS.times), GOALS.times, r.won || r.lost) : [`Finis avec ${ahead} s d’avance`, `${Math.max(0, Math.ceil(r.clock))} s`, r.clock >= ahead ? "sure" : r.won || r.lost ? "lost" : "open"]);
  }

  feast(p: Parade): void {
    const ask = askedOf("feast", this.rank), line = GOALS.line[p.made.size];
    this.time = p.time, this.score = p.score, this.counts = { guests: p.guests };
    this.set([`Réunis ${p.goal} invités`, `${p.guests}/${p.goal}`, p.guests >= p.goal ? "sure" : p.over ? "lost" : "open"], reach(`Ramène ${line} personnes d’un coup`, p.biggest, line, p.over), reach(ask[2], p.found, p.nooks.length, p.over));
  }

  town(t: Town, time: number): void {
    const { now: s, over } = t, ask = askedOf("town", this.rank), way = this.rank % 7, k = WORTH[t.level], shown = (n: number) => Math.round(n * k).toLocaleString("fr-FR");
    this.time = time, this.score = s.score, this.counts = { wishes: t.wishes };
    const third = way === 1 || way === 4 ? reach(ask[2], s.kinds, GOALS.kinds, over) : way === 2 || way === 6 ? [ask[2], `+${s.bonus} %`, s.bonus >= GOALS.bonus ? "sure" : over ? "lost" : "open"] as [string, string, Goal["state"]] : reach(ask[2], t.wishes, GOALS.wishes, over);
    this.set([`Atteins ${shown(t.wants)} points`, shown(s.score), s.score >= t.wants ? "sure" : over ? "lost" : "open"], [ask[1], s.lack ? `−${s.lack} %` : "", s.lack ? over ? "lost" : "open" : "sure"], third);
  }
}
