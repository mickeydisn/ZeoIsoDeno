/// <reference lib="dom" />
/**
 * The frame shared by the building tools that edit one folder of configs (3D kits, 2D kits, buildings): the header with
 * the path of the tools and one Save button, the list on the left, the picture in the middle, the settings on the right.
 * It holds the open files: unsaved changes, undo, new / duplicate / delete, and the files changed elsewhere.
 *
 * A tool gives a `Tool`: what its files are, and what to draw. The page is `<tool>/#<name>/<part>`.
 */
import { folder } from "../ui/folderList.ts";
import type { ConfigDomainId } from "@iso-engine/config/pipeline.ts";
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { type BuildingFiles, type BuildingLibrary, readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import { mountAppNav } from "../appNav.ts";
import { mountHelpToggle, rememberSections } from "../appShell.ts";
import { AssetImages } from "../asset/assetStack.ts";
import { configClient } from "../configClient.ts";
import { h, isTyping, readLocal, writeLocal } from "../dom.ts";
import { JsonHistory } from "../history.ts";
import { fetchJson, jsonBody } from "../http.ts";
import { badge, type BadgeKind, button, section, swatches } from "../ui/controls.ts";
import { askName, askSure } from "../ui/dialogs.ts";
import { buildingSteps, type StepId } from "./steps.ts";
import { editorPage } from "../editorPage.ts";

/** The buildings' routes (libs/server/building/buildings.ts), served by each tool. */
const API = "/building-config/api";

interface Doc<T> {
  conf: T;
  /** Its text when read or saved. */
  saved: string;
  rev: string;
}

export interface Tool<T extends object> {
  id: StepId;
  title: string;
  /** What the tool does, in one line. */
  what: string;
  domain: ConfigDomainId;
  /** One of its files: "kit", "building". */
  noun: string;
  check(raw: unknown): { conf: T; problems: string[] };
  /** The files of the library this tool edits. */
  files(lib: BuildingLibrary): Record<string, T>;
  blank(): T;
  /** The folder of the list a file is in, and the order of the folders (others: by name). */
  group(name: string, conf: T): string;
  groups?: readonly string[];
  badge(name: string, conf: T): { label: string; kind: BadgeKind; title: string };
  /** Buttons over the list, one row per question: only the files that answer the picked one are listed ("" lists all). */
  filters?: { id: string; label: string; options: { value: string; label: string; title?: string }[]; of(name: string, conf: T): string }[];
  /** The rows under a file: its sets of colours. */
  parts?(name: string, conf: T): { name?: string; part: string; label: string; colors: string[] }[];
  /** A file listed as a row under another one (its `parts`), not on its own. */
  under?(name: string, conf: T): string | undefined;
  /** Its name in the list, when not the file's. */
  label?(name: string, conf: T): string;
  /** Why this file cannot be changed here ("": it can). */
  readOnly?(name: string, conf: T): string;
  /** Once a file is saved, created or deleted. */
  written?(name: string): Promise<unknown>;
  /** The files that need this one: it cannot be deleted. */
  users(name: string): string[];
  /** A name that cannot be deleted. */
  locked?: string;
  /** Draws the middle and the right menu of the open file. */
  stage(host: HTMLElement): void;
  settings(): (Node | null)[];
  /** Over the list. */
  top?(): Node | null;
  /** False: the file is not listed now. */
  only?(name: string): boolean;
  /** The stage and the settings are drawn with no file open: the tool draws what it picks itself (a place, say). */
  alwaysDraws?: boolean;
  /** No New button and no File section: the tool neither makes nor removes files. */
  noFiles?: boolean;
  /** Under the list. */
  aside?(): Node | null;
}

export class Studio<T extends object> {
  lib!: BuildingLibrary;
  envModels: Record<string, ModelConf> = {};
  labels: AssetLabelInfo[] = [];
  images!: AssetImages;
  current = "";
  /** What is picked in the open file: a piece, a set of colours... */
  part = "";
  /** Settings of the view, kept in the browser. */
  prefs: Record<string, unknown>;
  private docs = new Map<string, Doc<T>>();
  private histories = new Map<string, JsonHistory<T>>();
  private tool!: Tool<T>;
  private query = "";
  /** Files this page created, saved or deleted: counted before and after, so a reading never brings back an older state. */
  private writes = 0;
  private repaint: () => void = () => {};
  private readonly list = h("div", { class: "st-list" });
  private readonly aside = h("div");
  private readonly over = h("div");
  private readonly filterRows = h("div", { class: "st-filters" });
  private readonly title = h("div", { class: "stage-h" });
  private readonly stage = h("div", { class: "st-stage" });
  private readonly right = h("aside", { class: "inspector" });
  private readonly status = h("div", { class: "status", attrs: { role: "status", "aria-live": "polite" } }, "Loading…");
  private readonly btnSave = button("Save", () => this.run(() => this.save()), { class: "primary", title: "Save (Ctrl+S)" });
  private readonly btnUndo = button("Undo", () => this.undo("undo"), { title: "Undo (Ctrl+Z)" });
  private readonly btnRedo = button("Redo", () => this.undo("redo"), { title: "Redo (Ctrl+Y)" });

  constructor(id: StepId) {
    this.prefs = readLocal(`studio:${id}`);
  }

  async start(tool: Tool<T>, host: HTMLElement): Promise<void> {
    this.tool = tool;
    this.frame(host);
    mountAppNav(tool.id);
    mountHelpToggle(tool.id);
    rememberSections(tool.id);
    this.bind();
    try {
      await this.load();
      const [name, part] = location.hash.slice(1).split("/").map(decodeURIComponent);
      const last = String(this.prefs.last ?? "");
      const listed = (n: string) => this.docs.has(n) && tool.only?.(n) !== false;
      this.open(this.docs.has(name) ? name : listed(last) ? last : this.names().find(listed) ?? "", part ?? "");
      this.say(name && !this.docs.has(name) ? `There is no ${tool.noun} "${name}".` : "", !!name && !this.docs.has(name));
    } catch (e) {
      this.say(`Cannot read the configs: ${(e as Error).message}`, true);
    }
  }

  // ---------- the files ----------

  get conf(): T {
    return this.docs.get(this.current)!.conf;
  }

  names(): string[] {
    return [...this.docs.keys()].sort();
  }

  private async load(): Promise<void> {
    const writes = this.writes;
    const [state, mine, assets] = await Promise.all([
      fetchJson<BuildingFiles & { envModels: Record<string, ModelConf> }>(`${API}/state`, { cache: "no-store" }),
      configClient.list(this.tool.domain),
      fetchJson<{ labels: AssetLabelInfo[] }>(`${API}/assets`),
    ]);
    // this page wrote a file meanwhile: what was read may miss it
    if (writes !== this.writes) return this.load();
    this.lib = readLibrary(state);
    this.envModels = state.envModels;
    this.labels = assets.labels;
    this.images = new AssetImages(assets.labels, (src) => `${API}/image?path=${encodeURIComponent(src)}`, () => this.repaint());
    const files = this.tool.files(this.lib), before = this.docs;
    this.docs = new Map();
    for (const { name, value, rev } of mine.entries) {
      const old = before.get(name), conf = this.tool.check(value).conf;
      // a file being edited here keeps its changes; saving it tells if it changed elsewhere
      if (old && this.dirty(name, old)) this.docs.set(name, old), files[name] = old.conf;
      else this.docs.set(name, { conf, saved: JSON.stringify(conf), rev }), files[name] = conf;
    }
  }

  private dirty(name: string, doc = this.docs.get(name)): boolean {
    return !!doc && JSON.stringify(doc.conf) !== doc.saved;
  }

  open(name: string, part = ""): void {
    this.current = name, this.part = part;
    if (name) this.setPrefs({ last: name });
    this.address();
    this.render();
    this.list.querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  }

  pick(part: string): void {
    this.part = part;
    this.address();
    this.render();
  }

  private address(): void {
    history.replaceState(null, "", this.current ? `#${[this.current, this.part].filter(Boolean).map(encodeURIComponent).join("/")}` : location.pathname);
  }

  setPrefs(p: Record<string, unknown>): void {
    Object.assign(this.prefs, p);
    writeLocal(`studio:${this.tool.id}`, this.prefs);
  }

  /**
   * Changes the open file. `key`: changes with the same key one after the other (a slider, a text) are one undo step, and
   * the right menu is not drawn again under the hand.
   */
  edit(change: (conf: T) => void, key?: string): void {
    const before = this.conf, next = structuredClone(before);
    change(next);
    if (JSON.stringify(next) === JSON.stringify(before)) return;
    this.history().push(before, "", key);
    this.put(next);
    key ? this.renderStage() : this.render();
  }

  private put(conf: T): void {
    this.docs.get(this.current)!.conf = conf;
    this.tool.files(this.lib)[this.current] = conf;
  }

  private history(name = this.current): JsonHistory<T> {
    return this.histories.get(name) ?? this.histories.set(name, new JsonHistory<T>()).get(name)!;
  }

  private undo(way: "undo" | "redo"): void {
    const step = this.current ? this.history()[way](this.conf) : null;
    if (step) this.put(step.state), this.render();
  }

  async save(): Promise<void> {
    const name = this.current, doc = this.docs.get(name);
    if (!doc || !this.dirty(name)) return;
    const text = JSON.stringify(doc.conf);
    const { entry } = await this.written(configClient.put(this.tool.domain, name, doc.conf, { expect: doc.rev }));
    doc.saved = text, doc.rev = entry.rev;
    this.histories.get(name)?.seal();
    this.render();
    await this.after(name);
    this.say(`${name} saved.`);
  }

  /** What follows a file written: read again, since it may change other files. */
  private async after(name: string): Promise<void> {
    if (!this.tool.written) return;
    this.say(`${name}: drawing it…`);
    await this.written(this.tool.written(name));
    await this.load();
    this.render();
  }

  private async written<R>(job: Promise<R>): Promise<R> {
    this.writes++;
    try {
      return await job;
    } finally {
      this.writes++;
    }
  }

  private async create(conf: T, title: string, suggest: string): Promise<void> {
    const name = await askName(title, suggest, (n) => this.docs.has(n));
    if (!name) return;
    const { entry } = await this.written(configClient.put(this.tool.domain, name, conf, { create: true }));
    const read = this.tool.check(entry.value).conf;
    this.docs.set(name, { conf: read, saved: JSON.stringify(read), rev: entry.rev });
    this.tool.files(this.lib)[name] = read;
    this.open(name);
    await this.after(name);
    this.say(`${name} created.`);
  }

  private async remove(): Promise<void> {
    const name = this.current, rev = this.docs.get(name)!.rev;
    if (!await askSure(`Delete the ${this.tool.noun} "${name}"? This cannot be undone here.`, "Delete")) return;
    await this.written(configClient.remove(this.tool.domain, name, { expect: rev }));
    this.docs.delete(name);
    delete this.tool.files(this.lib)[name];
    this.open(this.names()[0] ?? "");
    await this.after(name);
    this.say(`${name} deleted.`);
  }

  private async revert(): Promise<void> {
    if (!await askSure(`Drop the unsaved changes of "${this.current}"?`, "Drop the changes")) return;
    this.history().push(this.conf);
    this.put(JSON.parse(this.docs.get(this.current)!.saved));
    this.render();
  }

  /** The 2D kits of a 3D kit follow it: one for each of its sets of colours. Returns their names. */
  async syncKit2d(kit: string): Promise<string[]> {
    return (await fetchJson<{ made: string[] }>(`${API}/kit2d`, configClient.sign(jsonBody("POST", { kit })))).made;
  }

  /** Runs a job that may fail: its error goes to the status line. */
  run(job: () => Promise<unknown>): void {
    job().catch((e) => this.say((e as Error).message, true));
  }

  say(text: string, bad = false): void {
    this.status.textContent = text;
    this.status.classList.toggle("error", bad);
  }

  // ---------- the page ----------

  private frame(host: HTMLElement): void {
    const search = h("input", { type: "search", placeholder: `Search a ${this.tool.noun}`, autocomplete: "off", spellcheck: false });
    search.addEventListener("input", () => (this.query = search.value.trim().toLowerCase(), this.renderList()));
    host.classList.add("shell", "studio");
    host.replaceChildren(
      h("header", { class: "top" }, h("div", { class: "top-row" },
        h("div", { class: "brand" }, h("h1", null, this.tool.title), h("p", null, this.tool.what)),
        buildingSteps(this.tool.id),
        this.status,
        h("div", { class: "actions" }, this.btnUndo, this.btnRedo, this.btnSave))),
      h("div", { class: "workspace" },
        h("aside", { class: "sidebar" },
          h("div", { class: "list-tools" }, search, this.tool.noFiles ? null : button("New", () => this.run(() => this.create(this.tool.blank(), `New ${this.tool.noun}`, "")), { title: `A new ${this.tool.noun}` })),
          this.over,
          this.filterRows,
          this.list,
          this.aside),
        h("section", { class: "main" }, this.title, this.stage),
        this.right),
    );
  }

  render(): void {
    this.renderList();
    const top = this.right.scrollTop;
    const drawn = this.current || this.tool.alwaysDraws;
    this.right.replaceChildren(...(drawn ? [...this.tool.settings().filter((n): n is Node => !!n), ...(this.current && !this.tool.noFiles ? [this.fileSection()] : [])] : []));
    this.right.scrollTop = top;
    this.renderStage();
  }

  /** The list (its badges), the title, the buttons and the picture; not the right menu. */
  renderStage(): void {
    this.renderList();
    if (!this.current && !this.tool.alwaysDraws) return this.stage.replaceChildren(h("p", { class: "empty" }, `Pick a ${this.tool.noun} in the list, or make one with New.`));
    this.tool.stage(this.stage);
  }

  /** What to draw again when a picture arrives. */
  onImages(fn: () => void): void {
    this.repaint = fn;
  }

  private renderList(): void {
    const { tool } = this, groups = new Map<string, string[]>();
    const picked = (id: string) => String(this.prefs[`filter:${id}`] ?? "");
    this.filterRows.replaceChildren(...(tool.filters ?? []).map((f) => {
      const all = this.names().filter((n) => !tool.under?.(n, this.docs.get(n)!.conf)).map((n) => f.of(n, this.docs.get(n)!.conf)), count = (v: string) => v ? all.filter((x) => x === v).length : all.length;
      return h("div", { class: "st-chips", attrs: { role: "group", "aria-label": f.label } }, ...[{ value: "", label: "All" }, ...f.options].map((o) => {
        const b = h("button", { type: "button", title: "title" in o ? o.title : "", attrs: { "aria-pressed": String(picked(f.id) === o.value) } }, o.label, h("small", null, count(o.value)));
        b.addEventListener("click", () => (this.setPrefs({ [`filter:${f.id}`]: o.value }), this.renderList()));
        return b;
      }));
    }));
    for (const n of this.names()) {
      const { conf } = this.docs.get(n)!, g = tool.group(n, conf);
      if (this.query && !`${n} ${g}`.toLowerCase().includes(this.query)) continue;
      if (tool.under?.(n, conf) || tool.only?.(n) === false) continue;
      if (tool.filters?.some((f) => picked(f.id) && f.of(n, conf) !== picked(f.id))) continue;
      (groups.get(g) ?? groups.set(g, []).get(g)!).push(n);
    }
    const order = (g: string) => (tool.groups?.indexOf(g) ?? -1) + 1 || 1e3;
    const mine = this.current ? tool.group(this.current, this.conf) : "";
    const shut = (this.prefs.shut ?? {}) as Record<string, boolean>;
    const top = this.list.parentElement?.scrollTop ?? 0;
    this.list.replaceChildren(...[...groups].sort(([a], [b]) => order(a) - order(b) || (a < b ? -1 : 1)).map(([g, names]) => {
      const el = folder({
        class: `folder disclose${g === mine ? " is-current" : ""}`,
        open: !!this.query || (shut[g] === undefined ? g === mine || groups.size < 8 : !shut[g]),
        title: [g],
        count: names.length,
        items: names.map((n) => {
          const conf = this.docs.get(n)!.conf, b = tool.badge(n, conf), parts = tool.parts?.(n, conf) ?? [];
          const row = h("button", { type: "button", class: `menu-item${n === this.current || parts.some((p) => p.name === this.current) ? " is-active" : ""}`, title: n, dataset: { name: n } },
            h("span", { class: "name" }, tool.label?.(n, conf) ?? n), this.dirty(n) && h("span", { class: "dirty-dot", title: "Unsaved changes" }), badge(b.label, b.kind, b.title));
          if (parts.length < 2) return row;
          return h("div", { class: "st-kit" }, row, h("div", { class: "st-parts" }, ...parts.map((p) =>
            h("button", { type: "button", class: (p.name ?? n) === this.current && p.part === this.part ? "is-active" : "", title: `${n}, colours: ${p.label}`, dataset: { name: p.name ?? n, part: p.part } }, swatches(p.colors.slice(0, 4)), p.label))));
        }),
      });
      el.querySelector("summary")!.addEventListener("click", () => this.setPrefs({ shut: { ...shut, [g]: el.open } }));
      return el;
    }));
    if (!groups.size) this.list.replaceChildren(h("p", { class: "empty" }, `No ${tool.noun} here.`));
    if (this.list.parentElement) this.list.parentElement.scrollTop = top;
    const over = tool.top?.();
    if (over && over !== this.over.firstChild) this.over.replaceChildren(over);
    this.aside.replaceChildren(...[tool.aside?.()].filter((n): n is Node => !!n));

    const dirty = this.dirty(this.current), history = this.current ? this.history() : null;
    this.btnSave.disabled = !dirty;
    this.btnUndo.disabled = !history?.canUndo, this.btnRedo.disabled = !history?.canRedo;
    if (this.current) {
      const b = tool.badge(this.current, this.conf);
      this.title.replaceChildren(h("h2", null, this.tool.label?.(this.current, this.conf) ?? this.current), badge(b.label, b.kind, b.title), h("p", { class: "hint" }, dirty ? "Unsaved changes" : b.title));
    } else this.title.replaceChildren();
  }

  private fileSection(): HTMLElement {
    const { tool, current } = this, users = tool.users(current), made = tool.readOnly?.(current, this.conf);
    const why = made ? made : current === tool.locked ? "It is always there" : users.length ? `Used by ${users.join(", ")}` : "";
    return section("secFile", "File", "", false,
      h("p", { class: "hint st-note" }, `iso-config/${tool.domain}/${current}.json`),
      h("div", { class: "btn-row" },
        !made && button("Duplicate", () => this.run(() => this.create(structuredClone(this.conf), `Duplicate ${current}`, `${current}-copy`))),
        button("Drop changes", () => this.run(() => this.revert()), { disabled: !this.dirty(current) }),
        button("Delete", () => this.run(() => this.remove()), { class: "danger", disabled: !!why, title: why })));
  }

  private bind(): void {
    this.list.addEventListener("click", (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-name]");
      if (b) this.open(b.dataset.name!, b.dataset.part ?? "");
    });
    addEventListener("hashchange", () => {
      const [name, part] = location.hash.slice(1).split("/").map(decodeURIComponent);
      if (this.docs.has(name)) this.open(name, part ?? "");
    });
    editorPage({ dirty: () => [...this.docs.keys()].some((n) => this.dirty(n)), save: () => this.run(() => this.save()) });
    addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if ((key === "z" || key === "y") && !isTyping()) {
        e.preventDefault();
        this.undo(key === "y" || e.shiftKey ? "redo" : "undo");
      }
    });
    // A graph, a kit, a building or a picture changed elsewhere: read again (what is edited here stays).
    configClient.onSettled({ domain: ["generator-building-graph", "asset-building-kit", "asset-voxel-building-kit", "building-config", "asset-manager"] }, () =>
      this.run(async () => {
        await this.load();
        const gone = this.current;
        if (this.docs.has(gone)) return this.render();
        // never another file under the hand without telling
        this.open("");
        if (gone) this.say(`${gone} was deleted elsewhere. Pick another ${this.tool.noun} in the list.`, true);
      }), { others: true });
  }
}
