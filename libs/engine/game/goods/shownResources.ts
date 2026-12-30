/**
 * Which resources a building shows as icons, the same on the iso view and on the maps (only the
 * choice is shared: each view places them its own way). Pure.
 */
import { roomContext } from "../quarters/room.ts";
import { counted } from "../growing/free.ts";
import { type Crew, crewOfPlaces, crewsByJob } from "../people/crewShown.ts";
import { capacityByAge, capacityOf, extractorOf, planterOf } from "../sites/levels.ts";
import { buildOf, openBuilds } from "../rules/lookup.ts";
import { type AgePlaces, holdsAge, placesByAge, placesName, sortOf, storeLines } from "./stacks.ts";
import { tickedBuilds } from "../work/tableWork.ts";
import type { GameState, Placed, Rules, Stack } from "../types.ts";
import { growSize, levelOffer, upgradeBill } from "../sites/upgrade.ts";
import { growMissing } from "../growing/pay.ts";
import { stockOf } from "../roads/roads.ts";
import { bedsOf } from "../research/effects.ts";
import { targets } from "../sites/upgradeChange.ts";
import { growRoom } from "../growing/room.ts";

/** What it is set to (the sorting arm, the reserve) or what it makes, if there is such a thing. */
export function shownOver(rules: Rules, p: Placed): string | null {
  const def = buildOf(rules, p.build);
  if (!def || !p.built) return null;
  if (def.arm || def.role === "depot") return p.conf?.only?.[0] ?? null;
  return def.workshop?.out[0]?.id ?? def.extractor?.item ?? null;
}

/** As `shownOver`; a building with nothing set nor made shows what it holds, the two biggest stacks. */
export function shownOrHeld(rules: Rules, p: Placed): string[] {
  const set = shownOver(rules, p);
  if (set) return [set];
  if (!p.built) return [];
  const biggest = (list: Stack[] | undefined) => (list ?? []).filter((s) => s.n > 0).sort((a, b) => b.n - a.n).slice(0, 2).map((s) => s.id);
  const store = biggest(p.store);
  return store.length ? store : biggest(p.input);
}

/** The detail view of Iso game 2: nothing, what the storages keep, or what the buildings make and who lives there. */
export type DetailMode = "off" | "stores" | "recipes";

const MODES: readonly DetailMode[] = ["off", "stores", "recipes"];

/** The next one, as Alt goes round them. */
export const nextMode = (m: DetailMode): DetailMode => MODES[(MODES.indexOf(m) + 1) % MODES.length];

/** As the browser keeps it: "0", "1", "2". The "1" of the two-state view is the storages. */
export const savedMode = (m: DetailMode): string => String(MODES.indexOf(m));
export const loadMode = (saved: string | null): DetailMode => MODES[Number(saved)] ?? "off";

/** A storage (reserve, depot, sorting arm): its filter, else the biggest stacks it holds. Nothing for another building. */
export function storeShown(rules: Rules, p: Placed): string[] {
  const def = buildOf(rules, p.build);
  return def && (def.arm || def.role === "depot") ? shownOrHeld(rules, p) : [];
}

/** What it is set to make: every ticked recipe of a worked table, the outputs of a workshop, what a post takes or plants. */
export function madeBy(rules: Rules, p: Placed): string[] {
  const def = buildOf(rules, p.build);
  if (!def || !p.built) return [];
  if (def.tableOf) return tickedBuilds(rules, p).flatMap((b) => b.workshop!.out.map((o) => o.id));
  if (def.workshop) return def.workshop.out.map((o) => o.id);
  const item = extractorOf(def, p)?.item ?? planterOf(def, p)?.item;
  return item ? [item] : [];
}

/** The products of one place, or of the places making the same ones. `crew`: null where nobody is taken. */
export interface MadeLine {
  items: string[];
  crew: Crew | null;
}

/**
 * Where a building stands in its evolution, as its tab "Amélioration" tells it. `slots`: the pieces of a composed one
 * (`open`: one can be added now). `rise`: a level or a better building can be ordered, "lacking" while the bag and
 * the reserves together do not hold its price (the builders bring it from there). `busy`: an order of growth or of improvement is under way. The ground is not looked at.
 */
export interface Evolution {
  slots: { done: number; ordered: number; max: number; open: boolean } | null;
  rise: "ready" | "lacking" | null;
  busy: boolean;
}

/** Something the player can do about it: what gives a box to a building with nothing else to say. */
const toDo = (e: Evolution | undefined): boolean => !!e && (!!e.slots?.open || e.rise !== null);

