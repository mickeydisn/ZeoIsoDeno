/**
 * What must hold in a town that was once blocked. Each invariant asks the mayor's own functions; none copies his rules.
 * Imported by check/frozen.ts, which prints what each town breaks.
 */
import { itemName } from "../../journals.ts";
import { placesOf, wantedOf } from "../../../../libs/engine/game/conf.ts";
import type { Brain } from "../../../../libs/engine/game/mayor/brain.ts";
import { beastless, spent } from "../../../../libs/engine/game/mayor/know/chain.ts";
import { causeOf, makersOf, ordered } from "../../../../libs/engine/game/mayor/know/forecast.ts";
import { makerOf } from "../../../../libs/engine/game/mayor/know/plan.ts";
import { great, quest } from "../../../../libs/engine/game/mayor/lever/goals.ts";
import { tradeOf, waysTo } from "../../../../libs/engine/game/mayor/place/gates.ts";
import type { Action, GameState } from "../../../../libs/engine/game/types.ts";

export interface Watched {
  brain: Brain;
  /** Every order given while the town played. */
  log: Action[];
  /** As the town was loaded: its quarters, and what it had made. */
  start: { quarters: Set<number>; made: Record<string, number> };
  /** Taken every few seconds of game. */
  samples: { idle: number; wanted: number; people: number; shut: Map<string, string> }[];
}
export interface Fault {
  short: string;
  why: string;
}
export type Invariant = (s: GameState, m: Watched) => Fault[];

/** Returns of a figure to what it just was, allowed in the whole town. */
const SWINGS = 5;
const IDLE = 0.15;
/** Causes that end by themselves: somebody is on the way (mayor/know/outlook.ts). */
const MOVING = new Set(["site", "enough", "input", "hands", "seats", "carriers", "research", "wait"]);

// (the mayor's own parts that are not told outside)
const inside = (b: Brain) => b as unknown as { needs: { means: Parameters<typeof quest>[2] & { act(item: string): unknown } } };
const name = (b: Brain, item: string) => itemName(b.know.p.rules, item);

/** The goods the goal in hand waits for, down the chain, as the mayor counts them. */
function waited(b: Brain): string[] {
  const k = b.know, goal = k.goals[0]?.id ?? k.bill.monuments[0]?.id;
  const chain = k.outlook?.links.filter((l) => l.goal === goal).map((l) => l.item) ?? [];
  return [...new Set([...chain, ...k.outlook?.path ?? [], ...k.lacking?.item ? [k.lacking.item] : []])];
}

/** Waited goods whose every workshop place is shut now, with why. */
export function shutNow(b: Brain): Map<string, string> {
  const k = b.know, out = new Map<string, string>();
  for (const item of waited(b)) {
    const posts = makersOf(k, item).filter((q) => q.built);
    if (posts.length && posts.every((q) => q.conf?.off || !wantedOf(k.p.def(q.build), q))) out.set(item, `${posts.length} atelier(s), ${causeOf(k, item).cause}`);
  }
  return out;
}

export const aWaitedGoodIsNeverAllShut: Invariant = (_s, { brain, samples }) => {
  const seen = new Map<string, { n: number; why: string }>();
  for (const x of samples) for (const [item, why] of x.shut) seen.set(item, { n: (seen.get(item)?.n ?? 0) + 1, why });
  return [...seen].map(([item, x]) => ({ short: name(brain, item), why: `${name(brain, item)} : tous les postes fermés à ${x.n} relevé(s) sur ${samples.length} (${x.why})` }));
};

