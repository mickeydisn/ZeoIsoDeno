/** The outpost of a village: its route, paid and laid from there, its growth, and what its panel reads. Pure. */
import type { Ctx } from "../ctx.ts";
import { revealed } from "../land/fog.ts";
import { builtOf } from "../kinds.ts";
import { lacking, spend } from "../goods/stock.ts";
import { nameOf } from "../rules/lookup.ts";
import { dealsOf, linkedStores, outpostSize, servedByTrain, tripSeconds } from "./deals.ts";
import { tradeWay, villageDoor } from "./path.ts";
import { tradePosts } from "./routes.ts";
import { layRoad } from "./trace.ts";
import type { OutpostView } from "./types.ts";
import type { OutpostSize } from "../types/world.ts";
import type { GameState, Placed, Rules, Stack, Why, WorldView } from "../types.ts";

export { servedByTrain } from "./deals.ts";

const villageOf = (s: GameState, rules: Rules, id: string) => {
  const def = rules.neighbours?.find((v) => v.id === id);
  return rules.settings.trade && !s.planet && def && def.age <= s.age ? def : null;
};

const short = (s: GameState, rules: Rules, cost: Stack[]): Why | null => {
  const miss = lacking({ s, rules, events: [] }, cost);
  return miss ? { code: "not_enough", vars: { item: nameOf(rules, miss.id), need: miss.need, have: miss.have } } : null;
};

/** Why the route cannot be opened (or laid again once cut) now, or null. Cheap: the search may still find no way. */
export function canOpen(s: GameState, rules: Rules, id: string, view?: WorldView): Why | null {
  const def = villageOf(s, rules, id);
  if (!def) return { code: "unknown" };
  const door = villageDoor(s, rules, id, view)!;
  if (!revealed(s, rules, door.x, door.y)) return { code: "in_fog" };
  if (!builtOf(s, rules, "depot").length) return { code: "trade_no_depot" };
  const old = s.tradeRoads?.[id];
  if (old && tradeWay(s, rules, null, id, view)) return { code: "trade_linked" };
  if (old?.work && s.roadWorks?.list.some((w) => w.id === old.work)) return { code: "trade_building" };
  return old ? null : short(s, rules, def.road);
}

/** Pays the route and lays what its road lacks. */
export function openRoute(c: Ctx, id: string): Why | null {
  const { s, rules } = c, no = canOpen(s, rules, id, c.view);
  if (no) return no;
  const old = s.tradeRoads?.[id];
  const road = tradeWay(s, rules, null, id, c.view) ? { work: 0, tiles: 0, nodes: [] } : layRoad(c, id);
  if ("why" in road) return road.why;
  if (!old) spend(c, rules.neighbours!.find((v) => v.id === id)!.road);
  const at = old?.at ?? c.view?.outpostAt?.(id)?.at;
  s.tradeRoads = { ...s.tradeRoads, [id]: { work: road.work, nodes: road.nodes, ...(at ? { at } : {}) } };
  c.events.push({ type: "roadTraced", id, tiles: road.tiles });
  return null;
}

const mostSize = (id: string, view?: WorldView): OutpostSize => view?.outpostAt?.(id)?.most ?? 3;

/** Why the outpost cannot grow now, or null. */
export function canGrow(s: GameState, rules: Rules, id: string, view?: WorldView): Why | null {
  const settings = rules.settings.trade;
  if (!villageOf(s, rules, id)) return { code: "unknown" };
  if (!s.tradeRoads?.[id]) return { code: "trade_closed" };
  if (s.age < settings!.growFrom) return { code: "trade_grow_age", vars: { n: settings!.growFrom } };
  const size = outpostSize(s, id), price = settings!.grow[size - 1];
  if (size >= mostSize(id, view) || !price) return { code: "trade_grown" };
  return short(s, rules, price);
}

