/** What the player is in a fight: its life, its blow, the boosts it carries. Numbers of the fight are here and in LIFE. Pure. */
import type { Arm, Boost } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import type { Folk, Role, WardId } from "./catalog.ts";

export type Level = "easy" | "normal" | "hard";
/** What a level of difficulty changes: the life of the beasts, the harm they do, how soon they strike again. */
export const LEVELS: Record<Level, { name: string; life: number; harm: number; haste: number }> = {
  easy: { name: "Facile", life: 0.7, harm: 0.35, haste: 0.8 },
  normal: { name: "Normal", life: 1, harm: 0.75, haste: 1 },
  hard: { name: "Difficile", life: 1.15, harm: 0.85, haste: 1.2 },
};
/** The life of each beast, at the normal level; a blow of the player takes HIT. */
export const LIFE: Record<Role, number> = { hunter: 30, brute: 70, caster: 40, boss: 620 };
export const HERO_LIFE = 100, HIT = 10;
/** Its weapons: the sword it always has; the others are found, two in each dungeon (catalog.ts), and held for a while. */
export type Weapon = "sword" | Arm;
export interface Blow {
  /** Seconds of a blow, when in it it lands; tiles it reaches; what it takes from a life. */
  long: number;
  lands: number;
  reach: number;
  harm: number;
  /** A part of a turn (radians), all a line of so many tiles, something thrown, a bomb, a lightning from one to the next. */
  shape: { open: number } | { wide: number } | { throws: number; speed: number; fan?: number; back?: boolean } | { blast: number } | { links: number };
  /** The animation of the rigger, and how long the stick in it is (0: none). */
  pose: string;
  stick: number;
  /** Seconds it stuns a beast that is not a boss, or slows any; what it gives back of life; a shield does not stop it. */
  stuns?: number;
  slows?: number;
  drains?: number;
  breaks?: boolean;
  /** Each third blow in a row is so many times harder. */
  combo?: number;
  /** What burns on after the blow; seconds embers stay where it fell, that burn who stands there. */
  burns?: number;
  embers?: number;
  /** The share of its harm that jumps to one neighbour. */
  jumps?: number;
  /** It sends back the shots it strikes; tiles it throws a beast back. */
  parries?: boolean;
  pushes?: number;
}
export const WEAPONS: Record<Weapon, Blow> = {
  sword: { long: 0.38, lands: 0.13, reach: 1.7, harm: HIT, shape: { open: 2.4 }, pose: "Attack horizontal", stick: 1 },
  // through all that stands in its line
  lance: { long: 0.5, lands: 0.18, reach: 6, harm: 14, shape: { wide: 1.1 }, pose: "Jab", stick: 2 },
  staff: { long: 0.34, lands: 0.1, reach: 11, harm: 9, shape: { throws: 1, speed: 15 }, pose: "Cast", stick: 1 },
  // slow, all round, and what it strikes sees stars
  hammer: { long: 0.72, lands: 0.3, reach: 2.4, harm: 21, shape: { open: 7 }, pose: "Attack vertical", stick: 1.5, stuns: 0.9, breaks: true },
  // goes through, and comes back through
  boomerang: { long: 0.62, lands: 0.16, reach: 7, harm: 9, shape: { throws: 1, speed: 13, back: true }, pose: "Throw", stick: 0 },
  fan: { long: 0.44, lands: 0.14, reach: 6, harm: 5, shape: { throws: 5, speed: 14, fan: 0.8 }, pose: "Throw", stick: 0 },
  // quick and close; it gives life back
  dagger: { long: 0.2, lands: 0.07, reach: 1.6, harm: 6.5, shape: { open: 1.6 }, pose: "Jab", stick: 0.5, drains: 0.6 },
  chain: { long: 0.46, lands: 0.16, reach: 6.5, harm: 10, shape: { links: 3 }, pose: "Cast", stick: 1 },
  bomb: { long: 0.75, lands: 0.22, reach: 7, harm: 21, shape: { blast: 1.9 }, pose: "Throw", stick: 0, breaks: true },
  frost: { long: 0.26, lands: 0.08, reach: 9, harm: 6, shape: { throws: 1, speed: 16 }, pose: "Aim", stick: 1, slows: 1.6 },
};
/** What one holds in that dungeon: its own blade for the sword, and the arms in the form they have there. */
export const armory = (folk: Folk): Record<Weapon, Blow> => ({
  ...WEAPONS, sword: folk.blade,
  ...Object.fromEntries(Object.entries(folk.forms ?? {}).map(([arm, form]) => [arm, { ...WEAPONS[arm as Arm], ...form }])),
});
export const ARMS = Object.keys(WEAPONS).filter((w) => w !== "sword") as Arm[];
const each = (seconds: number) => Object.fromEntries(ARMS.map((a) => [a, seconds])) as Record<Arm, number>;
/** Seconds a boost lasts, what it does; life is given at once. */
export const BOOST_TIME: Record<Boost, number> = { speed: 12, damage: 12, armor: 15, life: 0, ...each(15) };
export const FASTER = 1.35, STRONGER = 2, TOUGHER = 0.5, CARE = 50, CARRIES = 0.8;
/**
 * What the "armor" boost does, ward by ward: the share of the harm that still gets through. `leather`: the dodge is back
 * sooner; `mask`: only the blows from before are stopped; `blessing`: so much comes back, a second; `spikes`: who strikes
 * from so near takes its blow back, so many times; `field`: so many blows are swallowed whole; `mirror`: shots go back.
 */
