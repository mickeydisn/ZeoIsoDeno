/// <reference lib="dom" />
/**
 * Under the list's filters: a save of the project or of this browser (libs/web/saves, read only). The lists then
 * show what it uses, and when asked what the biomes of its map can place. The choices are kept in this browser.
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
import { readRules } from "../../../../libs/web/gameUi/play/loadPlay.ts";
import { iso1AssetCounts, iso2AssetCounts, matchAssets } from "@iso-engine/registry/saveAssets.ts";
import type { Iso1Content, Iso2Content, Land } from "@iso-engine/saves/format.ts";
import type { AppContext } from "./context.ts";

const STORE_KEY = "asset-manager-save";
const get = <T>(url: string) => fetchJson<T>(url, { cache: "no-store" });

/** The map a save is played on, said in words, and what its biomes can place. */
async function natureOf(game: Entry["game"], land: Land, content: unknown): Promise<{ map: string; assets: NatureAssets }> {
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
  const planet = save.planet ? (await readRules()).planets?.find((p) => p.id === save.planet) : undefined;
  const conf = landOf(landConf(base, code), planet ? { map: planet.map, conf: read(planet.map) } : null, save.seed, null).conf;
  const plants = await get<PlantFiles>("/asset-voxel-env/api/state");
  return { map: planet ? `Map: ${planet.map} (${planet.name}), seed ${conf.world.seed}` : `Map: ${name}, code ${code}`, assets: gameNature(conf, plants) };
}
const GAME = { iso1: "Iso game", iso2: "Iso game 2" };

export class SaveFilterView {
  private readonly select = byId<HTMLSelectElement>("saveFilter");
  private readonly clear = byId<HTMLButtonElement>("saveClear");
  private readonly info = byId("saveInfo");
  private readonly nature = byId<HTMLInputElement>("saveNature");
  private readonly natureBox = byId("saveNatureBox");
  private entries = new Map<string, Entry>();
  private seq = 0;

  constructor(private readonly ctx: AppContext) {
    this.select.addEventListener("change", () => void this.choose(this.select.value));
    this.clear.addEventListener("click", () => void this.choose(""));
    this.nature.checked = readLocal(STORE_KEY).nature === true;
    this.nature.addEventListener("change", () => void this.choose(this.select.value));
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
    writeLocal(STORE_KEY, { key: entry ? key : "", nature: this.nature.checked });
    if (!entry) {
      if (this.ctx.state.save) this.ctx.state.save = null, this.ctx.render();
      return;
    }
    this.info.replaceChildren(h("p", null, "Reading the save…"));
    try {
      const { land, content } = await entry.content!();
      const groups = this.ctx.state.entries.map((e) => e.config);
      let used: ReturnType<typeof matchAssets>, note: string;
      if (entry.game === "iso1") {
        used = matchAssets(iso1AssetCounts(content as Iso1Content), groups);
        note = "Counted: the assets on the changed tiles of the world. Not counted: what the map grows by itself, and the characters.";
      } else {
        const read = iso2AssetCounts((content as Iso2Content).save, await readRules());
        used = matchAssets(read.counts, groups, read.optional, read.kinds);
        note = "Counted: buildings and sites, ways as on flat ground, belts and canals (every piece of their kind), people and pen animals. Not counted: the map's nature and towns, goods, vehicles, bridges.";
      }
      let nature: NatureAssets | null = null, map = "";
      const absent: string[] = [];
      if (this.nature.checked) {
        const found = await natureOf(entry.game, land, content);
        const labels = new Set(groups.flatMap((g) => g.images.map((i) => i.label)));
        nature = found.assets, map = found.map;
        absent.push(...[...nature.keys()].filter((l) => !labels.has(l)).sort());
        note = note.replace(/ Not counted:.*/, "") + " With the map's nature: all its biomes can place, seen or not." +
          (entry.game === "iso1" ? " Not counted: the characters." : " Not counted: towns, wild herds, goods, vehicles, bridges.");
      }
      if (seq !== this.seq) return;
      this.ctx.state.save = { key, name: entry.name, note, nature, ...used };
      const inSheets = nature ? groups.flatMap((g) => g.images).filter((i) => nature.has(i.label)).length : 0;
      const missing: [string, string][] = [...used.missing.map(([l, n]): [string, string] => [l, `×${n}`]), ...absent.map((l): [string, string] => [l, "(nature)"])];
      this.info.replaceChildren(
        h("p", null, `${used.counts.size} assets used${nature ? `, ${inSheets} from nature` : ""}.`),
        ...map ? [h("p", null, map)] : [],
        h("p", null, note),
        ...missing.length
          ? [h("details", null, h("summary", null, `${missing.length} asked for and in no sheet`), h("ul", null, ...missing.map(([label, why]) => h("li", null, `${label} ${why}`))))]
          : [],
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
