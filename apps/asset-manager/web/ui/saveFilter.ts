/// <reference lib="dom" />
/**
 * Under the list's filters: a save of the project or of this browser (libs/web/saves, read only). The lists then
 * show what it uses, and when asked what the biomes of its map can place and what its game rules can show. Keys the
 * game would find no picture for are told, ticked or not. The choices are kept in this browser.
 */
import { byId, h, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { landConf } from "@iso-engine/generator/map/lands.ts";
import { landOf } from "@iso-engine/generator/map/landOf.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/model.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";
import { gameNature, itemNature, type NatureAssets } from "@iso-engine/registry/mapNature.ts";
import { collect, type Entry, panelContext } from "../../../../libs/web/saves/entries.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { type Asks, type MissingAsset, missingAssets, ruleAssets } from "@iso-engine/registry/ruleAssets.ts";
import { iso1AssetCounts, iso2AssetCounts, matchAssets } from "@iso-engine/registry/saveAssets.ts";
import type { Iso1Content, Iso2Content, Land } from "@iso-engine/saves/format.ts";
import type { AppContext } from "./context.ts";

const STORE_KEY = "asset-manager-save";
const get = <T>(url: string) => fetchJson<T>(url, { cache: "no-store" });

/** The map a save is played on, said in words, and what its biomes can place. */
async function natureOf(game: Entry["game"], land: Land, content: unknown, rules: Rules | null): Promise<{ map: string; assets: NatureAssets }> {
  const { configs } = await get<{ configs: Record<string, Partial<MapFiles>> }>("/generator-map/api/state");
  const read = (name: string) => {
    if (!configs[name]) throw new Error(`no map "${name}"`);
    return parseMapFiles(configs[name]).conf;
  };
  // Iso game and the creation mode draw their worlds on the game's default map (iso-game/map/persistence/mapConf.ts).
  if (game === "iso1") {
    const conf = read(MAP_TEMPLATE);
    return { map: `Map: ${MAP_TEMPLATE}, seed ${conf.world.seed}`, assets: itemNature(conf) };
  }
  const name = land.map ?? "bois-vallee", base = read(name), code = land.code ?? base.world.seed;
  const save = (content as Iso2Content).save as { planet?: string; seed?: number };
  const planet = save.planet ? rules?.planets?.find((p) => p.id === save.planet) : undefined;
  const conf = landOf(landConf(base, code), planet ? { map: planet.map, conf: read(planet.map) } : null, save.seed, null).conf;
  const plants = await get<PlantFiles>("/asset-voxel-env/api/state");
  return { map: planet ? `Map: ${planet.map} (${planet.name}), seed ${conf.world.seed}` : `Map: ${name}, code ${code}`, assets: gameNature(conf, plants) };
}
/** The rules as a game of Iso game 2 reads them now (a save keeps none), and what they can show. */
async function rulesOfGame() {
  const [state, buildings] = await Promise.all([
    get<{ game: string; rules: Record<string, string> }>("/game-rules/api/state"),
    get<BuildingConfig[]>("/building-config/api/buildings"),
  ]);
  const { rules, problems } = checkRules(JSON.parse(state.game));
  if (!rules) throw new Error(`the rules cannot be read: ${problems[0]}`);
  const files = new Map<string, string>();
  for (const [file, text] of Object.entries(state.rules)) {
    const doc = JSON.parse(text) as Record<string, unknown>;
    for (const section of ["items", "builds", "neighbours", "links"]) {
      for (const e of (Array.isArray(doc[section]) ? doc[section] : []) as { id: string }[]) files.set(`${section}/${e.id}`, file);
    }
  }
  const assets = ruleAssets(rules, new Map(buildings.map((c) => [c.id, c])), (section, id) => files.get(`${section}/${id}`) ?? "rules");
  return { rules, assets };
}

/** The assets of the sheets the rules can show, a figure with all its gestures, each with who asks. */
function shownByRules({ required, optional, kinds }: ReturnType<typeof ruleAssets>, groups: TypeAssetGroupConfig[]): Asks {
  const labels = new Map([...required.keys(), ...optional.keys()].map((l) => [l, 1]));
  const { counts } = matchAssets(labels, groups, new Set(optional.keys()), new Map([...kinds.keys()].map((k) => [k, 1])));
  return new Map([...counts.keys()].map((label) => {
    const way = [...kinds].find(([start]) => label.startsWith(start));
    return [label, required.get(label) ?? optional.get(label) ?? way?.[1] ?? new Set(["comes with another of its figure or building"])];
  }));
}

/** Iso game draws with its frozen copy of the sheets: says which of the missing keys are there. */
async function tellFrozen(missing: MissingAsset[]): Promise<void> {
  const frozen = await get<TypeAssetGroupConfig[]>("/api/v1/asset-config").catch(() => []);
  const labels = new Set(frozen.flatMap((g) => g.images.map((i) => i.label)));
  for (const m of missing) if (labels.has(m.key)) m.why += "; only in Iso game's frozen sheets (iso-config/v1)";
}

const missingNode = (m: MissingAsset) =>
  h("li", null, m.key, h("span", null, `${m.from.slice(0, 3).join("; ")}${m.from.length > 3 ? ` (+${m.from.length - 3})` : ""}`), h("span", null, m.why));

const GAME = { iso1: "Iso game", iso2: "Iso game 2" };

export class SaveFilterView {
  private readonly select = byId<HTMLSelectElement>("saveFilter");
  private readonly clear = byId<HTMLButtonElement>("saveClear");
  private readonly info = byId("saveInfo");
  private readonly nature = byId<HTMLInputElement>("saveNature");
  private readonly natureBox = byId("saveNatureBox");
  private readonly rules = byId<HTMLInputElement>("saveRules");
  private readonly rulesBox = byId("saveRulesBox");
  private entries = new Map<string, Entry>();
  private seq = 0;

  constructor(private readonly ctx: AppContext) {
    this.select.addEventListener("change", () => void this.choose(this.select.value));
    this.clear.addEventListener("click", () => void this.choose(""));
    this.nature.checked = readLocal(STORE_KEY).nature === true;
    this.nature.addEventListener("change", () => void this.choose(this.select.value));
    this.rules.checked = readLocal(STORE_KEY).rules === true;
    this.rules.addEventListener("change", () => void this.choose(this.select.value));
  }

  /** Reads the list of the saves, and takes up the one chosen before. */
  async load(): Promise<void> {
    let found: Entry[] = [];
    try {
      found = (await collect(panelContext())).entries.filter((e) => e.content);
    } catch (e) {
      console.warn("Save filter: the saves cannot be listed", e);
    }
    this.entries = new Map(found.map((e) => [e.key, e]));
    const group = (label: string, list: Entry[]) =>
      list.length ? [h("optgroup", { label }, ...list.map((e) => h("option", { value: e.key }, `${e.name} · ${GAME[e.game]}`)))] : [];
    this.select.replaceChildren(
      h("option", { value: "" }, "Every save"),
      ...group("Project files", found.filter((e) => e.kind === "file")),
      ...group("This browser", found.filter((e) => e.kind !== "file")),
    );
    const kept = readLocal(STORE_KEY).key;
    await this.choose(typeof kept === "string" && this.entries.has(kept) ? kept : "");
  }

  private async choose(key: string): Promise<void> {
    const seq = ++this.seq, entry = this.entries.get(key);
    this.select.value = entry ? key : "";
    this.clear.hidden = !entry;
    this.info.hidden = !entry;
    this.natureBox.hidden = !entry;
    // a world of Iso game has no rules
    this.rulesBox.hidden = entry?.game !== "iso2";
    writeLocal(STORE_KEY, { key: entry ? key : "", nature: this.nature.checked, rules: this.rules.checked });
    if (!entry) {
      if (this.ctx.state.save) this.ctx.state.save = null, this.ctx.render();
      return;
    }
    this.info.replaceChildren(h("p", null, "Reading the save…"));
    try {
      const { land, content } = await entry.content!();
      const groups = this.ctx.state.entries.map((e) => e.config);
      const asked: Asks = new Map(), ask = (key: string, from: string) => asked.set(key, (asked.get(key) ?? new Set()).add(from));
      let used: ReturnType<typeof matchAssets>, note: string, game: Awaited<ReturnType<typeof rulesOfGame>> | null = null;
      if (entry.game === "iso1") {
        used = matchAssets(iso1AssetCounts(content as Iso1Content), groups);
        note = "Counted: the assets on the changed tiles of the world. Not counted: what the map grows by itself, and the characters.";
      } else {
        game = await rulesOfGame();
        const read = iso2AssetCounts((content as Iso2Content).save, game.rules);
        used = matchAssets(read.counts, groups, read.optional, read.kinds);
        note = "Counted: buildings and sites, ways as on flat ground, belts and canals (every piece of their kind), people and pen animals. Not counted: the map's nature and towns, goods, vehicles, bridges.";
      }
      for (const [label, n] of used.missing) ask(label, `placed on the map ×${n}`);
      // the map's biomes and the rules are read in any case: what they name and no sheet draws is told
      const found = await natureOf(entry.game, land, content, game?.rules ?? null);
      for (const [label, biomes] of found.assets) for (const b of biomes) ask(label, `biome ${b}`);
      const nature = this.nature.checked ? found.assets : null;
      let rules: Asks | null = null;
      if (game) {
        const { required, kinds, noConfig } = game.assets;
        for (const [label, from] of required) for (const f of from) ask(label, f);
        for (const [start, from] of kinds) if (!groups.some((g) => g.images.some((i) => i.label.startsWith(start)))) for (const f of from) ask(`${start}*`, f);
        for (const [config, from] of noConfig) for (const f of from) ask(`building config ${config}`, f);
        if (this.rules.checked) rules = shownByRules(game.assets, groups);
      }
      const missing = missingAssets(asked, groups, this.ctx.state.images);
      if (entry.game === "iso1" && missing.length) await tellFrozen(missing);
      if (nature) note = note.replace(/ Not counted:.*/, "") + " With the map's nature: all its biomes can place, seen or not.";
      if (rules) note += " With the game rules: everything the current rules can show (a save keeps none of its own).";
      if (seq !== this.seq) return;
      this.ctx.state.save = { key, name: entry.name, note, nature, rules, ...used };
      const count = (set: ReadonlyMap<string, unknown>) => groups.flatMap((g) => g.images).filter((i) => set.has(i.label)).length;
      this.info.replaceChildren(
        missing.length
          ? h("details", { class: "alert" }, h("summary", null, `${missing.length} missing asset${missing.length > 1 ? "s" : ""}`), h("ul", null, ...missing.map(missingNode)))
          : h("p", null, "Nothing missing."),
        h("p", null, `${used.counts.size} assets used${nature ? `, ${count(nature)} from nature` : ""}${rules ? `, ${count(rules)} from the rules` : ""}.`),
        h("p", null, found.map),
        h("p", null, note),
      );
      this.ctx.render();
    } catch (e) {
      if (seq !== this.seq) return;
      this.ctx.state.save = null;
      this.info.replaceChildren(h("p", null, `The save cannot be read: ${(e as Error).message}`));
      this.ctx.render();
    }
  }
}
