/**
 * What the two cards of the right column say: the people, and the goods owned, by group. Pure: nothing is changed.
 */
import type { GameState, Rules } from "@iso-engine/game/types.ts";

/** The groups, in the order shown. */
export const GROUPS = [
  { id: "food", label: "Nourriture" },
  { id: "wood", label: "Bois et fibres" },
  { id: "earth", label: "Pierre et terre" },
  { id: "metal", label: "Métaux et combustibles" },
  { id: "made", label: "Matériaux fabriqués" },
  { id: "tools", label: "Outils" },
  { id: "lore", label: "Savoir" },
  { id: "other", label: "Divers" },
] as const;
export type GroupId = typeof GROUPS[number]["id"];

/** The rules give no sort to an item: food is in `settings.foods`, a tool says `tool`, the others are listed here. */
const LISTED: [GroupId, string][] = [
  ["food", "egg grain milk salt preserves ration"],
  ["wood", "wood fiber rope thatch flax wool hide leather cloth plank beam sawdust resin peg seed_tree"],
  ["earth", "stone cutstone gravel sand clay brick ash lime concrete coral selenite"],
  ["metal", "iron_ore iron_ingot copper_ore copper_ingot bronze_ingot steel alloy coal charcoal crude_oil fuel rocket_fuel"],
  ["made", "nail torch basket bucket pot hinge lamp tar glass sea_glass wheel pulley compass crate can gear pipe boiler_part piston machine_part rail sleeper wagon locomotive wire magnet dynamo crystal bulb battery radio solar_fixed plastic circuit hull engine moon_lens moon_cell"],
  ["lore", "tablet bark soot scroll paper book chart blueprint ink dispatch tape chip"],
  // the pieces of the capsule, broken or repaired
  ["other", "beacon_broken beacon_fixed porthole_broken porthole_fixed tank_broken tank_fixed nozzle_broken nozzle_fixed solar_broken flightcomputer_broken flightcomputer_fixed navcore_broken navcore_fixed"],
];
const BY_ID = new Map(LISTED.flatMap(([group, ids]) => ids.split(" ").map((id) => [id, group] as const)));

/** The group of an item; null: nobody placed it (it is shown in "Divers"). */
export function placedGroup(rules: Rules, id: string): GroupId | null {
  if (rules.settings.foods?.includes(id)) return "food";
  if (rules.items.find((i) => i.id === id)?.tool) return "tools";
  return BY_ID.get(id) ?? null;
}

export interface Held { bag: number; store: number }

/** What is owned, item by item, in one pass: the bag, and the built reserves (the same count as `stockOf`). */
export function totals(s: GameState, rules: Rules): Map<string, Held> {
  const out = new Map<string, Held>();
  const put = (id: string, key: keyof Held, n: number) => {
    const held = out.get(id) ?? { bag: 0, store: 0 };
    held[key] += n;
    out.set(id, held);
  };
  for (const slot of s.inventory.slots) put(slot.id, "bag", slot.n);
  const reserves = new Set(rules.builds.filter((b) => b.role === "depot").map((b) => b.id));
  for (const p of s.placed) if (p.built && reserves.has(p.build)) for (const st of p.store) put(st.id, "store", st.n);
  return out;
}

export interface StockItem extends Held { id: string; name: string; n: number }
export interface StockGroup { id: GroupId; label: string; items: StockItem[] }

/** The groups that hold something, the items in the order of the rules: nothing moves when a count changes. */
export function stockGroups(s: GameState, rules: Rules): StockGroup[] {
  const held = totals(s, rules), by = new Map<GroupId, StockItem[]>();
  const take = (id: string, name: string) => {
    const h = held.get(id);
    held.delete(id);
    if (!h || h.bag + h.store <= 0) return;
    const group = placedGroup(rules, id) ?? "other", list = by.get(group) ?? [];
    list.push({ id, name, n: h.bag + h.store, ...h });
    by.set(group, list);
  };
  for (const i of rules.items) take(i.id, i.name);
  // held, but the rules no longer say it
  for (const id of [...held.keys()].sort()) take(id, id);
  return GROUPS.flatMap((g) => by.has(g.id) ? [{ ...g, items: by.get(g.id)! }] : []);
}

/** "950", "1,2 k", "12 k": cut, never rounded up. */
export function shortNumber(n: number): string {
  if (n < 1000) return String(n);
  const [unit, size] = n < 1e6 ? ["k", 1e3] as const : ["M", 1e6] as const;
  const v = n < size * 10 ? Math.floor(n / (size / 10)) / 10 : Math.floor(n / size);
  return `${String(v).replace(".", ",")}\u00a0${unit}`;
}

const full = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");

/** Said on hover: the name, the total, and where it is. */
export const itemTitle = (i: StockItem): string => `${i.name} : ${full(i.n)} (sac ${full(i.bag)}, réserves ${full(i.store)})`;

/** The people of the village, and those without work (the same counts as the window "Ville"). */
export function peopleLine(s: GameState): { total: string; idle: string; free: number } {
  const n = s.citizens.length, free = s.citizens.filter((z) => z.job === null).length;
  return { total: `${n} ${n > 1 ? "habitants" : "habitant"}`, idle: !n ? "" : free ? `${free} sans travail` : "tous au travail", free };
}