export const aMissingOreHasAnActOrAnObstacle: Invariant = (_s, { brain }) => {
  const k = brain.know, { p } = k, out: Fault[] = [];
  for (const [item, n] of k.bill.need) {
    const def = makerOf(p, item)?.def;
    if (n <= 0 || !def || !waysTo(p.rules, def).some((w) => w.kind.near === "ore")) continue;
    if (!p.land.source(item) && !p.land.source(item, true)) continue;
    const posts = makersOf(k, item).filter((q) => q.built && !spent(p, q));
    if (posts.length || ordered(k, def)) continue;
    k.noted = undefined;
    if (inside(brain).needs.means.act(item)) continue;
    const no = (k as { noted?: { code: string; detail: string } }).noted;
    if (!no || !MOVING.has(no.code)) out.push({ short: name(brain, item), why: `${name(brain, item)} manque (${n}), gisement connu, aucun acte : ${no ? `${no.code}, ${no.detail}` : "sans obstacle dit"}` });
  }
  return out;
};

export const noMineQuarterStandsEmpty: Invariant = (_s, { brain, start }) => {
  const { p } = brain.know;
  const empty = p.s.placed.filter((q) => start.quarters.has(q.id) && q.built && p.def(q.build).grows?.family === "mine" && !p.quarters.units(q) && !q.grow!.order?.units.length && !q.rise);
  return empty.length ? [{ short: `${empty.length} vide(s)`, why: `quartier(s) de mines sans unité ni commande : ${empty.map((q) => `${q.id} (${q.x},${q.y})`).join(", ")}` }] : [];
};

export const theGoalAlwaysHasSomethingProposed: Invariant = (s, { brain, start }) => {
  const k = brain.know, o = k.goals[0], m = o ? undefined : k.bill.monuments[0], id = o?.id ?? m?.id;
  if (!id) return [];
  // the arbiter's own reading of an act that gives nothing
  const look = (brain.arbiter as unknown as { look(w: unknown): unknown }).look.bind(brain.arbiter);
  const act = o ? () => quest(k, o, inside(brain).needs.means) : () => great(k, m!);
  k.daily.asides.back(id);
  if (look({ topic: o ? "quest" : "monument", why: id, worth: 1, rank: 1, act })) return [];
  const a = k.daily.note.unsure[id];
  if (a?.code !== "nothing") return [];
  // a thing to make whose workshop stands: the wish of the goal says nothing, the thing itself must move
  const w = o?.when;
  if (w?.type === "produced") {
    if ((s.stats.produced[w.item] ?? 0) > (start.made[w.item] ?? 0)) return [];
    k.noted = undefined;
    if (inside(brain).needs.means.act(w.item)) return [];
    const no = (k as { noted?: { code: string; detail: string } }).noted;
    if (no && MOVING.has(no.code)) return [];
    return [{ short: id, why: `but ${id} : rien de proposé, ${name(brain, w.item)} pas fait pendant la partie jouée${no ? ` (${no.code}, ${no.detail})` : ""}` }];
  }
  return [{ short: id, why: `but ${id} : ${a.detail}` }];
};

export const peopleWantedFollowTheWork: Invariant = (_s, { brain, samples }) => {
  const k = brain.know, { p } = k, out: Fault[] = [], trades = new Map<string, ReturnType<typeof makersOf>>();
  for (const item of waited(brain)) {
    for (const q of makersOf(k, item)) {
      if (!q.built || p.land.isOutpost(q) || !k.demand.workable(q)) continue;
      const list = trades.get(tradeOf(p.def(q.build))) ?? [];
      if (!list.includes(q)) trades.set(tradeOf(p.def(q.build)), [...list, q]);
    }
  }
  const hands = Math.ceil([...trades.values()].reduce((n, list) => n + Math.min(k.demand.hands(list), list.reduce((x, q) => x + placesOf(p.def(q.build), q), 0)), 0));
  const wanted = k.demand.wanted();
  if (wanted < hands) out.push({ short: `voulus ${wanted}<${hands}`, why: `habitants voulus ${wanted}, sous les ${hands} bras de la chaîne attendue` });
  const idle = samples.filter((x) => x.idle > IDLE * x.people && x.wanted >= x.people);
  if (idle.length > samples.length / 2) {
    const share = Math.round(100 * idle.reduce((n, x) => n + x.idle / x.people, 0) / idle.length);
    out.push({ short: `oisifs ${share} %`, why: `${share} % sans poste et la ville en veut pourtant autant ou plus, ${idle.length} relevés sur ${samples.length}` });
  }
  return out;
};

