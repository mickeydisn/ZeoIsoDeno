/**
 * The troubles of the village, one model for every panel (left column, town window, map): the alerts of alerts.ts,
 * read once per look, with those the player put aside and what their one button does. Draws nothing.
 */
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { type Alert, alertsOf, type Level } from "./alerts.ts";
import { flowsNow } from "./flowsNow.ts";

export interface Trouble extends Alert {
  /** Put aside by the player, until it gets worse. */
  aside: boolean;
}

type Say = (code: string, vars?: Record<string, string | number>) => string;

const WORSE: Record<Level, number> = { grey: 0, orange: 1, red: 2 };
/** What was put aside, by game: the level and the count it had then. Kept as long as the page. */
const put = new Map<string, Map<string, { level: Level; count: number }>>();
const gameOf = (s: GameState) => `${s.seed}:${s.world?.id ?? ""}:${s.planet ?? ""}`;
const asideOf = (s: GameState) => put.get(gameOf(s)) ?? put.set(gameOf(s), new Map()).get(gameOf(s))!;
/** A cause by its code; the posts nobody works at are one. */
const causeKey = (a: Alert) => a.nobody ? "nobody" : a.code;

export const putAside = (s: GameState, t: Alert): void => void asideOf(s).set(causeKey(t), { level: t.level, count: t.count });
export const takeBack = (s: GameState, t: Alert): void => void asideOf(s).delete(causeKey(t));

let last: { key: unknown[]; list: Alert[] } | null = null;

/** Every trouble, the gravest first: worked out once, whoever asks. */
export function troublesNow(s: GameState, rules: Rules, say: Say): Trouble[] {
  const key = [s, rules, say, flowsNow(s, rules), s.time, s.placed.length, s.citizens.length];
  if (!last || key.some((k, i) => k !== last!.key[i])) last = { key, list: alertsOf(s, rules, say, { all: true }) };
  const aside = asideOf(s), there = new Set(last.list.map(causeKey));
  // gone: if it comes back, it is said again
  for (const code of aside.keys()) if (!there.has(code)) aside.delete(code);
  return last.list.map((a) => {
    const was = aside.get(causeKey(a));
    if (was && (WORSE[a.level] > WORSE[was.level] || a.count > was.count)) aside.delete(causeKey(a));
    return { ...a, aside: aside.has(causeKey(a)) };
  });
}

/** Those that count: something is lost or stopped, and the player did not put it aside. */
export const urgent = (list: Trouble[]): Trouble[] => list.filter((t) => t.level !== "grey" && !t.aside);

/** The buildings that stand still: to act on (`bad`), waiting (`waiting`), and those with nobody at work. */
export function troubledIds(list: Trouble[]): { bad: Set<number>; waiting: Set<number>; nobody: Set<number> } {
  const of = (test: (t: Trouble) => boolean) => new Set(list.filter(test).flatMap((t) => t.posts ?? t.ids));
  return { bad: of((t) => t.level !== "grey"), waiting: of((t) => t.level === "grey"), nobody: of((t) => !!t.nobody) };
}

export const countWords = (t: Alert): string => `${t.count} ${t.unit}${t.count > 1 ? "s" : ""}`;

const turn = new Map<string, number>();
/** "Voir": each click goes to the next building. */
export function nextPlace(t: Alert): number {
  const i = (turn.get(causeKey(t)) ?? 0) % t.ids.length;
  turn.set(causeKey(t), i + 1);
  return t.ids[i];
}

export const SEND_LABEL = "Envoyer du monde";

export interface Sent {
  text: string;
  tone: "good" | "bad";
  /** A building to show: nothing could be done from here. */
  goTo?: number;
}

/** "Envoyer du monde": turns the switched off posts on, as many as there are people free; else shows one. */
export function sendToPosts(s: GameState, ids: number[], act: (a: Action) => unknown): Sent {
  let free = s.citizens.filter((z) => z.job === null).length, sent = 0;
  for (const p of s.placed.filter((q) => ids.includes(q.id) && q.conf?.off)) {
    if (free-- <= 0) break;
    act({ type: "configure", id: p.id, set: { off: false } });
    sent++;
  }
  if (sent) return { text: `${sent} postes rouverts`, tone: "good" };
  return { text: free > 0 ? "Trace un sentier jusqu'au poste" : "Personne de libre : ajoute une hutte", tone: "bad", goTo: ids[0] };
}
