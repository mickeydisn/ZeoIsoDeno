/** Every block once, whatever the number of quarters that hold it, and the buildings placed alone. */
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";
import { eraModel } from "@iso-engine/game/sites/eraLook.ts";
import { footprintOf } from "@iso-engine/game/sites/footprints.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { type Configs, type Quarter, TYPE_NAMES, SORTS } from "./quarters.ts";
import { turnedLayout } from "./laid.ts";
import { cardLayout } from "./cut.ts";
import { type Block, giftsOf, blocksOfQuarter } from "./blocks.ts";

/** A block shown as an older quarter has it: the relay laid tile by tile has no one picture, that of age 2 is one scene. */
const SHOWN_FROM: Readonly<Record<string, string>> = { "store.relay": "grow_store2" };

/** A block once, whatever the number of configs that hold it: as the newest of them has it. */
export interface Entry extends Block {
  /** "<type>.<target>": its own address. */
  id: string;
  /** The newest quarter that holds it: its pictures are drawn from that config. */
  quarter: Quarter;
  /** Every quarter that holds it, the youngest first. */
  used: Quarter[];
  /** Every target it goes by in those quarters. */
  targets: string[];
  /** When another block shows the same name, age and type: what tells them apart. */
  twin?: string;
  /** A building out of the quarters: the label of its picture in the Asset Manager. It has no config. */
  label?: string;
}

/**
 * The buildings a player places alone, out of the quarters: those of the rules that do not grow and are still offered
 * (`hidden`: a quarter took their place; an id with a dot or "~": a recipe of a quarter).
 */
export function loneEntries(rules: Rules): Entry[] {
  const planet = (def: BuildDef) => rules.planets?.find((p) => p.id === def.planet)?.name;
  const defs = rules.builds.filter((b) => !b.grows && !b.hidden && !/[.~]/.test(b.id) && rules.ages.some((a) => a.id === b.age));
  return defs.map((def): Entry => {
    const quarter: Quarter = { config: `lone:${def.id}`, type: "lone", age: def.age, name: def.name, def };
    const model = eraModel(def, def.age), at = footprintOf(model);
    const gives = giftsOf({ target: def.id, name: def.name, gives: { beds: def.houses, capacity: def.capacity, work: def.porters ? { porters: def.porters } : def.workshop || def.extractor ? {} : undefined }, seats: def.seats } as GrowKind, undefined);
    const same = defs.some((o) => o !== def && o.name === def.name && o.age === def.age);
    return {
      id: `lone.${def.id}`,
      target: def.id,
      name: def.name,
      sort: "lone",
      size: at && at.w ? `${at.w} × ${at.h}` : "sans case",
      height: null,
      age: def.age,
      gives,
      tiles: [],
      quarter,
      used: [quarter],
      targets: [def.id],
      ...(same ? { twin: planet(def) ?? def.id } : {}),
      label: `bld_${model}`,
    };
  }).sort((a, b) => a.age - b.age || a.name.localeCompare(b.name, "fr"));
}

/** The four pictures of its sheet, the door side first, as the menu of the game shows it. */
const SHEET_TURNS = ["SE", "NE", "NW", "SW"];
export const loneLayout = (label: string, turn: number): LayoutTile[] => [{ x: 0, y: 0, items: [{ key: `${label}_${SHEET_TURNS[turn]}`, up: 0, ox: 0, oy: 0 }], solid: null }];

/** An entry after `turn` quarter turns, with a config or not. */
export const entryLayout = (configs: Configs, e: Entry, turn: number): LayoutTile[] =>
  e.label ? loneLayout(e.label, turn) : turnedLayout(configs.get(e.quarter.config)!, e.quarter, e, turn);

const layoutSign = (tiles: readonly LayoutTile[]) => JSON.stringify(tiles.map((t) => [t.x, t.y, ...t.items.map((i) => `${i.key}:${i.up}:${i.ox}:${i.oy}`)]).sort());

/**
 * Every block of every quarter, each once. Within a type, one target is one block, unless a later quarter gave it both
 * another name and another picture (the iron furnace, then the copper one). Two targets, of one type or two, are one block
 * when they have the same name, sort and picture.
 */
export function catalog(quarters: readonly Quarter[], configs: Configs): Entry[] {
  const found = new Map<string, { block: Block; quarter: Quarter }[]>();
  for (const q of [...quarters].sort((a, b) => a.age - b.age)) {
    for (const block of blocksOfQuarter(q, quarters, configs)) {
      const id = `${q.type}.${block.target}`;
      found.set(id, [...found.get(id) ?? [], { block, quarter: q }]);
    }
  }
  const sign = (e: { block: Block; quarter: Quarter }) => layoutSign(cardLayout(configs.get(e.quarter.config)!, e.quarter, e.block));
  const byType: Entry[] = [];
  for (const [id, list] of found) {
    const newest = list[list.length - 1], signs = new Map<string, typeof list>();
    for (const e of list) {
      const key = e.block.name === newest.block.name ? "" : sign(e) === sign(newest) ? "" : e.block.name;
      signs.set(key, [...signs.get(key) ?? [], e]);
    }
    for (const [key, same] of signs) {
      const last = same.find((e) => e.quarter.config === SHOWN_FROM[id]) ?? same[same.length - 1];
      byType.push({ ...last.block, age: Math.min(...same.map((e) => e.block.age)), id: key ? `${id}.${last.quarter.age}` : id, quarter: last.quarter, used: same.map((e) => e.quarter), targets: [last.block.target] });
    }
  }
  const same = new Map<string, Entry[]>();
  for (const e of byType) {
    const k = `${e.name}|${e.sort}`;
    same.set(k, [...same.get(k) ?? [], e]);
  }
  const out: Entry[] = [];
  for (const list of same.values()) {
    if (list.length === 1) {
      out.push(list[0]);
      continue;
    }
    const bySign = new Map<string, Entry[]>();
    for (const e of list) {
      const sign = layoutSign(cardLayout(configs.get(e.quarter.config)!, e.quarter, e));
      bySign.set(sign, [...bySign.get(sign) ?? [], e]);
    }
    for (const twins of bySign.values()) {
      const newest = twins.reduce((a, b) => b.quarter.age > a.quarter.age ? b : a);
      out.push({ ...newest, id: twins[0].id, age: Math.min(...twins.map((e) => e.age)), used: twins.flatMap((e) => e.used).sort((a, b) => a.age - b.age), targets: [...new Set(twins.flatMap((e) => e.targets))] });
    }
  }
  const shown = new Map<string, Entry[]>();
  for (const e of out) {
    const k = `${e.name}|${e.age}|${e.quarter.type}`;
    shown.set(k, [...shown.get(k) ?? [], e]);
  }
  for (const list of shown.values()) if (list.length > 1) for (const e of list) e.twin = formOf(e);
  const order = Object.keys(SORTS), types = Object.keys(TYPE_NAMES);
  return out.sort((a, b) => a.age - b.age || types.indexOf(a.quarter.type) - types.indexOf(b.quarter.type) || order.indexOf(a.sort) - order.indexOf(b.sort) || a.name.localeCompare(b.name, "fr"));
}

/** How a block is made and which quarters have it: "Bloc 2 × 2 · quartiers 4 à 6". */
function formOf(e: Entry): string {
  const ages = e.used.map((q) => q.age), from = Math.min(...ages), to = Math.max(...ages);
  const form = e.size !== "case par case" ? `Bloc ${e.size}` : e.sort === "grow" ? "Case par case" : "Terrain ouvert";
  return `${form} · ${from === to ? `quartier ${from}` : `quartiers ${from} à ${to}`}`;
}
