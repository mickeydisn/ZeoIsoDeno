/**
 * The network of cities at one age (pure). A damped fixed point on the persons of each city:
 *   persons -> consumption (food, household goods, upkeep, vials) x demandFactor -> demand of each item (inputs included)
 *   -> placement in the cities (placement.ts) -> workplaces and quarters (persons = ceil of the loads per quarter)
 *   -> flows between cities and the link carriers (fraction of a link, rounded up per city) -> persons.
 * Hard rule: no city holds more than cityCap persons. The placement limit starts at occupancy x cap and is lowered until
 * the packed quarters and carriers fit; cities beyond the open ones are shown as "en plus".
 */
import type { Rules } from "../../../../libs/engine/game/types.ts";
import { bedsByAge } from "./homes.ts";
import { BIOMES, RAW_BIOME, citiesAt, rawCity } from "./cities.ts";
import { bestLink, type Flow, type LinkChoice } from "./flows.ts";
import { packQuarters, quarterSpeed, QUARTER_LABEL, type QuarterPack, type Slot } from "./quarters.ts";
import { FOOD_OF, GOODS_OF, HOME_MAX, UPKEEP_OF, VIALS_OF, assignWorkers, makersOf, tierShares, type Maker } from "./proposal.ts";
import { cellKey, orderItems, placeItems, type Cell } from "./placement.ts";
import { DEFAULT_SCENARIO, type Scenario } from "./scenario.ts";

export interface CityRow {
  index: number;
  /** Biome of an open city; "" for a city en plus. */
  biome: string;
  /** A city opened because the open ones were full. */
  extra: boolean;
  /** The name on the page: the biome, or "Ville en plus n". */
  label: string;
  /** Persons (quarters rounded up, carriers rounded up): what the city holds. */
  persons: number;
  occupancy: number;
  overCap: boolean;
  bedsByTier: number[];
  quarters: QuarterPack[];
  makes: string[];
  imports: string[];
  networkBonus: number;
  /** Persons who carry on the links (the sum of the link fractions, rounded up). */
  carriers: number;
  gapJobs: number;
  unfilledJobs: number;
  /** Raw items of the biome that are asked at this age (ids), and all raw items of the biome (ids). */
  rawDemanded: string[];
  rawAll: string[];
}

export interface Unresolved {
  item: string;
  need: number;
}

export interface NetResult {
  age: number;
  demandFactor: number;
  cities: CityRow[];
  citiesOpen: number;
  citiesUsed: number;
  persons: number;
  carriers: number;
  /** Buildings with one person each (the comparison without sharing): every slot a person. */
  slots: number;
  flows: Flow[];
  link: LinkChoice | null;
  unresolved: Unresolved[];
  converged: boolean;
  diverged: boolean;
  overCap: number;
  /** The placement limit used (persons a city takes at most, before the cap check). */
  limit: number;
  maxImports: number;
}

const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);

/** Persons a city may take at most while placing (occupancy target x cap); lowered when the packing overflows. */
const MAX_ROUNDS = 40;

/** The maker of an item at an age (the best one), memoised per age. */
export function makerTable(rules: Rules, age: number): (item: string) => Maker | null {
  const cache = new Map<string, Maker | null>();
  return (item) => {
    if (!cache.has(item)) cache.set(item, makersOf(rules, item, age, true)[0] ?? null);
    return cache.get(item)!;
  };
}

interface Ctx {
  age: number;
  sc: Scenario;
  makerOf: (i: string) => Maker | null;
  link: LinkChoice | null;
  shares: number[];
  M0: number;
  homeBeds: number;
  perQuarter: number;
}

interface Pass {
  P: number[];
  cells: Map<string, Cell>;
  demand: Map<string, number>;
  slotsOf: Slot[][];
  packs: QuarterPack[][];
  carriers: number[];
  flows: Flow[];
  imports: Set<string>[];
  netBonus: number[];
  noLink: boolean;
  converged: boolean;
  diverged: boolean;
  sig: string;
}

