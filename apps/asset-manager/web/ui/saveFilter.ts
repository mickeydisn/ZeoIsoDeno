/// <reference lib="dom" />
/**
 * Under the list's filters: a save of the project or of this browser (libs/web/saves, read only). The lists then
 * show what it uses. The choice is kept in this browser.
 */
import { byId, h, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { collect, type Entry, panelContext } from "../../../../libs/web/saves/entries.ts";
import { readRules } from "../../../../libs/web/gameUi/play/loadPlay.ts";
import { iso1AssetCounts, iso2AssetCounts, matchAssets } from "@iso-engine/registry/saveAssets.ts";
import type { Iso1Content, Iso2Content } from "@iso-engine/saves/format.ts";
import type { AppContext } from "./context.ts";

const STORE_KEY = "asset-manager-save";
const GAME = { iso1: "Iso game", iso2: "Iso game 2" };

export class SaveFilterView {
  private readonly select = byId<HTMLSelectElement>("saveFilter");
  private readonly clear = byId<HTMLButtonElement>("saveClear");
  private readonly info = byId("saveInfo");
  private entries = new Map<string, Entry>();
  private seq = 0;

  constructor(private readonly ctx: AppContext) {
    this.select.addEventListener("change", () => void this.choose(this.select.value));
    this.clear.addEventListener("click", () => void this.choose(""));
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
    writeLocal(STORE_KEY, { key: entry ? key : "" });
    if (!entry) {
      if (this.ctx.state.save) this.ctx.state.save = null, this.ctx.render();
      return;
    }
    this.info.replaceChildren(h("p", null, "Reading the save…"));
    try {
      const { content } = await entry.content!();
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
      if (seq !== this.seq) return;
      this.ctx.state.save = { key, name: entry.name, note, ...used };
      this.info.replaceChildren(
        h("p", null, `${used.counts.size} assets used.`),
        h("p", null, note),
        ...used.missing.length
          ? [h("details", null, h("summary", null, `${used.missing.length} asked for and in no sheet`), h("ul", null, ...used.missing.map(([label, n]) => h("li", null, `${label} ×${n}`))))]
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
