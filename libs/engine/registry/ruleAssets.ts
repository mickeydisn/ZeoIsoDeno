/**
 * Every asset the game rules of Iso game 2 can show, with what asks for it. Read from the rules and the building
 * configs alone, by the game's own choice of pictures (ruleModels, buildingPictures, trades, herds). Pure.
 *
 * `required`: no picture there, nothing drawn. `optional`: laid over a building, which not every model has.
 * `kinds`: ways drawn by pieces of their shape, by the start of their labels.
 */
import { itemAsset } from "../asset/assetLabel.ts";
import { imageAtRow, rowOutside, slotRows } from "../asset/manager/model.ts";
import type { SheetInfo } from "../asset/manager/types.ts";
import type { TypeAssetGroupConfig } from "../asset/sheetConfig.ts";
import { orePicture, regrowPicture } from "../asset/isoLife/nature.ts";
import { plantPicture } from "../asset/isoLife/trees.ts";
import { WILD_KINDS } from "../game/nourriture.ts";
import { PATH_KINDS } from "../game/roads.ts";
import { CRAFTS } from "../game/sailing.ts";
import { tradeOf } from "../game/trades.ts";
import type { Rules } from "../game/types.ts";
import { tilesOf } from "../generator/building/assets/model.ts";
import type { BuildingConfig } from "../generator/building/types.ts";
import { isOre } from "../generator/map/plants.ts";
import { ROCKET } from "../generator/voxelBuilding/placeable/drawnApart.ts";
import { STAGED_MODELS } from "../generator/voxelBuilding/placeable/isoViaduct.ts";
import { ruleModels } from "../generator/voxelBuilding/placeable/ruleModels.ts";

/** Label (or config name) -> what asks for it. */
export type Asks = Map<string, Set<string>>;

export interface RuleAssets {
  required: Asks;
  optional: Asks;
  kinds: Asks;
  /** Building configs the rules name and nobody has. */
  noConfig: Asks;
}

const ask = (out: Asks, label: string, from: string) => out.set(label, (out.get(label) ?? new Set()).add(from));

/** Gestures the page draws: of a trade, of a beast. */
const GESTURES = ["stand", "walk", "carry", "sit", "work"];
const BEAST_GESTURES = ["stand", "walk", "eat", "lie"];
/** Kinds drawn with the pictures of another (apps/game-iso2/web/js/play/beasts.ts). */
const DRAWN_AS: Record<string, string> = { goat: "sheep" };

/** A key the game would find no picture for: who asks for it, and why if known. */
export interface MissingAsset {
  key: string;
  from: string[];
  why: string;
}

/**
 * The keys of `asked` that no sheet draws: in no group, in a group whose PNG is not in the folder, or cut below the
 * last row of its sheet.
 */
export function missingAssets(asked: Asks, groups: readonly TypeAssetGroupConfig[], sheets: readonly SheetInfo[]): MissingAsset[] {
  const png = new Map(sheets.map((s) => [s.path.replace(/\/+$/, ""), s]));
  /** Label -> "" (drawn), else what is wrong. */
  const found = new Map<string, string>();
  for (const g of groups) {
    const sheet = png.get(g.src.replace(/\/+$/, ""));
    for (const row of slotRows(undefined, g)) {
      const image = g.images[imageAtRow(g, row)];
      if (!image || found.get(image.label) === "") continue;
      found.set(image.label, !sheet ? `sheet missing: ${g.src}` : rowOutside(sheet, g, row) ? `below the last row of ${g.src}` : "");
    }
  }
  const names = new Set(groups.map((g) => g.group));
  const why = (key: string) => {
    const single = `Single_${key.replace(/^(bld|base|fill|lit|lvl|part|stage)_/, "").replace(/_\d+$/, "")}`;
    return found.get(key) ?? (names.has(single) ? `not in the sheet of ${single}` : "no sheet has this key");
  };
  return [...asked].flatMap(([key, from]) => {
    const reason = why(key);
    return reason ? [{ key, from: [...from], why: reason }] : [];
  }).sort((a, b) => a.key.localeCompare(b.key));
}

