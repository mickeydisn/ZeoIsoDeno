/**
 * The "Biomes" part of a card, as data: what `harvestPlaces` (libs/engine/game/harvestBiomes.ts) found,
 * put into words. Pure.
 */
import { type BiomeShare, type HarvestPlaces, type Spread, spreadOf, type World } from "@iso-engine/game/harvestBiomes.ts";
import type { HarvestRule } from "@iso-engine/game/types.ts";
import { HOME } from "@iso-engine/game/planets.ts";

/** What the card needs to say where things grow. */
export interface Places {
  worlds: World[];
  of: (rule: HarvestRule) => HarvestPlaces;
  /** The home rule of a sheet and label, as the rules hold it. */
  rule: (sheet: string, label: unknown) => HarvestRule | undefined;
}

export interface Tag {
  name: string;
  color: string;
  /** "12 %", or "water's edge". */
  value: string;
}

export interface SpreadView {
  /** "All biomes", "3 biomes", "Does not appear on this map". */
  head: string;
  tags: Tag[];
  none: boolean;
}

export interface BiomeRow {
  name: string;
  sheet: string;
  label: string;
  /** Absent: the same as the list above. */
  spread?: SpreadView;
}

export interface BiomeBlock {
  title: string;
  /** What the numbers mean. */
  unit?: string;
  placed?: string;
  /** All the assets together. */
  total?: SpreadView;
  rows: BiomeRow[];
  elsewhere: { name: string; spread: SpreadView }[];
  notes: string[];
  warnings: string[];
}

export function percent(share: number): string {
  const p = share * 100;
  if (p < 0.05) return "<0.1 %";
  return `${p >= 9.95 ? Math.round(p) : Math.round(p * 10) / 10} %`;
}

const tag = (b: BiomeShare): Tag => ({ name: b.name, color: b.color, value: b.share === null ? "water's edge" : percent(b.share) });

export function spreadView(s: Spread): SpreadView {
  const n = s.biomes.length;
  const head = !n ? "Does not appear on this map" : s.all ? "All biomes" : `${n} biome${n > 1 ? "s" : ""}`;
  return { head, tags: s.biomes.map(tag), none: !n };
}

const same = (a: Spread, b: Spread) => JSON.stringify(spreadView(a)) === JSON.stringify(spreadView(b));

function unitOf(kind: Spread["kind"], world: World | undefined): string {
  const on = world ? ` At home: map ${world.map}, as a new game draws it.` : "";
  return (kind === "ore"
    ? `How often, not how much: of the ${world?.spread.cell} × ${world?.spread.cell} tile squares centred in a biome, the share that gets a patch (before patches too close to another are dropped).`
    : "How often, not how much: the share of a biome's open ground (away from water) that grows it.") + on;
}

/** The notes of an ore: its start patch, how near the start it may be. */
function oreNotes(world: World, labels: string[]): string[] {
  const s = world.spread, out: string[] = [];
  if (labels.some((l) => s.startOres.has(l))) out.push("A patch is also always put near the start, whatever the biome.");
  const from = Math.max(0, ...labels.map((l) => s.oreFrom.get(l) ?? 0));
  if (from) out.push(`Scattered patches: never nearer the start than ${from} tiles.`);
  if (labels.some((l) => /_(mid|low)$/.test(l))) out.push("Outer rings of the same patches as the rich ore.");
  return out;
}

/** The card of a harvest rule. */
export function harvestBlock(places: Places, rule: HarvestRule, itemName: (id: string) => string): BiomeBlock {
  const p = places.of(rule), home = places.worlds.find((w) => w.id === HOME);
  const block: BiomeBlock = { title: "Biomes", rows: [], elsewhere: [], notes: [], warnings: [] };
  if (p.placed) return { ...block, placed: `Placed by the game: ${p.placed}` };
  if (!p.assets.length) return { ...block, warnings: ["No plant or rock of the sheet is left to this rule: it never applies."] };
  const star = !rule.label || rule.label.endsWith("*");
  const shared = p.assets.every((a) => same(a.home, p.assets[0].home));
  block.unit = unitOf(p.total.kind, home);
  // one asset, or all alike: its list once on top
  block.total = spreadView(shared ? p.assets[0].home : p.total);
  if (star || p.assets.length > 1) {
    block.rows = p.assets.map((a) => ({ name: a.label, sheet: rule.sheet, label: a.label, ...(shared ? {} : { spread: spreadView(a.home) }) }));
    if (p.assets.length > 1) block.notes.push(shared ? "Each of these has the list above, with those shares." : "The list on top adds them all up.");
  } else block.rows = [{ name: p.assets[0].label, sheet: rule.sheet, label: p.assets[0].label }];
  const dead = p.assets.filter((a) => !a.home.biomes.length).map((a) => a.label);
  if (dead.length && dead.length === p.assets.length) block.warnings.push("Nothing of this rule grows at home.");
  else if (dead.length) block.warnings.push(`Grows nowhere at home: ${dead.join(", ")}.`);
  if (home && p.total.kind === "ore") block.notes.push(...oreNotes(home, p.assets.map((a) => a.label)));
  block.elsewhere = p.elsewhere.map((e) => ({ name: `${e.name} (map ${e.map})`, spread: spreadView(e.spread) }));
  for (const r of p.replaced) block.notes.push(r.gives ? `On ${r.name} it gives ${itemName(r.gives)} instead.` : `On ${r.name} it gives nothing.`);
  if (p.taken.length) block.notes.push(`${p.taken.length} more of ${rule.label ?? rule.sheet} go to a more precise rule: ${p.taken.join(", ")}.`);
  return block;
}

/** A short line: the whole list when it is short, else the first ones and how many more. */
export function shortList(s: Spread): string {
  if (!s.biomes.length) return "not on this map";
  if (s.all) return "All biomes";
  const names = s.biomes.slice(0, 3).map((b) => `${b.name} ${tag(b).value}`), more = s.biomes.length - names.length;
  return names.join(", ") + (more > 0 ? `, +${more} more` : "");
}

export interface PlanetRule {
  planet: { id: string; name: string };
  rule: HarvestRule;
}

/** What planets gather by their own rules, one line a planet and resource (the sizes of an ore together). */
export function planetLines(places: Places, rules: PlanetRule[], name: (r: PlanetRule) => string): BiomeBlock["elsewhere"] {
  const groups = new Map<string, PlanetRule[]>();
  for (const r of rules) {
    const key = `${r.planet.id} ${r.rule.gives?.id}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(r);
  }
  return [...groups.values()].flatMap((list) => {
    const world = places.worlds.find((w) => w.id === list[0].planet.id);
    return world ? [{ name: name(list[0]), spread: spreadView(spreadOf(world, list.flatMap((r) => r.rule.label ?? []))) }] : [];
  });
}