export const WARDS = {
  bone: { harm: TOUGHER },
  leather: { harm: 0.75, rest: 0.5 },
  mask: { harm: 1, front: 0.35, arc: 1.3 },
  blessing: { harm: 1, back: 0.6, pace: 6 },
  spikes: { harm: 0.65, near: 2.5, thorns: 1.5 },
  field: { harm: 1, blows: 3 },
  mirror: { harm: 0.7 },
} as const;
/** Seconds between two blows of a row. */
export const ROW = 0.4;
/** Seconds before a boost is back in its court (as long as it lasts, or more), and tiles from which it is taken. */
export const BACK: Record<Boost, number> = { speed: 14, damage: 16, armor: 18, life: 20, ...each(18) }, TAKE = 1.3;

/** A dodge: seconds and tiles a second of the roll, seconds nothing touches the player, seconds until the next one. */
export const DODGE = { time: 0.26, speed: 15, ghost: 0.32, rest: 0.9 };
/** The strike held so many seconds makes a charged blow: it takes so much more, reaches farther, stuns, breaks a shield. */
export const CHARGED = 0.55, HEAVY = { harm: 4, reach: 1.25, stuns: 1 };

export class Hero {
  life = HERO_LIFE;
  /** The most it can have; what is won in an arena adds to it. */
  whole = HERO_LIFE;
  /** Seconds each boost still lasts. */
  boosts: Record<Boost, number> = { speed: 0, damage: 0, armor: 0, life: 0, ...each(0) };
  /** Seconds since its blow began, or null; the way it goes. */
  swing: number | null = null;
  angle = 0;
  /** What it strikes with in this blow. */
  held: Weapon = "sword";
  /** Whether this blow is a charged one; seconds the strike has been held for the next. */
  heavy = false;
  charge = 0;
  /** Seconds since its last dodge began, and which way it went. */
  dodge = 9;
  way = 0;
  /** Seconds since it was last struck. */
  struck = 9;
  /** The way it looks, radians. */
  faces = 0;
  /** Blows of its blade in a row, seconds since the last one ended. */
  row = 0;
  rested = 9;
  /** It carries the load of a seal: slower, no dodge; a blow makes it fall. */
  carrying = false;
  /** Blows its field still swallows; life that still comes back. */
  shields = 0;
  mend = 0;

  /** `ward`: that of the dungeon; `blows`: what it holds there. */
  constructor(readonly ward: WardId = "bone", readonly blows: Record<Weapon, Blow> = WEAPONS) {}

  /** Its ward is up. */
  warded = (id: WardId): boolean => this.ward === id && this.has("armor");
  /** Seconds from a dodge to the next. */
  get rest(): number {
    return DODGE.rest * (this.warded("leather") ? WARDS.leather.rest : 1);
  }

  get dead(): boolean {
    return this.life <= 0;
  }
  /** It rolls, and nothing touches it. */
  get ghost(): boolean {
    return this.dodge < DODGE.ghost;
  }
  has = (b: Boost): boolean => this.boosts[b] > 0;
  get pace(): number {
    return (this.has("speed") ? FASTER : 1) * (this.carrying ? CARRIES : 1);
  }
  /** What the next blow is struck with. */
  get weapon(): Weapon {
    return ARMS.find(this.has) ?? "sword";
  }
  give(b: Boost, seconds = BOOST_TIME[b]): void {
    // one weapon at a time: the last taken
    if (b in WEAPONS) for (const a of ARMS) this.boosts[a] = 0;
    this.boosts[b] = seconds;
    if (b === "armor") this.shields = WARDS.field.blows;
    if (b === "life") this.heal(CARE);
  }
  heal(life: number): void {
    this.life = Math.min(this.whole, this.life + life);
  }
  /** The field takes this blow whole, if it still holds. */
  swallows(): boolean {
    if (!this.warded("field")) return false;
    if (--this.shields <= 0) this.boosts.armor = 0;
    return true;
  }
  /** Loses life; how much. `from`: the way to where the blow comes from, if it comes from somewhere. */
  suffer(harm: number, from?: number): number {
    let share: number = this.has("armor") ? WARDS[this.ward].harm : 1;
    if (this.warded("mask") && from !== undefined && Math.abs(Math.atan2(Math.sin(from - this.faces), Math.cos(from - this.faces))) < WARDS.mask.arc) share = WARDS.mask.front;
    const lost = harm * share;
    this.life = Math.max(0, this.life - lost), this.struck = this.charge = 0, this.carrying = false;
    if (this.warded("blessing")) this.mend += lost * WARDS.blessing.back;
    return lost;
  }
  update(dt: number): void {
    this.struck += dt, this.dodge += dt;
    for (const b of Object.keys(this.boosts) as Boost[]) this.boosts[b] = Math.max(0, this.boosts[b] - dt);
    if (this.mend > 0 && !this.dead) {
      const back = Math.min(this.mend, WARDS.blessing.pace * dt);
      this.mend -= back, this.heal(back);
    }
    this.rested += dt;
    if (this.swing !== null && (this.swing += dt) >= this.blows[this.held].long) this.swing = null, this.rested = 0;
  }
}
