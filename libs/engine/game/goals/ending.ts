/**
 * The end: the launch pad takes every repaired part and `launch.needs`, then the countdown, the
 * figures of the game, and the film (one picture of the village per game day).
 */
import type { Ctx } from "../ctx.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { amountOf } from "../goods/piles.ts";
import type { GameState, Placed, Rules, Stack, Why } from "../types.ts";
import type { Figures } from "../types/world.ts";

export const FILM_MAX = 120;

/** Everything the pad must hold. */
export function launchNeeds(rules: Rules): Stack[] {
  if (!rules.launch) return [];
  return [...(rules.parts ?? []).map((p) => ({ id: p.fixed, n: 1 })), ...rules.launch.needs];
}

export const padOf = (s: GameState, rules: Rules): Placed | undefined => s.placed.find((p) => p.built && buildOf(rules, p.build)?.role === "launchpad");

/** What the pad still lacks. */
export function launchMissing(s: GameState, rules: Rules): Stack[] {
  const pad = padOf(s, rules);
  return launchNeeds(rules).map((st) => ({ id: st.id, n: st.n - amountOf(pad?.store ?? [], st.id) })).filter((st) => st.n > 0);
}

/** How many more of `item` the pad `p` accepts. */
export const padRoom = (rules: Rules, p: Placed, item: string): number => Math.max(0, amountOf(launchNeeds(rules), item) - amountOf(p.store, item));

export function launch(c: Ctx): Why | null {
  const { s, rules } = c;
  if (s.launch || s.ended) return { code: "launch_done" };
  const pad = padOf(s, rules);
  if (!rules.launch || !pad) return { code: "no_launchpad" };
  const missing = launchMissing(s, rules);
  if (missing.length) return { code: "launch_missing", vars: { list: missing.map((m) => `${m.n} ${nameOf(rules, m.id)}`).join(", ") } };
  pad.store = [];
  s.launch = { t: 0 };
  c.events.push({ type: "launching", seconds: rules.launch.seconds });
  return null;
}

export function figuresOf(s: GameState, rules: Rules): Figures {
  const starts = [[rules.age, 0], ...Object.entries(s.ageAt ?? {}).map(([a, t]) => [Number(a), t])].sort((a, b) => a[0] - b[0]);
  const ages: Record<string, number> = {};
  starts.forEach(([age, t], i) => ages[age] = Math.round((starts[i + 1]?.[1] ?? s.time) - t));
  const sum = (r: Record<string, number>) => Object.values(r).reduce((n, v) => n + v, 0);
  const found = (l: { id: string }[] | undefined) => (l ?? []).filter((e) => s.found?.[e.id] !== undefined).length;
  return {
    ages,
    time: Math.round(s.time),
    made: sum(s.stats.produced),
    bestPerMin: s.bestPerMin ?? 0,
    people: s.citizens.length,
    buildings: s.placed.filter((p) => p.built).length,
    parts: found(rules.parts),
    relics: found(rules.relics),
    trades: Object.values(s.neighbours ?? {}).reduce((n, v) => n + v.trades, 0),
    objectives: s.done.length,
    handCrafts: sum(s.stats.crafted),
  };
}

/** One picture per game day; beyond FILM_MAX one in two is dropped (the last stays). */
function film(c: Ctx): void {
  const { s, rules } = c;
  const day = (t: number) => Math.floor(t / (rules.settings.dayMinutes * 60));
  const last = s.film?.[s.film.length - 1];
  if (day(s.time) <= (last ? day(last.t) : 0)) return;
  const builds = s.placed.filter((p) => p.built).map((p): [string, number, number] => [p.build, p.x, p.y]);
  let list = [...(s.film ?? []), { t: s.time, age: s.age, builds }];
  if (list.length > FILM_MAX) list = list.filter((_, i) => i % 2 === 0);
  s.film = list;
}

export function stepEnding(c: Ctx, dt: number): void {
  const { s, rules } = c;
  if (s.age > rules.age && s.ageAt?.[s.age] === undefined) s.ageAt = { ...s.ageAt, [s.age]: s.time };
  const rate = s.stats.recent.reduce((n, e) => n + (e.kind === "in" ? e.n : 0), 0);
  if (rate > (s.bestPerMin ?? 0)) s.bestPerMin = rate;
  film(c);
  if (!s.launch || !rules.launch) return;
  s.launch = { t: s.launch.t + dt };
  if (s.launch.t < rules.launch.seconds) return;
  delete s.launch;
  s.ended = { time: s.time, figures: figuresOf(s, rules) };
  c.events.push({ type: "launched", time: s.time });
}