/** Consumption of the persons of each city, by item, at the demand factor. */
function consumption(ctx: Ctx, P: number[], market: number[], C: number): Map<string, number>[] {
  const { sc, age, shares } = ctx;
  const cons: Map<string, number>[] = Array.from({ length: C }, () => new Map());
  for (let c = 0; c < C; c++) {
    const p = P[c] ?? 0;
    for (let t = 1; t <= age; t++) {
      const pers = p * shares[t - 1];
      if (FOOD_OF[t]) add(cons[c], FOOD_OF[t], pers * sc.foodRate * sc.demandFactor * (1 - sc.marketFoodCut * (market[c] ?? 0)));
      if (t >= 2 && GOODS_OF[t]) add(cons[c], GOODS_OF[t], pers * sc.goodsRate * sc.demandFactor);
    }
    if (c === 0) for (const v of VIALS_OF[age] ?? []) add(cons[0], v, sc.vialRate * sc.schools * sc.demandFactor);
  }
  return cons;
}

/** The demand of each item: the consumption, plus the inputs of the makers, to a fixed point. */
function demandOf(ctx: Ctx, cons: Map<string, number>[]): Map<string, number> | null {
  const base = new Map<string, number>();
  for (const m of cons) for (const [i, v] of m) add(base, i, v);
  let demand = new Map(base);
  for (let k = 0; k < 500; k++) {
    const next = new Map(base);
    for (const [j, D] of demand) {
      const mk = ctx.makerOf(j);
      if (!mk || D <= 1e-12) continue;
      for (const i of mk.ins) add(next, i.id, (D / mk.rate) * i.perMin);
    }
    let diff = 0;
    for (const i of new Set([...demand.keys(), ...next.keys()])) diff = Math.max(diff, Math.abs((next.get(i) ?? 0) - (demand.get(i) ?? 0)));
    demand = next;
    if ([...demand.values()].some((v) => !Number.isFinite(v) || v > 1e7)) return null;
    if (diff < 1e-9) return demand;
  }
  return null;
}