/** By building (a composed one with its parts), those with something to tell. Not for every frame: the view keeps it. */
export function evolutionOf(rules: Rules, s: GameState): Map<number, Evolution> {
  const out = new Map<number, Evolution>();
  let open: Set<string> | undefined;
  const offered = (id: string) => (open ??= new Set(openBuilds(s, rules).map((b) => b.id))).has(id);
  const stock = new Map<string, number>();
  const have = (id: string) => stock.get(id) ?? (stock.set(id, stockOf(s, rules, id)), stock.get(id)!);
  const held = (cost: Stack[]) => cost.every((c) => have(c.id) >= c.n);
  for (const p of s.placed) {
    const def = buildOf(rules, p.build), id = p.part?.of ?? p.id;
    if (!def || !p.built) continue;
    const e = out.get(id) ?? { slots: null, rise: null, busy: false };
    const offers: boolean[] = [];
    // one improvement at a time: while one waits, nothing else is offered for this building
    if (p.rise) e.busy = true;
    else {
      // a level of an age not reached is not offered yet
      const level = levelOffer(s, rules, p);
      if (level && !level.why) offers.push(held(level.next.cost));
      for (const t of targets(rules, p, "upgrade")) if (offered(t)) offers.push(held(upgradeBill(rules, def, buildOf(rules, t)!).pay));
    }
    if (offers.includes(true)) e.rise = "ready";
    else if (offers.length) e.rise ??= "lacking";
    const size = def.grows && p.grow ? growSize(s, rules, p) : null;
    if (size) {
      const units = p.grow!.order?.units ?? [], room = growRoom(def.grows!, p.grow!.done, units, s.unlocks, size.max, roomContext(s, rules, p));
      const done = counted(def.grows, p.grow!.done), ordered = room.total - done;
      // its first pieces still going up count as an order
      const busy = ordered > 0 || !p.grow!.grown.length;
      if (busy) e.busy = true;
      e.slots = { done, ordered, max: size.max, open: !busy && room.next.length > 0 };
    }
    if (e.slots || e.rise || e.busy) out.set(id, e);
  }
  return out;
}

/**
 * One box of the recipes view. `carriers`: those who carry from it. `homes`: the beds and who lives in them, null for a
 * building with no bed. `need`: what an order of growth still waits for. `evo`: the line at its top.
 */
export interface RecipeBox {
  p: Placed;
  lines: MadeLine[];
  carriers: Crew | null;
  homes: { lived: number; beds: number } | null;
  need: string[];
  evo?: Evolution;
}

/**
 * One box for each building that has something to say: a growing building and its parts make one, on the building.
 * `evolution` (from `evolutionOf`): adds the line at the top, alone when there is something to do.
 */
export function recipeBoxes(rules: Rules, s: GameState, evolution?: ReadonlyMap<number, Evolution>): RecipeBox[] {
  const lived = new Map<number, number>();
  for (const z of s.citizens) if (z.homeless === undefined) lived.set(z.home, (lived.get(z.home) ?? 0) + 1);
  const crews = crewsByJob(s);
  type Places = { p: Placed; def: NonNullable<ReturnType<typeof buildOf>> }[];
  const boxes = new Map<number, { box: RecipeBox; made: Map<string, { items: string[]; places: Places }>; relays: Places }>();
  for (const p of s.placed) {
    if (p.part) continue;
    const need = p.grow?.order ? growMissing(rules, p, p.input).slice(0, 3).map((x) => x.id) : [];
    boxes.set(p.id, { box: { p, lines: [], carriers: null, homes: null, need }, made: new Map(), relays: [] });
  }
  for (const p of s.placed) {
    const at = boxes.get(p.part?.of ?? p.id), def = buildOf(rules, p.build);
    if (!at || !def) continue;
    const items = madeBy(rules, p);
    if (items.length) {
      const key = items.join(), line = at.made.get(key) ?? { items, places: [] };
      line.places.push({ p, def });
      at.made.set(key, line);
    }
    if (p.built && def.role === "relay") at.relays.push({ p, def });
    const beds = bedsOf(s, rules, p), here = lived.get(p.id) ?? 0;
    if (!beds && !(here && def.houses)) continue;
    const h = at.box.homes ??= { lived: 0, beds: 0 };
    h.lived += here, h.beds += beds;
  }
  return [...boxes.values()].flatMap(({ box, made, relays }) => {
    box.lines = [...made.values()].map((l) => ({ items: l.items, crew: crewOfPlaces(l.places, crews) }));
    box.carriers = crewOfPlaces(relays, crews);
    const evo = evolution?.get(box.p.id);
    if (evo) box.evo = evo;
    return box.lines.length || box.carriers || box.homes || box.need.length || toDo(evo) ? [box] : [];
  });
}

/**
 * One line of a storage's list; `item` null: the total of a storage nothing is chosen in, or the line of an age with what it holds
 * (`held`, the biggest first, `more` of them not shown). `dim`: inside, no longer chosen, or with no place of its age.
 */
export interface StoreRow {
  item: string | null;
  text: string;
  dim: boolean;
  held?: { item: string; n: number }[];
  more?: number;
}

