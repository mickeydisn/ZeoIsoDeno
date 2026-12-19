/// <reference lib="dom" />
/**
 * Building Asset Editor: links each tile type of a building config to what the
 * game draws on it (random weighted variants of asset stacks). Saves only the
 * drawing fields of the tiles (variants, pick, empty, rgb, rgbT): the layout
 * belongs to the Building Config Editor.
 *
 * BuildingAssetApp owns the state, loads and saves; the views (ui/*) read it
 * and call back.
 */
import { byId, readLocal, setStatusLine, warnBeforeUnload, writeLocal } from "../../../libs/web/dom.ts";
import { appHref } from "../../../libs/web/appNav.ts";
import { type ConfigChange, configClient } from "../../../libs/web/configClient.ts";
import { fetchBuilding, fetchState } from "./api.ts";
import { BuildingListView } from "./ui/buildingList.ts";
import type { BuildingConfig, BuildingSummary, LoadedBuilding } from "./types.ts";

const STORE_KEY = "generator-building-asset";

export class BuildingAssetApp {
  buildings: BuildingSummary[] = [];
  current: string | null = null;
  /** The building as read or last saved. */
  loaded: LoadedBuilding | null = null;
  /** The building being edited. */
  config: BuildingConfig | null = null;

  private readonly list = new BuildingListView(this);

  get dirty(): boolean {
    return !!this.loaded && !!this.config && JSON.stringify(this.config) !== JSON.stringify(this.loaded.value);
  }

  start(): void {
    const hash = decodeURIComponent(location.hash.slice(1)).split("/");
    this.current = hash[0] || (readLocal(STORE_KEY).building as string | undefined) || null;
    warnBeforeUnload(() => this.dirty);
    byId("btnReload").addEventListener("click", () => {
      if (this.dirty && !confirm("Drop the changes not saved?")) return;
      void this.load();
    });
    // A building config saved elsewhere (the Building Config Editor, a hand edit), or an asset config.
    configClient.onSettled({ domain: "generator-building" }, (c) => this.onChanges(c), { others: true });
    configClient.onSettled({ domain: "asset-manager" }, () => void this.refreshState(), { others: true });
    void this.load();
  }

  /** Reads the building list, then the open building (drops unsaved changes). */
  async load(): Promise<void> {
    this.setStatus("Loading…");
    try {
      await this.refreshState();
      const name = this.current && this.buildings.some((b) => b.name === this.current)
        ? this.current
        : this.buildings[0]?.name ?? null;
      if (name) await this.openNow(name);
      this.setStatus(`${this.buildings.length} buildings.`);
    } catch (error) {
      this.setStatus(`Could not load: ${(error as Error).message}`, "error");
    }
  }

  private async refreshState(): Promise<void> {
    const state = await fetchState();
    this.buildings = state.buildings;
    this.render();
  }

  private onChanges(changes: ConfigChange[]): void {
    const touched = changes.some((c) => c.kind === "resync" || c.name === this.current);
    if (touched && this.dirty) {
      this.setStatus(`${this.current}.json changed elsewhere: Reload to see it (unsaved changes here)`, "error");
      void this.refreshState();
      return;
    }
    void (touched && this.current ? this.refreshState().then(() => this.openNow(this.current!)) : this.refreshState());
  }

  open(name: string): void {
    if (name === this.current && this.loaded) return;
    if (this.dirty && !confirm(`Drop the unsaved changes of ${this.current}?`)) return;
    void this.openNow(name).catch((e) => this.setStatus((e as Error).message, "error"));
  }

  private async openNow(name: string): Promise<void> {
    const loaded = await fetchBuilding(name);
    this.current = name;
    this.loaded = loaded;
    this.config = structuredClone(loaded.value);
    history.replaceState(null, "", `#${encodeURIComponent(name)}`);
    writeLocal(STORE_KEY, { building: name });
    this.render();
  }

  render(): void {
    this.list.render();
    const summary = this.buildings.find((b) => b.name === this.current);
    byId("stageTitle").textContent = summary ? `${summary.title} (${summary.name})` : "No building";
    byId<HTMLButtonElement>("btnDuplicate").disabled = !this.current;
    byId<HTMLAnchorElement>("layoutLink").href = appHref(`/generator-building/`);
    byId<HTMLButtonElement>("btnSave").disabled = !this.dirty;
    byId<HTMLButtonElement>("btnRevert").disabled = !this.dirty;
  }

  setStatus(message: string, kind?: "error"): void {
    setStatusLine(byId("status"), message, kind);
  }
}
