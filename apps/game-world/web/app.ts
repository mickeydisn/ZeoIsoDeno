/// <reference lib="dom" />
/**
 * World: the saved worlds, and an endless map of the open one.
 *
 * A world is a map config (drawn by the Map Generator's engine,
 * @iso-engine/generator/map) plus the tiles the game saved in its db
 * (iso-game/map/persistence, read by worldFiles.ts). The map is the Map
 * Generator's, with the same filters: lib/web/map/blockMap.ts (blocks, workers,
 * filters) and lib/web/map/mapFilters.ts (the Map filters panel). At one sample per
 * tile, each block also reads the saved tiles it covers: their colour and
 * level replace the generated ones, and the Tile section shows what was saved.
 * The World's own filters (saved chunks, frise, block, custom items) are
 * drawn here through the map's hooks.
 */
import { byId, isTyping, setStatusLine, warnBeforeUnload, writeLocal } from "../../../libs/web/dom.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { isValidWorldName, WORLD_DEFAULT } from "@iso-engine/world/model.ts";
import { shortcutList, stepBrush, toolForKey } from "./tools.ts";
import { createWorld, deleteWorld, fetchState, fetchWorld } from "./api.ts";
import { renderLoaded, renderWorldInfo } from "./ui/inspector.ts";
import { renderConfigOptions, renderWorldList } from "./ui/sidebar.ts";
import { PREFS_KEY, chunkKey } from "./worldPrefs.ts";
import { WorldTools } from "./worldTools.ts";

export class WorldApp extends WorldTools {
  start(): void {
    this.bindHeader();
    this.bindSidebar();
    this.bindKeys();
    this.topDown.setLayers({ ...this.prefs.saved });
    this.cellPanel.render(null, this.engine.state);
    this.syncBar.set(0, false);
    byId("keysHelp").textContent = shortcutList();
    this.hoverInfo.textContent = this.baseHint();
    // Changes wait in this browser until pushed: warn before the page is left.
    warnBeforeUnload(() => this.pending > 0);
    window.addEventListener("pagehide", () => this.engine.stop());
    // Where the last world was left, before the canvas' first resize reports a view.
    this.map.setPinned(this.v.pinned);
    this.map.setView(this.v.x, this.v.y, this.v.pixel);
    this.renderPanels();
    window.addEventListener("hashchange", () => {
      const name = decodeURIComponent(location.hash.slice(1));
      if (
        name && name !== this.prefs.current &&
        this.worlds.some((w) => w.name === name)
      ) void this.openWorld(name);
    });
    void this.load();
  }

  protected async load(): Promise<void> {
    setStatusLine(this.status, "Reading the worlds…");
    try {
      const state = await fetchState();
      this.worlds = state.worlds;
      this.configs = state.configs;
      renderConfigOptions(
        byId<HTMLSelectElement>("newConfig"),
        Object.keys(this.configs),
      );
      const fromHash = decodeURIComponent(location.hash.slice(1));
      const name = [fromHash, this.prefs.current, WORLD_DEFAULT].find((n) =>
        n && this.worlds.some((w) =>
          w.name === n
        )
      ) ?? this.worlds[0]?.name;
      this.renderWorlds();
      if (name) await this.openWorld(name, true);
    } catch (e) {
      setStatusLine(
        this.status,
        `Could not read the worlds: ${(e as Error).message}`,
        "error",
      );
    }
  }

  // ---------- worlds ----------

  protected renderWorlds(): void {
    renderWorldList(this.listRoot, this.worlds, this.prefs.current);
    byId<HTMLButtonElement>("btnDelete").disabled = !this.world ||
      this.world.info.isDefault;
  }

  /** Reads a world (its info, map config, saved chunks) and shows it where it was left. */
  protected async openWorld(name: string, reload = false): Promise<void> {
    if (name === this.prefs.current && this.world && !reload) return;
    this.savePrefs();
    this.prefs.current = name;
    if (location.hash.slice(1) !== encodeURIComponent(name)) {
      history.replaceState(null, "", `#${encodeURIComponent(name)}`);
    }
    this.renderWorlds();
    setStatusLine(this.status, `Opening ${name}…`);
    try {
      const world = await fetchWorld(name);
      if (this.prefs.current !== name) return; // another world was opened meanwhile
      const { conf, problems } = parseMapFiles(world.files);
      this.world = world;
      this.conf = conf;
      this.problems = problems;
      this.chunks = new Map(world.chunks.map((c) => [chunkKey(c.cx, c.cy), c]));
      const i = this.worlds.findIndex((w) => w.name === name);
      if (i >= 0) this.worlds[i] = world.info;
      // Every block is generated again for this world.
      this.openId++;
      this.readError = "";
      const v = this.v;
      this.map.setPinned(v.pinned);
      this.map.setView(v.x, v.y, v.pixel);
      this.map.setConf(conf, true);
      this.renderWorlds();
      this.renderPanels();
      setStatusLine(this.status, "");
      document.title = `${name} · World`;
      this.startEngine(name);
    } catch (e) {
      setStatusLine(
        this.status,
        `Could not open ${name}: ${(e as Error).message}`,
        "error",
      );
    }
  }