/** Items shown under the line of an age. */
const HELD_BY_AGE = 6;

/** A line for each age the places are sorted by, then for each block with a list of its own, with what lies in them; last, what has no place. */
function ageRows(rules: Rules, places: readonly Placed[]): StoreRow[] {
  const lines = new Map<string, { rank: number; places: number; held: number; items: Map<string, number> }>(), lost = new Map<string, number>();
  const at = (p: Placed, x: AgePlaces) => {
    // the ages, the blocks with a list, the places for any item
    const name = placesName(rules, p, x), rank = x.accepts ? 1000 : x.age;
    return lines.get(name) ?? lines.set(name, { rank, places: 0, held: 0, items: new Map() }).get(name)!;
  };
  const add = (to: Map<string, number>, id: string, n: number) => to.set(id, (to.get(id) ?? 0) + n);
  for (const p of places) {
    const sorts = placesByAge(rules, p);
    for (const x of sorts) at(p, x).places += x.places, at(p, x).held += x.held;
    for (const { id, n } of p.store) {
      if (n <= 0) continue;
      const to = holdsAge(rules, p, id) && sortOf(rules, sorts, id);
      add(to ? at(p, to).items : lost, id, n);
    }
  }
  const row = (text: string, items: Map<string, number>, dim: boolean): StoreRow => {
    const held = [...items].map(([item, n]) => ({ item, n })).sort((a, b) => b.n - a.n);
    return { item: null, text, dim, held: held.slice(0, HELD_BY_AGE), more: Math.max(0, held.length - HELD_BY_AGE) };
  };
  const rows = [...lines].sort((a, b) => a[1].rank - b[1].rank).map(([name, x]) => row(`${name}  ${x.held} / ${x.places}`, x.items, false));
  if (lost.size) rows.push(row("Sans place", lost, true));
  return rows;
}

/** Lines shown of what a storage with nothing chosen holds. */
const HELD_LINES = 5;

/** The lines of a storage (`places`: its depots, several for a growing one). */
export function storeRows(rules: Rules, places: readonly Placed[]): StoreRow[] {
  const chosen = places.some((p) => p.conf?.stacks);
  if (!chosen && places.some((p) => capacityByAge(buildOf(rules, p.build), p).some((x) => x.accepts || x.age !== Infinity))) return ageRows(rules, places);
  const all = new Map<string, { have: number; max: number | null }>();
  for (const p of places) {
    for (const l of storeLines(rules, p)) {
      const at = all.get(l.item);
      if (!at) all.set(l.item, { have: l.have, max: l.max });
      else at.have += l.have, at.max = at.max === null && l.max === null ? null : (at.max ?? 0) + (l.max ?? 0);
    }
  }
  const lines = [...all].map(([item, l]) => ({ item, ...l }));
  if (chosen) {
    // the chosen ones in the player's order, then what waits to be taken
    return [...lines.filter((l) => l.max !== 0), ...lines.filter((l) => l.max === 0 && l.have > 0)]
      .map((l) => ({ item: l.item, text: l.max ? `${l.have} / ${l.max}` : String(l.have), dim: l.max === 0 }));
  }
  const held = lines.filter((l) => l.have > 0).sort((a, b) => b.have - a.have);
  const total = held.reduce((n, l) => n + l.have, 0), room = places.reduce((n, p) => n + capacityOf(buildOf(rules, p.build), p), 0);
  const rows: StoreRow[] = held.slice(0, HELD_LINES).map((l) => ({ item: l.item, text: String(l.have), dim: false }));
  if (total || room) rows.push({ item: null, text: `${total} / ${room}`, dim: false });
  return rows;
}

/** One list for each storage that stands (not the sorting arms); `cells`: those of the whole building. */
export function storeLists(rules: Rules, placed: readonly Placed[]): { p: Placed; cells: Placed["cells"]; rows: StoreRow[] }[] {
  const depots = new Map<number, Placed[]>();
  for (const p of placed) {
    const def = buildOf(rules, p.build);
    if (!p.built || !def || def.arm || def.role !== "depot") continue;
    const id = p.part?.of ?? p.id, list = depots.get(id);
    if (list) list.push(p);
    else depots.set(id, [p]);
  }
  if (!depots.size) return [];
  const heads = new Map<number, Placed>(), parts = new Map<number, Placed[]>();
  for (const p of placed) {
    if (!p.part) heads.set(p.id, p);
    else if (depots.has(p.part.of)) parts.set(p.part.of, [...parts.get(p.part.of) ?? [], p]);
  }
  return [...depots].flatMap(([id, places]) => {
    const p = heads.get(id) ?? places[0], rows = storeRows(rules, places);
    return rows.length ? [{ p, cells: parts.has(id) ? [p, ...parts.get(id)!].flatMap((q) => q.cells) : p.cells, rows }] : [];
  });
}
