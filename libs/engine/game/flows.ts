/**
 * Everything has a flow you can see: what each item makes and uses per minute, what is in
 * stock, and what blocks it; what each building makes and uses, and why it stands still.
 *
 *   flows(state, rules) -> { items, buildings }
 *
 * Pure: it only reads the state. The numbers are measured over the last minute
 * (`settings.windowSeconds`), not promised by the rules.
 */
import { groveOf } from "./growing.ts";
import { limitWhy } from "./limits.ts";
import { capacityOf, extractorOf, levelSpeed } from "./levels.ts";
import { count } from "./inventory.ts";
import { courtStamp } from "./courts.ts";
import { centerOf, type GraphIndex, linkedTo, newGraphIndex, tileKey } from "./graph.ts";
import { buildOf, goneCode, goneWhy, nameOf, postRule } from "./rules.ts";
import { POCKET } from "./nourriture.ts";
import { perMinute } from "./stats.ts";
import { placesOf, trafficAt, wantedOf } from "./conf.ts";
import { type BeltFlow, beltFlows, generatorWhy, jamWhy, nextVein } from "./flowsMachines.ts";
import { powerWhy } from "./power.ts";
import { robotsOf } from "./robots.ts";
import { amountOf, depotRoom, stockTotal } from "./piles.ts";
import { postsFactor } from "./effects.ts";
import { type RouteFn, workshopWhy } from "./workshops.ts";
import type { BuildDef, ExtractorDef, GameState, Placed, Point, Rules, Stack, WorldView, Why } from "./types.ts";

export interface ItemFlow {
  item: string;
  name: string;
  /** Made / used per minute, over the last minute. */
  producedPerMin: number;
  consumedPerMin: number;
  /** In the bag and in every depot. */
  stock: number;
  /** The link that stops its production, or null. */
  blocker: Why | null;
}

export interface BuildingFlow {
  id: number;
  build: string;
  name: string;
  /** "building": not finished; "ok": works or has nothing to do; "blocked": stopped, see `why`. */
  status: "building" | "ok" | "blocked";
  /** 0..1 while it is being built. */
  progress: number;
  producedPerMin: number;
  consumedPerMin: number;
  /** Post: the plants alive around it when it was placed (what is left to take), or null if unknown. */
  supply: number | null;
  why: Why | null;
  /** Depot: the item it holds most of (null: empty or not a depot), and how full it is (0..1). */
  majority?: string | null;
  fill?: number;
  /** Workshop: what waits at its input and in its output, and how far the batch in progress is (0..1). */
  workshop?: { input: Stack[]; output: Stack[]; progress: number };
  /** Post: the pieces still to take around it, and the minutes they last at the post's pace (null: never ends). */
  left?: { pieces: number; minutes: number };
  /** Post on a vein: the nearest vein out of its reach, for when this one is empty. */
  next?: { x: number; y: number; distance: number };
  /** Relay: how many carriers work from it. */
  porters?: number;
  /** Relay: the deliveries of its carriers per minute, and the pieces per delivery (last minute). */
  tripsPerMin?: number;
  avgLoad?: number;
  /** Posts, workshops, schools, relays: how many people work here now, and how many are wanted (`conf.crew`, or the normal). */
  workers?: number;
  wanted?: number;
}

export { placesOf };

/** What a post reaches when its middle is at `mid`: the tiles that still hold its item, and the pieces in them. */
export function reachOf(s: GameState, rules: Rules, mid: Point, ex: ExtractorDef, view: WorldView): { tiles: Point[]; pieces: number } {
  const tiles: Point[] = [];
  let pieces = 0;
  for (const pl of view.near!(mid.x, mid.y, ex.radius)) {
    const rule = postRule(rules, ex, pl.sheet, pl.label);
    if (!rule?.gives) continue;
    const key = tileKey(pl.x, pl.y);
    if (key in s.harvested) continue;
    tiles.push({ x: pl.x, y: pl.y });
    pieces += Math.max(0, (pl.n ?? rule.gives.n) - (s.hits[key] ?? 0));
  }
  return { tiles, pieces };
}

/** The pieces still to take around a post (the plants alive, minus what was already taken), and for how long. */
function postLeft(s: GameState, rules: Rules, p: Placed, ex: ExtractorDef, view: WorldView): { pieces: number; minutes: number } {
  const { pieces } = reachOf(s, rules, centerOf(p), ex, view);
  const pace = ex.perMin * postsFactor(s, rules, p) * levelSpeed(buildOf(rules, p.build), p);
  return { pieces, minutes: Math.round(pieces / pace * 10) / 10 };
}

