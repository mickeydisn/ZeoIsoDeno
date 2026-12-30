/**
 * What the window "Ville" says, in data only (no page, nothing is changed): the inhabitants, what to do now, the
 * goods of the town, the next rank and the other towns. townWindow.ts draws it.
 */
import { askState, breadStep, knowledgeRate, rankOf } from "@iso-engine/game/towns/city.ts";
import { lacks, peopleByKind } from "@iso-engine/game/towns/cityNeeds.ts";
import { orderNow } from "@iso-engine/game/towns/cityOrders.ts";
import { type Ask, type Kind, RANKS } from "@iso-engine/game/towns/cityRules.ts";
import { type BuildingFlow } from "@iso-engine/game/goods/flows.ts";
import { homeOf } from "@iso-engine/game/land/fog.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { itemAge } from "@iso-engine/game/sites/levels.ts";
import { cannotSend, destinations } from "@iso-engine/game/towns/settlers.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import { roomFor, takes } from "@iso-engine/game/goods/stacks.ts";
import { SPECIALITY, TOWN_RANKS, townLacks, townPeople, townRank } from "@iso-engine/game/towns/townLife.ts";
import { amountOf } from "@iso-engine/game/goods/piles.ts";
import { bedsOf } from "@iso-engine/game/research/effects.ts";
import type { BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { alertsOf } from "../../../../../../libs/web/gameUi/messages/alerts.ts";
import { rowsOf } from "../../../../../../libs/web/gameUi/messages/flowsNow.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/messages/flowsNow.ts";
import { bedFree, type Fix, type Repair, repairOf, shortWhy } from "../../../../../../libs/web/gameUi/messages/repair.ts";
import { lookOf } from "../../../../../../libs/web/gameUi/messages/status.ts";
import { todoOf } from "../../../../../../libs/web/gameUi/messages/todo.ts";
import { townTransport } from "../../../../../../libs/engine/game/towns/townTransport.ts";

export type Say = (code: string, vars?: Record<string, string | number>) => string;

const KINDS: [Kind, string, string][] = [["villager", "villageois", "villageois"], ["craftsman", "artisan", "artisans"], ["townsman", "citadin", "citadins"]];
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Who lives in the town, how they are housed and employed, and what they lack. */
export function townSummary(s: GameState, rules: Rules) {
  const rank = s.city?.rank ?? 0, total = s.citizens.length;
  const beds = s.placed.reduce((n, p) => n + bedsOf(s, rules, p), 0);
  const free = s.citizens.filter((z) => z.job === null).length;
  const people = peopleByKind(s);
  const n = s.needs;
  return {
    rank,
    rankName: rankOf(s).name,
    age: s.age,
    ageName: (rules.ages.find((a) => a.id === s.age)?.name ?? "").split(" : ").at(-1)!,
    total,
    beds,
    freeBeds: Math.max(0, beds - total),
    free,
    employed: total - free,
    kinds: KINDS.filter(([id]) => people[id]).map(([id, one, many]) => ({ id, n: people[id], label: people[id] > 1 ? many : one, lacks: lacks(s, rules, id) })),
    /** Food, warmth and sleep, in a game that counts them; empty: it does not. */
    mood: n ? [{ label: "Repas", ok: n.food >= 1 }, { label: "Chaleur", ok: n.warmth >= 1 }, { label: "Sommeil", ok: n.sleep >= 1 }] : [],
    know: round1(knowledgeRate(s, rules)),
  };
}

/** One thing to do now, and what its button does (none: nothing to press). */
export type Action =
  | { label: string; fix: Fix }
  | { label: string; look: number }
  | { label: string; research: string }
  | { label: string; build: string }
  | { label: string; open: "bag" | "quest" };
export interface Doing {
  text: string;
  bad: boolean;
  action: Action | null;
}

export const MAX_DOING = 3;

/** At most three: what is stopped first, then the next step towards the goal. */
export function doingNow(s: GameState, rules: Rules, say: Say): Doing[] {
  if (!s.placed.length) return [];
  const flows = flowsNow(s, rules).buildings, out: Doing[] = [], seen = new Set<number>();
  for (const a of alertsOf(s, rules, say)) {
    if (a.level !== "stuck" && !a.nobody) continue;
    const id = a.ids[0], p = s.placed.find((q) => q.id === id), f = flows.find((q) => q.id === id);
    const repair = p && f ? repairOf(s, rules, f, p) : null;
    for (const i of a.ids) seen.add(i);
    const action: Action | null = repair ?? (p ? { label: "Y aller", look: id } : null);
    // no button: the line keeps what to do
    out.push({ text: action ? a.text.split(" → ")[0] : a.text, bad: a.level === "stuck", action });
    if (out.length === MAX_DOING - 1) break;
  }
  const t = todoOf(s, rules, say);
  if (t.place === undefined || !seen.has(t.place)) {
    const build = t.marks.map((m) => /^\[data-build=(.+)\]$/.exec(m)?.[1]).find(Boolean);
    const action: Action = t.place !== undefined ? { label: "Y aller", look: t.place }
      : t.research ? { label: "Chercher", research: t.research }
      : build ? { label: "Poser", build }
      : t.key === "sac" ? { label: "Ouvrir le sac", open: "bag" }
      : { label: "Quêtes", open: "quest" };
    out.push({ text: t.line, bad: false, action });
  }
  const o = orderNow(s.city?.order);
  if (out.length < MAX_DOING && o && count(s.inventory, o.want.id) >= o.want.n) out.push({ text: "La ville attend ton cadeau (onglet Rang).", bad: false, action: null });
  return out.slice(0, MAX_DOING);
}

/** shortWhy, with the full words of the rules where it has none of its own. */
function whyWords(rules: Rules, def: BuildDef, flow: BuildingFlow, say: Say): string {
  const short = shortWhy(rules, def, flow);
  return short === "Quelque chose coince." && flow.why ? say(flow.why.code, flow.why.vars) : short;
}

/** The buildings of one kind that make, or use, a good. */
export interface Place {
  def: BuildDef;
  /** Their ids, the stopped ones first. */
  ids: number[];
  stopped: number;
  /** The state of the first one, in few words. */
  word: string;
}

export interface Good {
  item: string;
  name: string;
  age: number;
  made: number;
  used: number;
  balance: number;
  stock: number;
  /** What lies in the reserves, and what they would hold in all as they are now (0: none takes it). */
  held: number;
  cap: number;
  /** "stopped": a place that makes it stands still and waits for the player. "falling": more used than made. */
  state: "stopped" | "falling" | "ok" | "idle";
  /** Who gives it here: a post, a workshop, nobody. */
  from: "post" | "workshop" | null;
  why: string;
  repair: Repair | null;
  makers: Place[];
  users: Place[];
}

/** The causes of a stop that pass by themselves, or that the player asked for. */
const PASSING = new Set(["plants_regrow", "input_empty", "post_taken", "research_wait", "enough_stock"]);

type One = { def: BuildDef; flow: BuildingFlow; placed: Placed; stuck: boolean };

function placesFor(rules: Rules, list: One[], say: Say): Place[] {
  const by = new Map<string, One[]>();
  for (const o of list) by.set(o.def.id, [...by.get(o.def.id) ?? [], o]);
  return [...by.values()].map((all) => {
    all.sort((a, b) => Number(b.stuck) - Number(a.stuck));
    return { def: all[0].def, ids: all.map((o) => o.placed.id), stopped: all.filter((o) => o.stuck).length, word: whyWords(rules, all[0].def, all[0].flow, say) };
  }).sort((a, b) => b.stopped - a.stopped);
}

function placedFlows(s: GameState, rules: Rules): One[] {
  const builds = new Map(rules.builds.map((b) => [b.id, b])), placed = new Map(s.placed.map((p) => [p.id, p]));
  return flowsNow(s, rules).buildings.flatMap((flow) => {
    const def = builds.get(flow.build), p = placed.get(flow.id);
    if (!def || !p || flow.status === "building") return [];
    const mood = lookOf(flow, def, rules)?.mood;
    // nobody at work is a wait for the signs of the world, a stop for the town: the player can act
    const stuck = flow.status === "blocked" && (mood === "stuck" || !PASSING.has(flow.why?.code ?? ""));
    return [{ def, flow, placed: p, stuck }];
  });
}

const ORDER = { stopped: 0, falling: 1, ok: 2, idle: 3 } as const;

/** Every good that moves or is in stock, the problems first. */
export function goodsOf(s: GameState, rules: Rules, say: Say = (code) => code): Good[] {
  if (!s.placed.length && !s.inventory.slots.length) return [];
  const all = placedFlows(s, rules);
  const makes = (o: One, id: string) => o.def.extractor?.item === id || !!o.def.workshop?.out.some((x) => x.id === id);
  const stores = s.placed.filter((p) => p.built && rules.builds.find((b) => b.id === p.build)?.role === "depot");
  return rowsOf(s, rules).map((r): Good => {
    const held = stores.reduce((n, p) => n + amountOf(p.store, r.item), 0);
    const room = stores.reduce((n, p) => n + (takes(rules, p, r.item) ? roomFor(rules, p, r.item) : 0), 0);
    const makers = all.filter((o) => makes(o, r.item)), stuck = makers.find((o) => o.stuck);
    const balance = round1(r.producedPerMin - r.consumedPerMin);
    return {
      item: r.item,
      name: r.name,
      age: itemAge(rules, r.item),
      made: r.producedPerMin,
      used: r.consumedPerMin,
      balance,
      stock: r.stock,
      held,
      cap: held + room,
      state: stuck ? "stopped" : balance < 0 ? "falling" : r.producedPerMin || r.consumedPerMin || makers.length ? "ok" : "idle",
      from: makers.some((o) => o.def.workshop) ? "workshop" : makers.length ? "post" : null,
      why: stuck ? whyWords(rules, stuck.def, stuck.flow, say) : "",
      repair: stuck ? repairOf(s, rules, stuck.flow, stuck.placed) : null,
      makers: placesFor(rules, makers, say),
      users: placesFor(rules, all.filter((o) => o.def.workshop?.in.some((x) => x.id === r.item)), say),
    };
  }).sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name, "fr"));
}