/** One full pass: placement, quarters, needs, flows and carriers, from the persons of the last pass. */
function pass(ctx: Ctx, limit: number, prev: Pass | null, P: number[]): Pass | null {
  const { sc, makerOf, link, M0 } = ctx;
  const C0 = Math.max(M0, P.length);
  const netBonus = prev?.netBonus ?? [];
  const speedQ = new Map<string, number>();
  if (prev) {
    for (const qs of prev.packs) for (const q of qs) for (const s of q.slots) {
      const key = `${s.city}|${s.item}`;
      if (!speedQ.has(key)) speedQ.set(key, quarterSpeed(s.build, q.kind, sc));
    }
  }
  const market = prev ? prev.packs.map((qs, c) => {
    const tot = qs.reduce((t, q) => t + q.persons, 0);
    return tot > 0 ? qs.filter((q) => q.kind === "market").reduce((t, q) => t + q.persons, 0) / tot : 0;
  }) : [];
  const cons = consumption(ctx, P, market, C0);
  const demand = demandOf(ctx, cons);
  if (!demand) return null;
  const items = [...demand.keys()];
  const placement = placeItems({
    order: orderItems(items, makerOf),
    demand,
    makerOf,
    rawCity: (i) => rawCity(i, M0),
    speed: (c, i) => (1 + (netBonus[c] ?? 0)) * (speedQ.get(`${c}|${i}`) ?? 1),
    prev: prev ? cityOfPrev(prev) : new Map<string, number>(),
    openCities: M0,
    limit,
    schoolLoad: sc.schools,
  });
  if (placement.diverged) return null;
  const C = placement.loadSum.length;
  const entries = [...placement.cells].map(([k, cell]) => {
    const i = k.indexOf("|");
    return { c: Number(k.slice(0, i)), item: k.slice(i + 1), cell };
  });
  // slots: whole buildings that share the fractions of a city
  const slotsOf: Slot[][] = Array.from({ length: C }, () => []);
  for (const { c, item, cell } of entries) {
    if (cell.load <= 1e-12) continue;
    const mk = makerOf(item)!;
    const n = Math.max(1, Math.ceil(cell.load - 1e-9));
    for (let s = 0; s < n; s++) slotsOf[c].push({ item, build: mk.def.id, load: cell.load / n, age: mk.def.age, city: c });
  }
  if (sc.schools > 0) slotsOf[0].push({ item: "school", build: "school", load: sc.schools, age: ctx.age, city: 0 });
  const homeBeds = ctx.homeBeds;
  const packs = slotsOf.map((list) => packQuarters(list, ctx.perQuarter, homeBeds));
  // needs of each city: its consumption, plus the inputs of the makers it holds
  const need = Array.from({ length: C }, (_, c) => new Map(cons[c] ?? []));
  for (const { c, item, cell } of entries) {
    if (cell.prod <= 1e-12) continue;
    const mk = makerOf(item);
    if (!mk) continue;
    for (const i of mk.ins) add(need[c], i.id, (cell.prod / mk.rate) * i.perMin);
  }
  // flows: each item is served from its makers, in proportion to what each one makes
  const total = new Map<string, number>();
  const producers = new Map<string, { c: number; prod: number }[]>();
  for (const { c, item, cell } of entries) {
    total.set(item, (total.get(item) ?? 0) + cell.prod);
    if (cell.prod <= 1e-12) continue;
    if (!producers.has(item)) producers.set(item, []);
    producers.get(item)!.push({ c, prod: cell.prod });
  }
  const flows: Flow[] = [];
  const carriers: number[] = Array(C).fill(0);
  const imports = Array.from({ length: C }, () => new Set<string>());
  let noLink = false;
  for (let d = 0; d < C; d++) {
    for (const [item, v] of need[d]) {
      const T = total.get(item) ?? 0;
      if (v <= 1e-9 || T <= 1e-12) continue;
      for (const { c: p, prod } of producers.get(item) ?? []) {
        if (p === d) continue;
        const perMin = (v * prod) / T;
        flows.push({ item, from: p, to: d, perMin, links: 0 });
        imports[d].add(item);
        if (!link) noLink = true;
        else carriers[p] += perMin / link.perMin;
      }
    }
  }
  for (const f of flows) f.links = link ? f.perMin / link.perMin : Infinity;
  const nextBonus = Array.from({ length: C }, (_, c) => Math.min(sc.networkMax, sc.networkStep * (imports[c]?.size ?? 0)));
  const exact = Array.from({ length: C }, (_, c) => slotsOf[c].reduce((t, s) => t + s.load, 0) + carriers[c]);
  const sig = entries.map((e) => `${e.c}|${e.item}:${e.cell.prod.toFixed(4)}`).sort().join(";") + `|${nextBonus.map((v) => v.toFixed(4)).join(",")}`;
  const diverged = exact.some((v) => !Number.isFinite(v) || v > 1e6);
  // the persons that drive the consumption are whole persons: quarters and carriers rounded up
  const whole = packs.map((qs, c) => qs.reduce((t, q) => t + q.persons, 0) + Math.ceil((carriers[c] ?? 0) - 1e-9));
  return {
    P: whole,
    cells: placement.cells,
    demand,
    slotsOf,
    packs,
    carriers,
    flows: flows.filter((f) => f.perMin > 1e-9),
    imports,
    netBonus: nextBonus,
    noLink,
    converged: false,
    diverged: diverged || noLink,
    sig,
  };
}

/** The city where each item was made last pass (the one with the most). */
function cityOfPrev(prev: Pass): Map<string, number> {
  const best = new Map<string, { c: number; prod: number }>();
  for (const [k, cell] of prev.cells) {
    const i = k.indexOf("|");
    const item = k.slice(i + 1);
    const b = best.get(item);
    if (!b || cell.prod > b.prod) best.set(item, { c: Number(k.slice(0, i)), prod: cell.prod });
  }
  return new Map([...best].map(([i, b]) => [i, b.c]));
}

/** Persons of the packed quarters (rounded up per quarter) and carriers (rounded up per city): what a city holds. */
const personsOf = (p: Pass, c: number): number => (p.packs[c] ?? []).reduce((t, q) => t + q.persons, 0) + Math.ceil((p.carriers[c] ?? 0) - 1e-9);

