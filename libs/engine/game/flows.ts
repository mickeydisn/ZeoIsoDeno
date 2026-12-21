/**
 * Everything has a flow you can see: what each item makes and uses per minute, what is in
 * stock, and what blocks it; what each building makes and uses, and why it stands still.
 *
 *   flows(state, rules) -> { items, buildings }
 *
 * Pure: it only reads the state. The numbers are measured over the last minute
 * (`settings.windowSeconds`), not promised by the rules.
 */
import { count } from "./inventory.ts";
import { centerOf, tileKey } from "./graph.ts";
import { buildOf, harvestRuleFor } from "./rules.ts";
import { perMinute } from "./stats.ts";
import { depotRoom, postsFactor, stockTotal } from "./walking.ts";
import { workshopWhy } from "./workshops.ts";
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
  /** Relay: how many carriers work from it. */
  porters?: number;
}

/** How many citizens can work at a building at the same time. */
export const placesOf = (def: BuildDef): number => def.role === "relay" ? def.porters ?? 1 : def.role === "post" || def.workshop ? 1 : 0;

/** What a post reaches when its middle is at `mid`: the tiles that still hold its item, and the pieces in them. */
export function reachOf(s: GameState, rules: Rules, mid: Point, ex: ExtractorDef, view: WorldView): { tiles: Point[]; pieces: number } {
  const tiles: Point[] = [];
  let pieces = 0;
  for (const pl of view.near!(mid.x, mid.y, ex.radius)) {
    const rule = harvestRuleFor(rules, pl.sheet, pl.label);
    if (rule?.gives?.id !== ex.item) continue;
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
  const pace = ex.perMin * postsFactor(s, rules);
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

/**
 * `view` (optional) lets a mine tell what is left under it: without it `left` is absent.
 */
export function flows(s: GameState, rules: Rules, view?: WorldView): { items: ItemFlow[]; buildings: BuildingFlow[] } {
  const buildings = s.placed.map((p) => buildingFlow(s, rules, p, view));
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
  return { items, buildings };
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

function buildingFlow(s: GameState, rules: Rules, p: Placed, view?: WorldView): BuildingFlow {
  const def = buildOf(rules, p.build);
  const left = def?.extractor && view?.near ? postLeft(s, rules, p, def.extractor, view) : undefined;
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
  const ok: BuildingFlow = { ...base, status: "ok", why: null };
  if (def?.role === "post") {
    // no plant to take: say so first (the worker, if any, waits or has left)
    if (p.empty) return stopped({ code: p.empty, vars: { item: rules.items.find((i) => i.id === def.extractor?.item)?.name ?? "" } });
    const worker = s.citizens.find((z) => z.id === p.worker);
    if (worker) return worker.why ? stopped(worker.why) : ok;
    // nobody works here: the first citizen without a job tells why, else nobody lives here yet
    const idle = s.citizens.find((z) => z.job === null && z.why);
    return stopped(idle?.why ?? { code: "no_citizen" });
  }
  if (def?.role === "depot") {
    const fill = { majority: majorityOf(p), fill: Math.min(1, stockTotal(p) / Math.max(1, def.capacity ?? 1)) };
    if (depotRoom(p, def) <= 0) return { ...stopped({ code: "depot_full", vars: { build: def.name } }), ...fill };
    return { ...ok, ...fill };
  }
  if (def?.workshop) {
    // the workshop says why it stands still (nobody, no path, no carrier, no input, output full)
    const code = workshopWhy(s, rules, p);
    return code ? { ...stopped(code), workshop: workshopState(rules, p) } : { ...ok, workshop: workshopState(rules, p) };
  }
  if (def?.role === "relay") {
    // a relay works when carriers are posted to it; the first idle citizen tells why not
    const n = s.citizens.filter((z) => z.job === p.id).length;
    if (n === 0) return stopped(s.citizens.find((z) => z.job === null && z.why)?.why ?? { code: "no_citizen" });
    return { ...ok, porters: n };
  }
  return ok;
}