/** The orders of each building, one list for each figure. */
export function figures(log: Action[]): Map<string, Map<number, unknown[]>> {
  const out = new Map<string, Map<number, unknown[]>>();
  for (const a of log) {
    if (a.type !== "configure") continue;
    for (const [field, value] of Object.entries(a.set)) {
      const of = out.get(field) ?? out.set(field, new Map()).get(field)!;
      (of.get(a.id) ?? of.set(a.id, []).get(a.id)!).push(JSON.stringify(value));
    }
  }
  return out;
}

/** Orders that say again what the one before said. */
export const sameAsBefore = (log: Action[]): { same: number; all: number } => {
  let same = 0, all = 0;
  for (const of of figures(log).values()) for (const list of of.values()) list.forEach((v, i) => (all++, same += i && v === list[i - 1] ? 1 : 0));
  return { same, all };
};

export const nothingSwings: Invariant = (_s, { log }) => {
  const out: Fault[] = [], said: Record<string, string> = { off: "fermé/rouvert", stopAt: "arrêt", priority: "priorité" };
  for (const [field, of] of figures(log)) {
    if (!said[field]) continue;
    let returns = 0, posts = 0;
    for (const list of of.values()) {
      const moves = list.filter((v, i) => v !== list[i - 1]), n = moves.filter((v, i) => i > 1 && v === moves[i - 2]).length;
      returns += n, posts += n ? 1 : 0;
    }
    if (returns > SWINGS) out.push({ short: `${said[field]} ${returns}`, why: `${said[field]} : ${returns} retours A-B-A sur ${posts} poste(s), ${SWINGS} permis` });
  }
  return out;
};

/** An awaited building without room gets another quarter: no empty one stays in its way, no order comes back. */
export const theAwaitedIsNotStuck: Invariant = (_s, { brain, start }) => {
  const { p } = brain.know, out: Fault[] = [], back = new Map<string, number>();
  const stuck = p.s.placed.filter((q) => start.quarters.has(q.id) && q.built && q.grow && !q.part && !p.land.isOutpost(q) && p.quarters.cramped(q));
  if (stuck.length) out.push({ short: `${stuck.length} à l'étroit`, why: `quartier(s) vides sans place pour l'attendu : ${stuck.map((q) => q.id).join(", ")}` });
  for (const { what } of p.quarters.lost) back.set(what, (back.get(what) ?? 0) + 1);
  const again = [...back].filter(([, n]) => n > 2);
  if (again.length) out.push({ short: `rendu ${again[0][1]} fois`, why: `commande rendue faute de place, redonnée : ${again.map(([k, n]) => `${k} x${n}`).join(", ")}` });
  return out;
};

export const anAwaitedPenHasBeasts: Invariant = (_s, { brain }) => {
  const k = brain.know;
  return waited(brain).flatMap((item) => makersOf(k, item).filter((q) => q.built && beastless(k.p.def(q.build), q)).map((q) => ({ short: name(brain, item), why: `${name(brain, item)} attendu : enclos ${q.id} sans bête` })));
};

export const INVARIANTS: [string, Invariant][] = [
  ["bien attendu ouvert", aWaitedGoodIsNeverAllShut],
  ["minerai : acte", aMissingOreHasAnActOrAnObstacle],
  ["mines non vides", noMineQuarterStandsEmpty],
  ["but proposé", theGoalAlwaysHasSomethingProposed],
  ["habitants", peopleWantedFollowTheWork],
  ["sans balancement", nothingSwings],
  ["attendu logé", theAwaitedIsNotStuck],
  ["enclos peuplé", anAwaitedPenHasBeasts],
];