/** The fixed point at one placement limit: damped persons until the placement and the persons stop changing. */
function settle(ctx: Ctx, limit: number): Pass | null {
  let P: number[] = Array(ctx.M0).fill(0);
  let prev: Pass | null = null;
  for (let it = 0; it < 400; it++) {
    const cur = pass(ctx, limit, prev, P);
    if (!cur) return null;
    const same = prev !== null && prev.sig === cur.sig && cur.P.length === P.length && cur.P.every((v, c) => Math.abs(v - (P[c] ?? 0)) < 1e-7);
    if (same) {
      cur.converged = true;
      return cur;
    }
    P = prev === null ? cur.P : cur.P.map((v, c) => 0.5 * (P[c] ?? 0) + 0.5 * v);
    prev = cur;
  }
  return null;
}

function toResult(ctx: Ctx, p: Pass, limit: number): NetResult {
  const { sc, age } = ctx;
  const C = p.packs.length;
  const persons = Array.from({ length: C }, (_, c) => personsOf(p, c));
  const cityRows: CityRow[] = Array.from({ length: C }, (_, c) => {
    const n = persons[c];
    const extra = c >= ctx.M0;
    const jobs = Array(age + 1).fill(0) as number[];
    for (const s of p.slotsOf[c]) if (s.age >= 1 && s.age <= age) jobs[s.age]++;
    const beds = ctx.shares.map((sh) => Math.round(n * sh));
    const a = assignWorkers(jobs, beds, sc.maxGap);
    const biome = extra ? "" : BIOMES[c]?.id ?? "";
    const rawAll = biome ? (RAW_BIOME[biome] ?? []) : [];
    return {
      index: c,
      biome: extra ? "" : BIOMES[c]?.name ?? "",
      extra,
      label: extra ? `Ville en plus ${c - ctx.M0 + 1}` : `Ville ${c + 1} : ${BIOMES[c]?.name ?? ""}`,
      persons: n,
      occupancy: sc.cityCap > 0 ? n / sc.cityCap : 0,
      overCap: n > sc.cityCap,
      bedsByTier: beds,
      quarters: p.packs[c],
      makes: [...new Set(p.slotsOf[c].filter((s) => s.item !== "school").map((s) => s.item))],
      imports: [...p.imports[c]],
      networkBonus: p.netBonus[c] ?? 0,
      carriers: Math.ceil((p.carriers[c] ?? 0) - 1e-9),
      gapJobs: a.gap.reduce((t, x) => t + (x || 0), 0),
      unfilledJobs: a.unfilled.reduce((t, x) => t + (x || 0), 0),
      rawDemanded: rawAll.filter((i) => (p.demand.get(i) ?? 0) > 1e-9),
      rawAll,
    };
  });
  const total = persons.reduce((t, n) => t + n, 0);
  return {
    age,
    demandFactor: sc.demandFactor,
    cities: cityRows,
    citiesOpen: ctx.M0,
    citiesUsed: persons.filter((n) => n > 0).length,
    persons: p.diverged ? Infinity : total,
    carriers: p.carriers.reduce((t, n) => t + Math.ceil(n - 1e-9), 0),
    slots: p.slotsOf.reduce((t, s) => t + s.length, 0),
    flows: p.flows.sort((a, b) => b.perMin - a.perMin),
    link: ctx.link,
    unresolved: [...p.demand].filter(([i, v]) => v > 1e-9 && !ctx.makerOf(i)).map(([item, need]) => ({ item, need })).sort((a, b) => b.need - a.need),
    converged: p.converged && !p.diverged,
    diverged: p.diverged,
    overCap: cityRows.filter((r) => r.overCap).length,
    limit,
    maxImports: Math.max(0, ...p.imports.map((s) => s.size)),
  };
}