function workshopState(rules: Rules, p: Placed): NonNullable<BuildingFlow["workshop"]> {
  const seconds = buildOf(rules, p.build)?.workshop?.seconds ?? 1;
  return {
    input: p.input.map((x) => ({ ...x })),
    output: p.store.map((x) => ({ ...x })),
    progress: p.cycle === undefined ? 0 : Math.min(1, p.cycle / seconds),
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The index of the last look, kept while neither the ways nor the buildings changed (all of these are replaced, never changed in place). */
let kept: { from: unknown[]; index: GraphIndex } | null = null;
function indexFor(s: GameState): GraphIndex {
  const from = [s.paths, s.earth, s.ramps, s.decks, s.canals, s.banks, courtStamp(s), ...s.placed.flatMap((p) => [p.id, p.cells])];
  if (kept?.from.length !== from.length || from.some((x, i) => x !== kept!.from[i])) kept = { from, index: newGraphIndex() };
  return kept!.index;
}

/**
 * `view` (optional) lets a mine tell what is left under it: without it `left` is absent.
 */
export function flows(s: GameState, rules: Rules, view?: WorldView): { items: ItemFlow[]; buildings: BuildingFlow[]; tiles: Record<string, number>; belts?: BeltFlow[] } {
  // one index of the paths for the whole look: a fresh one per route cost most of a second in a big town
  const index = indexFor(s);
  // only whether they are linked is asked
  const routeOf: RouteFn = (st, a, b) => linkedTo(st, a, undefined, undefined, index).has(b) ? [] : null;
  const buildings = s.placed.map((p) => buildingFlow(s, rules, p, routeOf, view));
  const items: ItemFlow[] = rules.items.filter((i) => !i.tool).map((i) => {
    let stock = count(s.inventory, i.id);
    for (const p of s.placed) for (const st of p.store) if (st.id === i.id) stock += st.n;
    // the producers of this item: if they are all stopped, the first one says what blocks
    const producers = buildings.filter((b) => {
      const d = buildOf(rules, b.build);
      return (d?.extractor?.item === i.id || d?.workshop?.out.some((o) => o.id === i.id)) && b.status !== "building";
    });
    const stopped = producers.length > 0 && producers.every((b) => b.status === "blocked");
    return {
      item: i.id,
      name: i.name,
      producedPerMin: round1(perMinute(s, rules, i.id, "in")),
      consumedPerMin: round1(perMinute(s, rules, i.id, "out")),
      stock,
      blocker: stopped ? producers[0].why : null,
    };
  });
  // the pieces that went over each path tile in the last minute (the tiles nobody used are left out)
  const tiles: Record<string, number> = {};
  for (const k of Object.keys(s.traffic ?? {})) {
    const n = Math.round(trafficAt(s, rules, k) * 10) / 10;
    if (n >= 0.1 && s.paths[k]) tiles[k] = n;
  }
  return { items, buildings, tiles, ...(s.belts ? { belts: beltFlows(s, rules) } : {}) };
}

/** The item a depot holds most of (the first one on a tie), or null when it is empty. */
export function majorityOf(p: Placed): string | null {
  let best: string | null = null;
  let n = 0;
  for (const st of p.store) {
    if (st.n > n) {
      best = st.id;
      n = st.n;
    }
  }
  return best;
}

/** A mine that will soon live on what its seam gives slowly, or already does: a warning, it goes on. */
function seamWhy(rules: Rules, def: BuildDef | undefined, pieces?: number): Why | null {
  const ex = def?.extractor;
  if (!ex?.restPerMin || pieces === undefined) return null;
  if (pieces <= POCKET) return goneWhy(rules, ex);
  return pieces < ex.perMin * placesOf(def!) * 5 ? { code: "seam_low", vars: { n: Math.round(pieces), item: nameOf(rules, ex.item) } } : null;
}

/** How many people work at the building and how many are wanted; "crew_short" when the missing ones cannot come (everyone has a job). */
function buildingFlow(s: GameState, rules: Rules, p: Placed, routeOf: RouteFn, view?: WorldView): BuildingFlow {
  const core = buildingFlowCore(s, rules, p, routeOf, view);
  const def = buildOf(rules, p.build);
  // machines: a warning that does not stop the building (short of power, a jam at its door)
  const warn = core.status === "ok" && !core.why ? powerWhy(s, rules, p) ?? jamWhy(s, rules, p) ?? seamWhy(rules, def, core.left?.pieces) : null;
  const next = def?.extractor?.vein && p.built && view?.near ? nextVein(s, rules, p, extractorOf(def, p)!, view) : null;
  const f: BuildingFlow = { ...core, ...(warn ? { why: warn } : {}), ...(next ? { next } : {}) };
  if (!def || !p.built || placesOf(def, p) < 1) return f;
  const workers = s.citizens.filter((z) => z.job === p.id).length, wanted = wantedOf(def, p);
  const out: BuildingFlow = { ...f, workers, wanted };
  if (wanted > workers && !p.conf?.off && s.citizens.length > 0 && s.citizens.every((z) => z.job !== null)) {
    // nobody is free to come: with nobody at work the building stops, with someone it goes on slower than wanted
    return workers === 0 ? { ...out, status: "blocked", why: { code: "crew_short" } } : { ...out, why: out.why ?? { code: "crew_short" } };
  }
  return out;
}

function buildingFlowCore(s: GameState, rules: Rules, p: Placed, routeOf: RouteFn, view?: WorldView): BuildingFlow {
  const def = buildOf(rules, p.build);
  const ex = extractorOf(def, p);
  const left = ex && view?.near ? postLeft(s, rules, p, ex, view) : undefined;
  const base = {
    ...(left ? { left } : {}),
    id: p.id,
    build: p.build,
    name: def?.name ?? p.build,
    progress: p.progress,
    supply: p.supply,
    producedPerMin: round1(perMinute(s, rules, null, "in", p.id)),
    consumedPerMin: round1(perMinute(s, rules, null, "out", p.id)),
  };
  if (!p.built) {
    return { ...base, status: "building", why: { code: "under_construction", vars: { n: Math.round(p.progress * 100) } } };
  }
  const stopped = (why: Why): BuildingFlow => ({ ...base, status: "blocked", why });
  if (p.conf?.off) return stopped({ code: "switched_off" }); // the player turned it off
  const ok: BuildingFlow = { ...base, status: "ok", why: null };
  const dark = powerWhy(s, rules, p); // machines
  if (dark?.code === "no_power") return stopped(dark);
  const empty = generatorWhy(rules, p);
  if (empty) return stopped(empty);
  if (def?.role === "post") {
    // no plant to take: say so first (the worker, if any, waits or has left)
    if (p.empty && def.extractor && p.empty === goneCode(def.extractor)) return stopped(goneWhy(rules, def.extractor));
    if (p.empty) return stopped({ code: p.empty, vars: { item: rules.items.find((i) => i.id === def.extractor?.item)?.name ?? "" } });
    if (p.enough) return stopped(limitWhy(rules, p, s));
    const crew = s.citizens.filter((z) => z.job === p.id);
    if (crew.length) return crew.every((z) => z.why) ? stopped(crew[0].why!) : ok; // stopped only when nobody can work
    // nobody works here: the first citizen without a job tells why, else nobody lives here yet
    const idle = s.citizens.find((z) => z.job === null && z.why);
    return stopped(idle?.why ?? { code: "no_citizen" });
  }
  if (def?.planter) {
    // a field sows from the reserves: without a first seed it stays bare
    const seed = def.planter.item;
    // a growing building's nursery plants on its plantations only: all taken, it waits
    const of = p.part && s.placed.find((q) => q.id === p.part!.of), grove = of ? groveOf(of) : [];
    if (grove.length && grove.every((t) => s.planted?.[tileKey(t.x, t.y)])) return stopped({ code: of && buildOf(rules, of.build)?.grows?.kinds.find((k) => k.id === p.part!.kind)?.gives?.grove ? "plot_full" : "grove_full" });
    if (s.placed.some((q) => amountOf(q.store, seed) > 0 && buildOf(rules, q.build)?.role === "depot")) return ok;
    return stopped({ code: "no_seed", vars: { item: rules.items.find((i) => i.id === seed)?.name ?? seed } });
  }
  if (def?.role === "depot") {
    const fill = { majority: majorityOf(p), fill: Math.min(1, stockTotal(p) / Math.max(1, capacityOf(def, p))) };
    if (depotRoom(p, def) <= 0) return { ...stopped({ code: "depot_full", vars: { build: def.name } }), ...fill };
    return { ...ok, ...fill };
  }
  if (def?.workshop) {
    // the workshop says why it stands still (nobody, no path, no carrier, no input, output full)
    const code = workshopWhy(s, rules, p, routeOf);
    return code ? { ...stopped(code), workshop: workshopState(rules, p) } : { ...ok, workshop: workshopState(rules, p) };
  }
  if (def?.role === "school") {
    // a school teaches when its master is at work; the lesson itself is the research's business
    if (!s.citizens.some((z) => z.job === p.id)) return stopped(s.citizens.find((z) => z.job === null && z.why)?.why ?? { code: "no_citizen" });
    return ok;
  }
  if (def?.role === "relay") {
    // a relay works when carriers are posted to it; the first idle citizen tells why not
    const n = def.robots ? robotsOf(s, p.id) : s.citizens.filter((z) => z.job === p.id).length;
    if (n === 0) return stopped(s.citizens.find((z) => z.job === null && z.why)?.why ?? { code: "no_citizen" });
    // the deliveries of its carriers in the last minute
    const mine = (s.trips ?? []).filter((t) => t.relay === p.id && t.t >= s.time - rules.settings.windowSeconds);
    const per = 60 / rules.settings.windowSeconds;
    return { ...ok, porters: n, tripsPerMin: round1(mine.length * per), avgLoad: mine.length ? round1(mine.reduce((m, t) => m + t.n, 0) / mine.length) : 0 };
  }
  return ok;
}
