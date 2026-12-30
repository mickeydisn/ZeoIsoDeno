/**
 * What a run of the robot feels like: the moments when the player only waits ("idle"), those without anything new
 * ("dull"), with what was waited for, and the share of the people who do nothing at all. Kept from one piece of a run to
 * the next (plain data).
 */
import type { Brain } from "../../../../libs/engine/game/mayor/brain.ts";
import type { Player } from "../../../../libs/server/play/player.ts";

/** A moment without anything: when it began (minutes of the game), its length, what the robot lacked. */
export interface Moment {
  age: number;
  at: number;
  minutes: number;
  lack: string;
}

export interface Watched {
  idle: Moment[];
  dull: Moment[];
  acted: number;
  news: number;
  /** People counted at each decision, by age: all of them, and those who do nothing at all (no post, no load, no site). */
  crowd: Record<number, { people: number; free: number }>;
}

const NEWS = new Set(["built", "objectiveDone", "unlocked", "citizenArrived", "ageUp", "outingDone", "visitDone"]);
const LONG = 120;

export const watching = (at = 0): Watched => ({ idle: [], dull: [], acted: at, news: at, crowd: {} });

/** To give to `playthrough` as `onStep`: fills `w`. */
export function watch(w: Watched): (p: Player, brain: Brain) => void {
  let player: Player | undefined, lack = "";
  const note = (list: Moment[], since: number, now: number, age: number) => {
    if (now - since > LONG) list.push({ age, at: Math.round(since / 60), minutes: Math.round((now - since) / 6) / 10, lack });
    return now;
  };
  return (p, brain) => {
    const site = p.s.placed.find((q) => !q.built);
    lack = brain.lack + (site ? `, ${site.build} at ${Math.round(site.progress * 100)} % stage ${site.stage ?? 0}` : "");
    const c = w.crowd[p.s.age] ??= { people: 0, free: 0 };
    c.people += p.s.citizens.length;
    c.free += p.s.citizens.filter((z) => z.job === null && (z.phase === "idle" || z.phase === "home")).length;
    if (player) return;
    player = p;
    const send = p.send.bind(p);
    p.send = (a) => {
      const age = p.s.age, events = send(a);
      if (a.type !== "tick" && a.type !== "move") w.acted = note(w.idle, w.acted, p.s.time, age);
      if (events.some((e) => NEWS.has(e.type))) w.news = note(w.dull, w.news, p.s.time, age);
      return events;
    };
  };
}

/** Per cent of the people of an age with nothing to do. */
export const freeShare = (w: Watched, age: number): number => Math.round(100 * (w.crowd[age]?.free ?? 0) / Math.max(1, w.crowd[age]?.people ?? 0));

/** The longest moments of an age (of all of them without one), in words. */
export const longest = (list: Moment[], age?: number, n = 6): string =>
  list.filter((m) => age === undefined || m.age === age).sort((a, b) => b.minutes - a.minutes).slice(0, n).map((m) => `${m.minutes} min at ${m.at} (${m.lack || "-"})`).join("; ");