/** The network of an age with a scenario (its demand factor included). */
export function simulateNetwork(rules: Rules, age: number, sc: Scenario = DEFAULT_SCENARIO): NetResult {
  const M0 = citiesAt(age);
  const ctx: Ctx = {
    age,
    sc,
    makerOf: makerTable(rules, age),
    link: bestLink(rules, age, sc.distance),
    shares: tierShares(age),
    M0,
    homeBeds: HOME_MAX[Math.min(age, HOME_MAX.length) - 1] ?? 8,
    perQuarter: Math.max(1, Math.floor(sc.workplacesPerQuarter)),
  };
  let limit = sc.occupancy * sc.cityCap;
  let last: NetResult | null = null;
  for (let round = 0; round < MAX_ROUNDS && limit > 0; round++) {
    const p = settle(ctx, limit);
    if (p) {
      last = toResult(ctx, p, limit);
      if (last.overCap === 0 && !p.diverged) return last;
    }
    limit = limit - Math.max(1, sc.cityCap * 0.05);
  }
  return last ?? emptyResult(ctx, sc);
}

function emptyResult(ctx: Ctx, sc: Scenario): NetResult {
  return {
    age: ctx.age, demandFactor: sc.demandFactor, cities: [], citiesOpen: ctx.M0, citiesUsed: 0, persons: Infinity, carriers: 0, slots: 0,
    flows: [], link: ctx.link, unresolved: [], converged: false, diverged: true, overCap: 0, limit: 0, maxImports: 0,
  };
}

export interface Solved {
  /** The demand factor that fills the open cities to the occupancy target; null when none fits. */
  factor: number | null;
  target: number;
  net: NetResult | null;
  /** Lowest and highest occupancy of the open cities at the solved factor. */
  occMin: number;
  occMax: number;
  reason: string;
}

/** Bisection (on a log scale) of the demand factor where the persons reach the occupancy target of the open cities. */
export function solveFactor(rules: Rules, age: number, sc: Scenario = DEFAULT_SCENARIO): Solved {
  const target = sc.occupancy * sc.cityCap * citiesAt(age);
  const at = (f: number) => simulateNetwork(rules, age, { ...sc, demandFactor: f });
  // the persons of the whole network (cities en plus included): a runaway loop shows as Infinity, not as a fit
  const pOf = (n: NetResult) => (n.diverged ? Infinity : n.persons);
  const lo0 = at(1e-3), hi0 = at(1e3);
  const bad = (net: NetResult | null, reason: string): Solved => ({ factor: null, target, net, occMin: 0, occMax: 0, reason });
  if (pOf(lo0) >= target) return bad(lo0, "déjà au-dessus de la cible à ×0,001");
  if (pOf(hi0) < target) return bad(hi0, "même à ×1000 les villes restent sous la cible (ou la boucle diverge)");
  let lo = 1e-3, hi = 1e3;
  for (let i = 0; i < 28; i++) {
    const mid = Math.sqrt(lo * hi);
    if (pOf(at(mid)) < target) lo = mid;
    else hi = mid;
  }
  const net = at(hi);
  const open = net.cities.filter((c) => !c.extra).map((c) => c.occupancy);
  return { factor: hi, target, net, occMin: Math.min(...open), occMax: Math.max(...open), reason: "" };
}

/** The persons of an age in the three ways the page compares: today's beds, one person per building, quarter sharing. */
export interface Compare {
  age: number;
  todayBeds: number;
  todayWorkplaces: number;
  /** One person per building, at factor 1 (carriers included). */
  onePerBuilding: number;
  /** Quarter sharing, at factor 1. */
  shared: number;
  citiesOpen: number;
}

export function compareAge(rules: Rules, age: number, sc: Scenario = DEFAULT_SCENARIO): Compare {
  const today = bedsByAge(rules)[age - 1];
  const net = simulateNetwork(rules, age, { ...sc, demandFactor: 1 });
  return {
    age,
    todayBeds: today?.beds ?? 0,
    todayWorkplaces: today?.workplaces ?? 0,
    onePerBuilding: net.slots + net.carriers,
    shared: net.persons,
    citiesOpen: net.citiesOpen,
  };
}

/** The page's label of a quarter kind. */
export const quarterName = (k: QuarterPack["kind"]): string => (k ? QUARTER_LABEL[k] : "sans type");