/** `fileOf(section, id)`: the rules file that writes this entry. */
export function ruleAssets(rules: Rules, configs: ReadonlyMap<string, BuildingConfig>, fileOf: (section: string, id: string) => string): RuleAssets {
  const out: RuleAssets = { required: new Map(), optional: new Map(), kinds: new Map(), noConfig: new Map() };
  const need = (label: string, from: string) => ask(out.required, label, from);
  const build = (id: string, name: string) => `${fileOf("builds", id)}: building "${name}"`;

  // the site and the town's small things: what ruleModels gives for no build at all
  const common = new Set(ruleModels([], rules.items).map((m) => m.model));
  // ---- buildings: every model they can show, age by age
  for (const def of rules.builds) {
    const from = build(def.id, def.name);
    for (const { model } of ruleModels([def], rules.items)) {
      if (common.has(model) || model === ROCKET) continue;
      need(`bld_${model}`, from);
      for (let n = 1; n <= 4; n++) ask(out.optional, `fill_${model}_${n}`, from);
      for (let n = 2; n <= (def.levels?.length ?? 0) + 1; n++) ask(out.optional, `lvl_${model}_${n}`, `${from} level ${n}`);
      ask(out.optional, `lit_${model}`, from);
      if (def.stages && STAGED_MODELS.includes(model)) for (const n of [1, 2, 3]) need(`stage_${model}_${n}`, `${from} stage ${n}`);
    }
    if (def.role === "fire") need("fx_fire", from);
    if (def.role === "launchpad" && rules.launch) need(`bld_${ROCKET}`, from);
    if (def.herd) for (const g of BEAST_GESTURES) need(`beast_${DRAWN_AS[def.herd.kind] ?? def.herd.kind}_${g}`, `${from} (pen)`);
    if (def.role === "relay") for (const l of ["veh_charrette", "beast_horse_walk"]) need(l, `${from} (carts)`);
    if (def.robots) need("veh_robot_porteur", from);
    if (def.planter) {
      const { label } = def.planter;
      const labels = isOre(label) ? [label, orePicture(label, 0.4)] : [label];
      for (const l of labels) for (let x = 0; x < 24; x++) need(itemAsset(plantPicture(l, x, x * 7, [110, 150, 70])), `${from} (plants)`);
      for (const share of [0.2, 0.7]) {
        const left = regrowPicture(def.planter.sheet, label, share);
        if (left) need(left, `${from} (plants)`);
      }
    }
    if (def.grows) wave(def.grows.config, `${from} (grows)`);
  }
  for (const model of common) need(`bld_${model}`, "every town: its small things, the site");
  for (let side = 1; side <= 3; side++) for (let step = 0; step <= 4; step++) need(`site_${side}_${step}`, "every building site");

  // ---- villages in their buildings
  function wave(id: string, from: string) {
    const config = configs.get(id);
    if (!config) return void ask(out.noConfig, id, from);
    for (const { tile } of tilesOf(config)) for (const v of tile.variants ?? []) for (const a of v.assets) need(itemAsset(a.key), `${from}: config "${id}"`);
  }
  for (const n of rules.neighbours ?? []) for (const b of n.buildings ?? []) wave(b.config, `${fileOf("neighbours", n.id)}: village "${n.name}"`);

  // ---- goods and their icons
  for (const item of rules.items) {
    const from = `${fileOf("items", item.id)}: item "${item.name}"`;
    need(`icon_${item.id}`, from);
    if (!item.tool) need(`good_${item.id}`, from);
  }

  // ---- people and animals
  const trades = new Map<string, string>([["builder", "building sites"], ["none", "citizens without work"], ["astronaut", "the player"]]);
  for (const def of rules.builds) {
    const trade = tradeOf(def, rules.settings.foods);
    if (trade !== "none" && !trades.has(trade)) trades.set(trade, build(def.id, def.name));
  }
  for (const [trade, from] of trades) {
    const gestures = trade === "astronaut" ? ["stand", "walk"] : trade === "none" ? ["stand", "walk", "sit"] : GESTURES;
    for (const g of gestures) {
      if (trade === "astronaut") need(`man_astronaut_${g}`, from);
      else for (const sex of ["f", "m"]) need(`man_${trade}_${sex}_${g}`, `${from} (${trade})`);
    }
  }
  for (const kind of WILD_KINDS) for (const g of BEAST_GESTURES) need(`beast_${DRAWN_AS[kind] ?? kind}_${g}`, `wild herds (${kind})`);

  // ---- what the game draws whatever the file: boats, carts of the links, ways
  for (const c of CRAFTS) need(`veh_${c.id}`, `boat "${c.name}" (game code)`);
  for (const l of rules.links ?? []) {
    const from = `${fileOf("links", l.id)}: link "${l.id}"`;
    if (/plane/.test(l.id)) need("veh_avion", from);
    else if (l.water) for (const b of ["peniche", "vapeur", "cargo"]) need(`veh_${b}`, from);
    else if (!/train/.test(l.id)) need("veh_charrette", from);
  }
  for (const kind of Object.keys(PATH_KINDS)) {
    const start = kind === "belt" || kind === "strap" ? `${kind}_` : `path_${kind}_`;
    ask(out.kinds, start, `ways: ${kind} (game code)`);
  }
  return out;
}