export interface GoodFilter {
  /** "all", "look" (stopped or falling), "post", "workshop". */
  family: string;
  /** 0: every age. */
  age: number;
  search: string;
}

const plain = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const filterGoods = (list: Good[], f: GoodFilter): Good[] => list.filter((g) =>
  (f.family === "all" || (f.family === "look" ? g.state === "stopped" || g.state === "falling" : g.from === f.family)) &&
  (!f.age || g.age === f.age) && (!f.search.trim() || plain(g.name).includes(plain(f.search.trim()))));

/** The relays that stand still: they make no good, so no line of the table would say it. */
export function stoppedRelays(s: GameState, rules: Rules, say: Say = (code) => code) {
  if (!s.placed.length) return [];
  return placedFlows(s, rules).filter((o) => o.def.role === "relay" && o.flow.status === "blocked")
    .map((o) => ({ id: o.placed.id, name: o.def.name, why: whyWords(rules, o.def, o.flow, say), repair: repairOf(s, rules, o.flow, o.placed) }));
}

export interface AskLine {
  ask: Ask;
  have: number;
  need: number;
}

/** The rank now, what the next one asks and gives, and the order of the city. */
export function rankView(s: GameState, rules: Rules) {
  const rank = s.city?.rank ?? 0, next = RANKS[rank + 1], o = orderNow(s.city?.order);
  const asks: AskLine[] = next ? next.asks.map((ask) => ({ ask, ...askState(s, rules, ask) })) : [];
  const bread = asks.some((a) => "made" in a.ask && a.ask.made === "bread" && a.have < a.need) ? breadStep(s, rules) : null;
  const hut = next ? availableBuilds(s, rules).find((b) => b.houses) : undefined;
  return {
    rank,
    name: rankOf(s).name,
    gives: rank ? RANKS[rank].gives : "",
    next: next ? { name: next.name, gives: next.gives, gains: next.gains, waitAge: next.age > s.age ? `Attends l'âge ${next.age} (${(rules.ages.find((a) => a.id === next.age)?.name ?? "").split(" : ").at(-1)}).` : "" } : null,
    asks,
    hint: bread,
    hut: hut && !bedFree(s, rules) ? hut.id : null,
    ladder: RANKS.map((r, i) => ({ name: r.name, age: r.age, done: i <= rank })).slice(1),
    order: o ? { want: o.want, give: o.give, have: count(s.inventory, o.want.id) } : null,
  };
}

/** The other places; `shown`: is there anything to say of them. */
export function townsView(s: GameState, rules: Rules) {
  const home = homeOf(s);
  const towns = !townTransport(rules) ? [] : (s.towns ?? []).map((t) => ({ id: t.id, name: t.name, rank: TOWN_RANKS[townRank(t)][0], people: townPeople(t), speciality: SPECIALITY[t.biome]?.name ?? "", lacks: townLacks(t), x: t.x, y: t.y }));
  const send = s.planet ? [] : destinations(s, rules).filter((d) => cannotSend(s, rules, d.id)?.code !== "in_fog");
  return { camp: { name: rankOf(s).name, people: s.citizens.length, x: home.x, y: home.y }, towns, shown: towns.length > 0 || send.length > 0 };
}