export function growOutpost(c: Ctx, id: string): Why | null {
  const { s, rules } = c, no = canGrow(s, rules, id, c.view);
  if (no) return no;
  const size = outpostSize(s, id), next = (size + 1) as OutpostSize;
  spend(c, rules.settings.trade!.grow[size - 1]);
  const state = s.neighbours?.[id] ?? { trust: 0, trades: 0, nextAt: 0 };
  s.neighbours = { ...s.neighbours, [id]: { ...state, size: next } };
  c.events.push({ type: "outpostGrew", id, size: next });
  return null;
}

const postAt = (s: GameState, post?: Placed | number | null): Placed | null => typeof post === "number" ? s.placed.find((p) => p.id === post) ?? null : post ?? null;
const storesOf = (s: GameState, rules: Rules, from: Placed | null, view?: WorldView): Placed[] => linkedStores({ s, rules, events: [], view }, from);

/** The village as its panel shows it, seen from `post` (its number or itself; absent: from the city). `stores`: the reserves linked to it, when they are known. */
export function outpostView(s: GameState, rules: Rules, id: string, view?: WorldView, post?: Placed | number | null, stores?: Placed[]): OutpostView | null {
  const def = villageOf(s, rules, id), settings = rules.settings.trade!;
  if (!def) return null;
  const from = postAt(s, post);
  const way = tradeWay(s, rules, from, id, view), size = outpostSize(s, id), most = mostSize(id, view), open = !!s.tradeRoads?.[id];
  const deals = dealsOf(s, rules, id, stores ?? storesOf(s, rules, from, view));
  const posts = tradePosts(s, rules).flatMap((p) => {
    const route = p.trade?.find((r) => r.village === id);
    if (!route && p.id !== from?.id) return [];
    const workers = route?.workers ?? 0, away = (route?.trips ?? []).filter((t) => s.time < t.back);
    const hired = Math.min(workers, s.citizens.filter((z) => z.job === p.id).length);
    return [{ id: p.id, workers, hired, away: away.length, next: away.length ? Math.ceil(Math.min(...away.map((t) => t.back)) - s.time) : null }];
  });
  const by = servedByTrain(s, rules, id) ? "train" : open && way && posts.some((p) => p.workers) ? "foot" : "none";
  const on = deals.filter((d) => d.on && d.open);
  const why: Why | null = !open
    ? { code: "trade_closed" }
    : !way
    ? { code: "trade_no_path" }
    : by === "train"
    ? null
    : !tradePosts(s, rules).length
    ? { code: "trade_no_post" }
    : by === "none"
    ? { code: "trade_no_worker" }
    : !on.length
    ? { code: "trade_no_deal" }
    : on.every((d) => d.why)
    ? on[0].why
    : posts.some((p) => p.hired || p.away)
    ? null
    : { code: "trade_no_worker" };
  const price = settings.grow[size - 1];
  const station = s.mono?.stations.find((x) => x.village === id && x.with === undefined), line = s.mono?.lines.find((l) => l.trade === id);
  return {
    id,
    name: def.name,
    text: def.text,
    at: villageDoor(s, rules, id, view)!,
    size,
    most,
    open,
    linked: !!way,
    price: def.road,
    noOpen: canOpen(s, rules, id, view),
    grow: size < most && price ? { price, why: canGrow(s, rules, id, view) } : null,
    tiles: way?.tiles ?? 0,
    seconds: way ? tripSeconds(s, settings, id, way) : 0,
    deals,
    by,
    rail: { station: station?.id ?? null, line: line?.id ?? null, trains: line ? s.mono!.trains.filter((t) => t.line === line.id).length : 0 },
    posts,
    why,
  };
}

/** Every village of the ages reached. */
export function outpostViews(s: GameState, rules: Rules, view?: WorldView, post?: Placed | number | null): OutpostView[] {
  const from = postAt(s, post), stores = storesOf(s, rules, from, view);
  return (rules.neighbours ?? []).flatMap((v) => outpostView(s, rules, v.id, view, from, stores) ?? []);
}