  protected async create(ev: Event): Promise<void> {
    ev.preventDefault();
    const nameEl = byId<HTMLInputElement>("newName");
    const name = nameEl.value.trim();
    const config = byId<HTMLSelectElement>("newConfig").value;
    if (!isValidWorldName(name)) {
      return setStatusLine(
        this.status,
        `"${name}": letters, digits, _ and - only (64 at most)`,
        "error",
      );
    }
    if (this.worlds.some((w) => w.name === name)) {
      return setStatusLine(
        this.status,
        `The world ${name} already exists`,
        "error",
      );
    }
    if (!config) {
      return setStatusLine(this.status, "Pick a map config", "error");
    }
    try {
      const world = await createWorld(
        name,
        config,
        byId<HTMLInputElement>("newDesc").value,
      );
      this.worlds.push(world.info);
      this.worlds.sort((
        a,
        b,
      ) => (a.isDefault ? -1 : b.isDefault ? 1 : a.name.localeCompare(b.name)));
      this.closeNew();
      nameEl.value = "";
      byId<HTMLInputElement>("newDesc").value = "";
      await this.openWorld(name);
      setStatusLine(
        this.status,
        `Created ${world.info.file} from the map config ${config}`,
      );
    } catch (e) {
      setStatusLine(
        this.status,
        `${name} not created: ${(e as Error).message}`,
        "error",
      );
    }
  }

  protected async remove(): Promise<void> {
    const w = this.world?.info;
    if (
      !w || w.isDefault ||
      !confirm(
        `Delete the world ${w.name} (${w.file}, ${w.tiles} saved tiles)?`,
      )
    ) return;
    try {
      await deleteWorld(w.name);
      this.worlds = this.worlds.filter((x) => x.name !== w.name);
      delete this.prefs.views[w.name];
      this.world = null;
      await this.openWorld(WORLD_DEFAULT);
      setStatusLine(this.status, `Deleted ${w.file}`);
    } catch (e) {
      setStatusLine(
        this.status,
        `${w.name} not deleted: ${(e as Error).message}`,
        "error",
      );
    }
  }

  // ---------- saved tiles ----------

  /** The map moved or zoomed: the view of the world follows (saved once it stops). */
  protected onView(): void {
    const c = this.map.centre;
    this.v.x = c.x;
    this.v.y = c.y;
    this.v.pixel = this.map.pixel;
    this.syncPosition();
    this.savePrefsSoon();
    this.requestRegionSoon();
  }

  // ---------- engine ----------

  /** The Position panel, and its Saved area button (disabled when the world has no saved chunk). */
  protected syncPosition(): void {
    const root = byId("mapPosition");
    this.map.position.sync();
    const btn = root.querySelector<HTMLButtonElement>("[data-act=saved]");
    if (btn) btn.disabled = this.chunks.size === 0;
  }

  protected renderPanels(): void {
    renderWorldInfo(
      byId("worldBox"),
      byId("worldHint"),
      this.world?.info ?? null,
      this.conf,
      this.problems,
    );
    renderLoaded(byId("loadedBox"), this.loadInfo());
    this.syncPosition();
    this.renderTileInfo();
  }

  // ---------- bindings ----------

  protected bindHeader(): void {
    byId("btnReload").addEventListener("click", () => void this.load());
  }

  protected bindSidebar(): void {
    this.listRoot.addEventListener("change", () => {
      if (this.listRoot.value) void this.openWorld(this.listRoot.value);
    });
    const form = byId("newForm"), btnNew = byId("btnNew");
    const showNew = (on: boolean) => {
      form.hidden = !on;
      btnNew.setAttribute("aria-expanded", String(on));
      if (on) byId<HTMLInputElement>("newName").focus();
    };
    btnNew.addEventListener("click", () => showNew(form.hidden === true));
    byId("btnCancelNew").addEventListener("click", () => showNew(false));
    this.closeNew = () => showNew(false);
    byId("btnDelete").addEventListener("click", () => void this.remove());
    byId("newForm").addEventListener("submit", (ev) => void this.create(ev));

    this.tileRoot.addEventListener("click", (ev) => {
      const act = (ev.target as Element).closest<HTMLElement>("[data-act]")
        ?.dataset.act;
      const p = this.v.pinned;
      if (act === "unpin") this.unpin();
      else if (act === "goto-pin" && p) {
        this.map.setView(p.x + 0.5, p.y + 0.5, Math.max(1, this.v.pixel));
      }
    });
  }

  protected bindKeys(): void {
    document.addEventListener("keydown", (ev) => {
      if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const names = this.worlds.map((w) => w.name);
      const at = names.indexOf(this.prefs.current);
      // Tool shortcuts (the list is in the Keys section): a letter picks a tool, [ ] the brush.
      const tool = toolForKey(ev.key);
      if (tool) {
        this.setTool(tool);
        ev.preventDefault();
        return;
      }
      if (ev.key === "[" || ev.key === "]") {
        this.tools.brush = stepBrush(this.tools.brush, ev.key === "]" ? 1 : -1);
        this.toolChanged();
        this.toolbar.render();
        ev.preventDefault();
        return;
      }
      switch (ev.key) {
        case "ArrowUp":
        case "ArrowDown": {
          const next = names[at + (ev.key === "ArrowUp" ? -1 : 1)];
          if (next) void this.openWorld(next);
          break;
        }
        case "Escape":
          // First Esc: back to Select; then it lets go of the selected tile.
          if (this.tools.tool !== "select") this.setTool("select");
          else if (this.v.pinned) this.unpin();
          else return;
          break;
        default:
          return;
      }
      ev.preventDefault();
    });
  }

  protected savePrefsSoon(): void {
    clearTimeout(this.prefsTimer);
    this.prefsTimer = window.setTimeout(() => this.savePrefs(), 400);
  }

  protected savePrefs(): void {
    clearTimeout(this.prefsTimer);
    writeLocal(PREFS_KEY, this.prefs);
  }
}
