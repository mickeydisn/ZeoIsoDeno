/// <reference lib="dom" />
/**
 * Voxel Building app: state, loading, saving, keyboard shortcuts.
 *
 * It edits two kinds of configs (iso-config/asset-voxel-building/): kits (the
 * recipes) and looks (the kit of each layer of a building, storeys, variants,
 * settings per tile type). The 2D building configs (iso-config/generator-building)
 * are only read: they give the layout and the tile types. The selection is a
 * look, one of its tile types, or a kit. Saving writes the configs through the
 * config store, nothing else: the sheet PNG is the pipeline's job.
 */
import {
  byId,
  h,
  isTyping,
  readLocal,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import { errorText } from "@iso-engine/core/path.ts";
import {
  checkKit,
  checkLook,
  formatKit,
  formatLook,
} from "@iso-engine/asset/voxelBuilding/conf.ts";
import { buildingTiles } from "@iso-engine/asset/voxelBuilding/generate.ts";
import {
  type KitRole,
  suggestLook,
} from "@iso-engine/asset/voxelBuilding/suggest.ts";
import { BUILDING_ARCHETYPES } from "@iso-engine/asset/voxelBuilding/archetypes.ts";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { deleteConfig, fetchState, saveConfig } from "./api.ts";
import { layoutOf } from "@iso-engine/generator/building/assets/model.ts";
import { Sidebar } from "./ui/sidebar.ts";
import { Stage } from "./ui/stage.ts";
import { Inspector } from "./ui/inspector.ts";
import type {
  BuildingConfig,
  KitConf,
  KitEntry,
  LookConf,
  LookEntry,
  ModelConf,
  OldAsset,
  Prefs,
  Selection,
} from "./types.ts";

const PREFS_KEY = "asset-voxel-building";
const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
/** The kit "New look" gives each family, when it exists (else the first kit of that archetype). */
const FAMILY_KITS: Record<KitRole, string> = {
  house: "house_panel",
  fence: "fence_rails",
  corridor: "corridor_panel",
  yard: "yard_crates",
};

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

export class VoxelBuildingApp {
  kits = new Map<string, KitEntry>();
  looks = new Map<string, LookEntry>();
  /** The 2D building configs, normalised as the building editors do (read only here). */
  buildings = new Map<string, BuildingConfig>();
  envModels: Record<string, ModelConf> = {};
  /** Bumped when the Voxel Environment models are read again (the tile cache depends on them). */
  envRev = 0;
  old: Record<string, OldAsset> = {};
  sel: Selection | null = null;
  prefs: Prefs = { zoom: 1, grid: true, twoD: false, size: "", seed: 1 };

  private status = byId("status");
  private sidebar!: Sidebar;
  private stage!: Stage;
  private inspector!: Inspector;

  start(): void {
    this.prefs = { ...this.prefs, ...(readLocal(PREFS_KEY) as Partial<Prefs>) };
    this.sidebar = new Sidebar(byId("lookList"), {
      select: (s) => this.select(s),
      app: this,
    });
    this.stage = new Stage(this);
    this.inspector = new Inspector(byId("inspectorBody"), this);

    const zoom = byId<HTMLInputElement>("viewZoom"),
      grid = byId<HTMLInputElement>("showGrid"),
      twoD = byId<HTMLInputElement>("show2d");
    const seed = byId<HTMLInputElement>("layoutSeed"),
      size = byId<HTMLSelectElement>("sizeSel");
    zoom.value = String(this.prefs.zoom),
      grid.checked = this.prefs.grid,
      twoD.checked = this.prefs.twoD,
      seed.value = String(this.prefs.seed);
    zoom.addEventListener(
      "change",
      () =>
        this.setPref({
          zoom: Math.max(1, Math.min(4, Math.round(+zoom.value) || 1)),
        }),
    );
    grid.addEventListener("change", () => this.setPref({ grid: grid.checked }));
    twoD.addEventListener("change", () => this.setPref({ twoD: twoD.checked }));
    size.addEventListener("change", () => this.setPref({ size: size.value }));
    seed.addEventListener(
      "change",
      () => this.setPref({ seed: Math.round(+seed.value) || 0 }),
    );
    byId("btnReroll").addEventListener("click", () => {
      const s = 1 + Math.floor(Math.random() * 99999);
      seed.value = String(s);
      this.setPref({ seed: s });
    });
    // Previous / next layout seed.
    for (const [id, d] of [["btnSeedPrev", -1], ["btnSeedNext", 1]] as const) {
      byId(id).addEventListener("click", () => {
        const s = (Math.round(+seed.value) || 0) + d;
        seed.value = String(s);
        this.setPref({ seed: s });
      });
    }
    byId("btnReload").addEventListener("click", () => this.reload());
    byId("btnRevert").addEventListener("click", () => this.revert());
    byId("btnSave").addEventListener("click", () => this.save());
    byId("btnSaveAll").addEventListener("click", () => this.saveAll());
    byId("btnNewLook").addEventListener("click", () => this.newLook());
    byId("btnDuplicateLook").addEventListener(
      "click",
      () => this.duplicateLook(),
    );
    byId("btnDeleteLook").addEventListener("click", () => this.deleteLook());
    byId("btnDuplicateKit").addEventListener(
      "click",
      () => this.duplicateKit(),
    );
    byId("btnDeleteKit").addEventListener("click", () => this.deleteKit());

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        this.save();
      } else if (
        !isTyping() && (e.key === "ArrowDown" || e.key === "ArrowUp")
      ) {
        e.preventDefault();
        this.step(e.key === "ArrowDown" ? 1 : -1);
      }
    });
    globalThis.addEventListener("hashchange", () => {
      const s = this.fromHash();
      if (s) this.select(s);
    });
    warnBeforeUnload(() => this.anyDirty());

    // A kit, a look or a Voxel Environment model changed elsewhere (another page, a hand edit): read again,
    // unless a config has unsaved changes here. generator-building is not upstream of the look's domain: listen to it too.
    const changed = (changes: { kind: string }[]) => {
      if (changes.some((c) => c.kind === "resync")) return this.reload(true);
      if (changes.some((c) => c.kind === "put" || c.kind === "delete")) {
        this.reload(true);
      }
    };
    configClient.onSettled({ affecting: "asset-voxel-building" }, changed, {
      others: true,
    });
    configClient.onSettled({ domain: "generator-building" }, changed, {
      others: true,
    });
    // The pipeline's answer to a save (the PNG written, or the problems).
    configClient.onSettled({ domain: "asset-voxel-building" }, (changes) => {
      const err = changes.find((c) => c.kind === "error");
      const built = changes.find((c) => c.kind === "build");
      if (err) {
        setStatusLine(
          this.status,
          `Pipeline error: ${err.error ?? err.name}`,
          "error",
        );
      } else if (built) {
        const issues = built.issues ?? [];
        setStatusLine(
          this.status,
          `Built ${built.name}: ${(built.files ?? []).length} file(s)${
            issues.length ? `, ${issues.length} issue(s): ${issues[0]}` : ""
          }.`,
          issues.length ? "error" : undefined,
        );
      }
    });

    this.reload();
  }

  // ---------- loading ----------

  /** Reads every config; `keepEdits`: configs with unsaved changes are kept as they are. */
  async reload(keepEdits = false): Promise<void> {
    try {
      const state = await fetchState();
      const kept: string[] = [];
      const kits = new Map<string, KitEntry>(),
        looks = new Map<string, LookEntry>();
      for (const [name, text] of Object.entries(state.kits)) {
        const cur = this.kits.get(name);
        if (keepEdits && cur && this.kitDirty(name)) {
          (kits.set(name, cur), kept.push(`kits/${name}`));
        } else kits.set(name, parseKit(text));
      }
      for (const [name, text] of Object.entries(state.looks)) {
        const cur = this.looks.get(name);
        if (keepEdits && cur && this.lookDirty(name)) {
          (looks.set(name, cur), kept.push(`looks/${name}`));
        } else looks.set(name, parseLook(text));
      }
      this.kits = kits, this.looks = looks, this.old = state.old;
      this.buildings = new Map();
      const bad: string[] = [];
      for (const [name, text] of Object.entries(state.buildings)) {
        try {
          this.buildings.set(
            name,
            normalizeConfig(JSON.parse(text) as BuildingConfig),
          );
        } catch (e) {
          bad.push(`generator-building/${name}: ${errorText(e)}`);
        }
      }
      this.envModels = {};
      for (const [name, text] of Object.entries(state.envModels)) {
        try {
          this.envModels[name] = checkModel(JSON.parse(text)).conf;
        } catch { /* a broken model: the yard shows its missing colour */ }
      }
      this.envRev++;
      for (const [n, e] of kits) {
        if (e.problems.length) bad.push(`kits/${n}: ${e.problems[0]}`);
      }
      for (const [n, e] of looks) {
        if (e.problems.length) bad.push(`looks/${n}: ${e.problems[0]}`);
      }
      const sel = this.validSel(this.sel) ?? this.validSel(this.fromHash()) ??
        this.validSel(this.prefs.sel ?? null) ?? this.firstSel();
      this.select(sel, true);
      if (bad.length) {
        setStatusLine(
          this.status,
          `Invalid configs: ${bad.join(" | ")}`,
          "error",
        );
      } else if (kept.length) {
        setStatusLine(
          this.status,
          `Changed elsewhere, kept your unsaved edits: ${kept.join(", ")}`,
          "error",
        );
      } else {setStatusLine(
          this.status,
          `${looks.size} looks, ${kits.size} kits, ${this.buildings.size} buildings.`,
        );}
    } catch (e) {
      setStatusLine(this.status, `Load failed: ${errorText(e)}`, "error");
    }
  }

  // ---------- selection ----------

  private validSel(s: Selection | null): Selection | null {
    if (!s) return null;
    if (s.kind === "kit") return this.kits.has(s.kit) ? s : null;
    const look = this.looks.get(s.look);
    if (!look) return null;
    if (s.kind === "tile" && !this.tileNames(s.look).includes(s.tile)) {
      return { kind: "look", look: s.look };
    }
    return s;
  }

  private firstSel(): Selection | null {
    const look = [...this.looks.keys()][0];
    if (look) return { kind: "look", look };
    const kit = [...this.kits.keys()][0];
    return kit ? { kind: "kit", kit } : null;
  }

  /** `#<look>[/<tile>]`, or `#kit:<kit>` (a colon is not in a name: no clash). */
  private fromHash(): Selection | null {
    const raw = decodeURIComponent(location.hash.slice(1));
    if (raw.startsWith("kit:")) return { kind: "kit", kit: raw.slice(4) };
    const [look, tile] = raw.split("/");
    if (!look) return null;
    return tile ? { kind: "tile", look, tile } : { kind: "look", look };
  }

  select(sel: Selection | null, force = false): void {
    const same2 = same(sel, this.sel);
    this.sel = sel;
    if (sel && sel.kind !== "kit") this.prefs.look = sel.look;
    this.prefs.sel = sel ?? undefined;
    writeLocal(PREFS_KEY, this.prefs);
    const hash = !sel
      ? ""
      : sel.kind === "kit"
      ? `#kit:${sel.kit}`
      : sel.kind === "tile"
      ? `#${sel.look}/${sel.tile}`
      : `#${sel.look}`;
    if (location.hash !== hash) {
      history.replaceState(null, "", hash || location.pathname);
    }
    this.fillSizes();
    this.sidebar.render();
    if (!same2 || force) this.inspector.render();
    this.refreshView();
  }

  /** The looks by layout: `cottage` -> cottage_a, cottage_b, ... */
  lookGroups(): { layout: string; looks: string[] }[] {
    const groups = new Map<string, string[]>();
    for (const name of this.looks.keys()) {
      const key = layoutOf(name);
      groups.set(key, [...(groups.get(key) ?? []), name]);
    }
    return [...groups].map(([layout, looks]) => ({ layout, looks }));
  }

  /** The kits a look is made of (its layers, then its tiles), those that exist. */
  kitsOf(look: string): string[] {
    const c = this.looks.get(look)?.conf;
    if (!c) return [];
    const names = [...Object.values(c.layers), ...Object.values(c.tiles)].map((l) => l.kit);
    return [...new Set(names)].filter((k): k is string => !!k && this.kits.has(k));
  }

  /** Arrow keys: the next or previous line of the side menu (a look, the kits of the one shown). */
  private step(d: number): void {
    const items: Selection[] = [
      ...this.lookGroups().flatMap((g) => g.looks).flatMap((look): Selection[] => [
        { kind: "look", look },
        ...(look === this.lookName() ? this.kitsOf(look) : []).map((kit): Selection => ({ kind: "kit", kit })),
      ]),
    ];
    const cur = this.sel?.kind === "tile"
      ? { kind: "look", look: this.sel.look }
      : this.sel;
    const i = items.findIndex((s) => same(s, cur));
    const next = items[Math.max(0, Math.min(items.length - 1, i + d))];
    if (next) this.select(next);
  }

  // ---------- what is shown ----------

  /** The look shown in the centre: the selected one (or the selected tile's), else the last one. */
  lookName(): string | null {
    const s = this.sel;
    const n = s && s.kind !== "kit" ? s.look : this.prefs.look;
    return n && this.looks.has(n) ? n : null;
  }

  look(): LookConf | null {
    const n = this.lookName();
    return n ? this.looks.get(n)?.conf ?? null : null;
  }

  /** The 2D building of the shown look. */
  building(): BuildingConfig | null {
    const l = this.look();
    return l ? this.buildings.get(l.building) ?? null : null;
  }

  /** The kits as plain configs, for the engine. */
  kitConfs(): Record<string, KitConf> {
    return Object.fromEntries([...this.kits].map(([n, e]) => [n, e.conf]));
  }

  /** The tile type selected, or null. */
  tileName(): string | null {
    return this.sel?.kind === "tile" ? this.sel.tile : null;
  }

  /** Tile types of a look's building, in the building's order. */
  tileNames(lookName: string): string[] {
    const l = this.looks.get(lookName)?.conf,
      b = l ? this.buildings.get(l.building) : null;
    return b ? buildingTiles(b).map((t) => t.name ?? "").filter(Boolean) : [];
  }

  /** The layers a building's tiles belong to ("start" for the start tiles), in order of appearance, without the empty layer X. */
  layersOf(b: BuildingConfig): string[] {
    const out: string[] = [];
    for (const t of buildingTiles(b)) {
      const l = t.layer ?? "";
      if (l && l !== "X" && !out.includes(l)) out.push(l);
    }
    return out;
  }

  /** The kit selected, or null. */
  kitName(): string | null {
    return this.sel?.kind === "kit" ? this.sel.kit : null;
  }

  /** Fills the Size menu from the building's sizes. */
  private fillSizes(): void {
    const sel = byId<HTMLSelectElement>("sizeSel"), b = this.building();
    const names = (b?.sizes ?? []).map((s) => s.name);
    if (this.prefs.size && !names.includes(this.prefs.size)) {
      this.prefs.size = "";
    }
    sel.replaceChildren(
      new Option("config", ""),
      ...(b?.sizes ?? []).map((s) =>
        new Option(`${s.name} (${s.grow})`, s.name)
      ),
    );
    sel.value = this.prefs.size;
  }

  /** Grow steps of the chosen size (undefined: the building's own). */
  grow(): number | undefined {
    return this.building()?.sizes?.find((s) => s.name === this.prefs.size)
      ?.grow;
  }

  /** Looks that use a kit (a layer or a tile). */
  kitUsers(kit: string): string[] {
    return [...this.looks].filter(([, e]) =>
      Object.values(e.conf.layers).some((l) => l.kit === kit) ||
      Object.values(e.conf.tiles).some((t) => t.kit === kit)
    ).map(([n]) => n);
  }

  // ---------- edits ----------

  editLook(fn: (c: LookConf) => LookConf): void {
    const n = this.lookName(), e = n ? this.looks.get(n) : null;
    if (!n || !e) return;
    e.conf = fn(structuredClone(e.conf));
    this.afterEdit();
  }

  /** One tile type's own settings; an empty entry is removed. */
  editTile(
    tile: string,
    fn: (t: LookConf["tiles"][string]) => LookConf["tiles"][string],
  ): void {
    this.editLook((c) => {
      const t = fn({ ...(c.tiles[tile] ?? {}) });
      if (Object.keys(t).length) c.tiles[tile] = t;
      else delete c.tiles[tile];
      return c;
    });
  }

  editKit(name: string, fn: (c: KitConf) => KitConf): void {
    const e = this.kits.get(name);
    if (!e) return;
    e.conf = fn(structuredClone(e.conf));
    this.afterEdit();
  }

  private setPref(p: Partial<Prefs>): void {
    Object.assign(this.prefs, p);
    writeLocal(PREFS_KEY, this.prefs);
    this.refreshView();
  }

  private afterEdit(): void {
    this.sidebar.render();
    this.inspector.refreshMarks();
    this.refreshView();
  }

  private refreshView(): void {
    this.stage.show();
    const cur = this.currentKeys();
    const dirty = cur.kits.length + cur.looks.length > 0;
    // The look shown in the Look section of the right menu, with its unsaved mark.
    const name = byId("configName"), look = this.lookName();
    name.replaceChildren(look ?? "—");
    if (look && this.lookDirty(look)) {
      name.append(h("span", { class: "dirty-dot", attrs: { title: "unsaved changes" } }));
    }
    byId<HTMLButtonElement>("btnSave").disabled = !dirty;
    byId<HTMLButtonElement>("btnRevert").disabled = !dirty;
    byId<HTMLButtonElement>("btnSaveAll").disabled = !this.anyDirty();
    byId<HTMLButtonElement>("btnDuplicateLook").disabled = !this.lookName();
    byId<HTMLButtonElement>("btnDeleteLook").disabled = !this.lookName();
    byId<HTMLButtonElement>("btnDuplicateKit").disabled = !this.kitName();
    byId<HTMLButtonElement>("btnDeleteKit").disabled = !this.kitName();
  }

  // ---------- dirty, save, revert ----------

  kitDirty(name: string): boolean {
    const e = this.kits.get(name);
    return !!e && formatKit(e.conf) !== e.saved;
  }

  lookDirty(name: string): boolean {
    const e = this.looks.get(name);
    return !!e && formatLook(e.conf) !== e.saved;
  }

  private anyDirty(): boolean {
    return [...this.kits.keys()].some((n) => this.kitDirty(n)) ||
      [...this.looks.keys()].some((n) => this.lookDirty(n));
  }

  /** The dirty configs of the selection: a kit alone, or a look with the kits it uses. */
  private currentKeys(): { kits: string[]; looks: string[] } {
    const k = this.kitName();
    if (k) return { kits: this.kitDirty(k) ? [k] : [], looks: [] };
    const n = this.lookName(), e = n ? this.looks.get(n) : null;
    if (!n || !e) return { kits: [], looks: [] };
    const used = new Set([
      ...Object.values(e.conf.layers).map((l) => l.kit),
      ...Object.values(e.conf.tiles).map((t) => t.kit ?? ""),
    ]);
    return {
      kits: [...used].filter((u) => u && this.kits.has(u) && this.kitDirty(u)),
      looks: this.lookDirty(n) ? [n] : [],
    };
  }

  async save(): Promise<void> {
    await this.write(this.currentKeys());
  }

  async saveAll(): Promise<void> {
    await this.write({
      kits: [...this.kits.keys()].filter((n) => this.kitDirty(n)),
      looks: [...this.looks.keys()].filter((n) => this.lookDirty(n)),
    });
  }

  /** Writes kits first (a look reads them), then looks; each answer is the text on disk. */
  private async write(
    keys: { kits: string[]; looks: string[] },
  ): Promise<void> {
    if (!keys.kits.length && !keys.looks.length) {
      return setStatusLine(this.status, "Nothing to save.");
    }
    const done: string[] = [];
    try {
      for (const n of keys.kits) {
        const e = this.kits.get(n)!;
        e.saved = await saveConfig("kits", n, e.conf);
        e.conf = checkKit(JSON.parse(e.saved)).conf;
        done.push(`kits/${n}`);
      }
      for (const n of keys.looks) {
        const e = this.looks.get(n)!;
        e.saved = await saveConfig("looks", n, e.conf);
        e.conf = checkLook(JSON.parse(e.saved)).conf;
        done.push(`looks/${n}`);
      }
      setStatusLine(this.status, `Saved ${done.join(", ")}.`);
    } catch (e) {
      setStatusLine(
        this.status,
        `Save failed${done.length ? ` after ${done.join(", ")}` : ""}: ${
          errorText(e)
        }`,
        "error",
      );
    }
    this.sidebar.render();
    this.inspector.render();
    this.refreshView();
  }

  revert(): void {
    const k = this.currentKeys();
    for (const n of k.kits) this.kits.set(n, parseKit(this.kits.get(n)!.saved));
    for (const n of k.looks) {
      this.looks.set(n, parseLook(this.looks.get(n)!.saved));
    }
    this.select(this.validSel(this.sel) ?? this.firstSel(), true);
    setStatusLine(this.status, "Back to the saved files.");
  }

  // ---------- new, duplicate, delete ----------

  /** A free name: `base`, else base_2, base_3... */
  private freeName(base: string, taken: Map<string, unknown>): string {
    let n = base, i = 2;
    while (taken.has(n)) n = `${base}_${i++}`;
    return n;
  }

  private async newLook(): Promise<void> {
    const names = [...this.buildings.keys()];
    const cur = this.look()?.building ?? names[0] ?? "";
    const building = prompt(
      `New look of which building?\n${names.join(", ")}`,
      cur,
    )?.trim();
    if (!building) return;
    const b = this.buildings.get(building);
    if (!b) {
      return setStatusLine(
        this.status,
        `No building "${building}" in iso-config/generator-building.`,
        "error",
      );
    }
    const name = prompt(
      "Name of the look:",
      this.freeName(building, this.looks),
    )?.trim();
    if (!name) return;
    if (!NAME_RE.test(name)) {
      return setStatusLine(
        this.status,
        "A look name: letters, digits, _ and -.",
        "error",
      );
    }
    // The default kit of each family: the usual one, else the first kit of that archetype.
    const kitsByFamily: Partial<Record<KitRole, string>> = {};
    for (const fam of Object.keys(FAMILY_KITS) as KitRole[]) {
      kitsByFamily[fam] = this.kits.has(FAMILY_KITS[fam])
        ? FAMILY_KITS[fam]
        : [...this.kits].find(([, e]) => e.conf.archetype === fam)?.[0];
    }
    try {
      const conf = suggestLook(building, b, kitsByFamily);
      this.looks.set(
        name,
        parseLook(await saveConfig("looks", name, conf, true)),
      );
      this.looks = new Map(
        [...this.looks].sort(([a], [c]) => a.localeCompare(c)),
      );
      this.select({ kind: "look", look: name });
      setStatusLine(this.status, `Created looks/${name} from ${building}.`);
    } catch (e) {
      setStatusLine(this.status, `New look failed: ${errorText(e)}`, "error");
    }
  }

  private async duplicateLook(): Promise<void> {
    const from = this.lookName();
    if (!from) return;
    const name = prompt(
      `New look, a copy of "${from}":`,
      this.freeName(from, this.looks),
    )?.trim();
    if (!name) return;
    if (!NAME_RE.test(name)) {
      return setStatusLine(
        this.status,
        "A look name: letters, digits, _ and -.",
        "error",
      );
    }
    try {
      const text = await saveConfig(
        "looks",
        name,
        structuredClone(this.looks.get(from)!.conf),
        true,
      );
      this.looks.set(name, parseLook(text));
      this.looks = new Map(
        [...this.looks].sort(([a], [c]) => a.localeCompare(c)),
      );
      this.select({ kind: "look", look: name });
      setStatusLine(this.status, `Created looks/${name}.`);
    } catch (e) {
      setStatusLine(this.status, `Duplicate failed: ${errorText(e)}`, "error");
    }
  }

  private async deleteLook(): Promise<void> {
    const name = this.lookName();
    if (!name) return;
    if (!confirm(`Delete the look "${name}"?`)) return;
    try {
      await deleteConfig("looks", name);
      this.looks.delete(name);
      this.prefs.look = undefined;
      this.select(this.firstSel(), true);
      setStatusLine(this.status, `Deleted looks/${name}.`);
    } catch (e) {
      setStatusLine(this.status, `Delete failed: ${errorText(e)}`, "error");
    }
  }

  private async duplicateKit(): Promise<void> {
    const from = this.kitName();
    if (!from) return;
    const name = prompt(
      `New kit, a copy of "${from}":`,
      this.freeName(from, this.kits),
    )?.trim();
    if (!name) return;
    if (!NAME_RE.test(name)) {
      return setStatusLine(
        this.status,
        "A kit name: letters, digits, _ and -.",
        "error",
      );
    }
    try {
      const text = await saveConfig(
        "kits",
        name,
        structuredClone(this.kits.get(from)!.conf),
        true,
      );
      this.kits.set(name, parseKit(text));
      this.kits = new Map(
        [...this.kits].sort(([a], [c]) => a.localeCompare(c)),
      );
      this.select({ kind: "kit", kit: name });
      setStatusLine(this.status, `Created kits/${name}.`);
    } catch (e) {
      setStatusLine(this.status, `Duplicate failed: ${errorText(e)}`, "error");
    }
  }

  private async deleteKit(): Promise<void> {
    const name = this.kitName();
    if (!name) return;
    const users = this.kitUsers(name);
    if (users.length) {
      return setStatusLine(
        this.status,
        `"${name}" is used by ${users.join(", ")}: not deleted.`,
        "error",
      );
    }
    if (!confirm(`Delete the kit "${name}"?`)) return;
    try {
      await deleteConfig("kits", name);
      this.kits.delete(name);
      this.select(this.firstSel(), true);
      setStatusLine(this.status, `Deleted kits/${name}.`);
    } catch (e) {
      setStatusLine(this.status, `Delete failed: ${errorText(e)}`, "error");
    }
  }

  /** Archetype ids, for the inspector. */
  archetypes(): string[] {
    return [...BUILDING_ARCHETYPES.keys()];
  }
}

/** A file's text with LF line ends (the format the store writes), so a checked-out CRLF file is not "changed". */
const lf = (text: string) => text.replace(/\r\n/g, "\n");

function parseKit(text: string): KitEntry {
  try {
    const { conf, problems } = checkKit(JSON.parse(text));
    return { saved: lf(text), conf, problems };
  } catch (e) {
    return {
      saved: lf(text),
      conf: checkKit({}).conf,
      problems: [errorText(e)],
    };
  }
}

function parseLook(text: string): LookEntry {
  try {
    const { conf, problems } = checkLook(JSON.parse(text));
    return { saved: lf(text), conf, problems };
  } catch (e) {
    return {
      saved: lf(text),
      conf: checkLook({}).conf,
      problems: [errorText(e)],
    };
  }
}
