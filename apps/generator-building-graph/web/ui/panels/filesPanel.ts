/**
 * The Graph section, first of the right menu: the files of iso-config/generator-building-graph/, one row each with the
 * buildings that use it, Open and Delete (asks to confirm in place); "Save as new graph" copies the open one.
 * default (or the file of the page's #<name>) is opened at start; default cannot be deleted.
 * Also drives the header: Reload, Revert, Save (Ctrl+S) and the status line.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { EditorContext } from "../../state.ts";
import { deleteGraph, type GraphInfo, listGraphs, readGraph, saveGraph } from "../../api.ts";
import {
  byId,
  delegate,
  esc,
  isTyping,
  warnBeforeUnload,
} from "../../../../../libs/web/dom.ts";
import { configClient } from "../../../../../libs/web/configClient.ts";

/** Opened at start; cannot be deleted (see configFiles.ts). */
export const TEMPLATE_NAME = "default";
const NAME = /^[A-Za-z0-9_-]{1,64}$/;

const toJson = (cfg: BuildingConfig) => JSON.stringify(cfg, null, 2);

export class FilesPanel {
  private graphs: GraphInfo[] = [];
  /** File the current config was loaded from / saved to ("" = none): state.file, and the page's #<name>. */
  private get current(): string {
    return this.ctx?.state.file ?? "";
  }
  private set current(name: string) {
    this.ctx.state.file = name;
    history.replaceState(null, "", name ? `#${encodeURIComponent(name)}` : location.pathname + location.search);
  }
  /** Its rev when read or saved (If-Match of the next save: a change made elsewhere meanwhile answers 409). */
  private rev = "";
  /** JSON at the last load / save, to show unsaved changes. */
  private savedJson = "";
  /** File whose Delete is waiting for "Yes". */
  private confirming = "";
  private ctx!: EditorContext;
  private readonly statusEl = byId("status");
  private readonly btnSave = byId<HTMLButtonElement>("btnSave");
  private readonly btnRevert = byId<HTMLButtonElement>("btnRevert");

  /** `onList` gets the file names after each refresh (the import card lists them too). */
  constructor(
    private readonly root: HTMLElement,
    private readonly onList: (files: string[]) => void = () => {},
  ) {}

  /** Binds the card, then loads the file list and default.json. */
  async start(ctx: EditorContext): Promise<void> {
    this.ctx = ctx;
    this.bind();
    warnBeforeUnload(() => !!this.current && this.dirty);
    // A building config saved, created or deleted elsewhere: the list (and the open file, unless edited) read again.
    configClient.onSettled({ domain: ["generator-building-graph", "building-config"] }, (changes) => {
      const open = this.current;
      const touched = !!open &&
        changes.some((c) => c.kind === "resync" || (c.domain === "generator-building-graph" && c.name === open));
      if (touched && this.dirty) {
        this.status(
          `${open}.json changed elsewhere: Reload to see it (drops the unsaved changes).`,
          "error",
        );
      }
      const job = touched && !this.dirty ? this.reload() : this.refreshList();
      job.catch((e) => this.status((e as Error).message, "error"));
    }, { others: true });
    this.render();
    try {
      await this.refreshList();
      // #<name> (a link from Building Config) opens that file, else default.json.
      const wanted = decodeURIComponent(location.hash.slice(1)).split("/")[0];
      const first = this.has(wanted) ? wanted : TEMPLATE_NAME;
      if (this.has(first)) await this.load(first);
    } catch (e) {
      this.status(`File list unavailable: ${(e as Error).message}`, "error");
    }
  }

  /** Reads the file list and the open file again (asks first to drop unsaved changes). */
  private async reload(): Promise<void> {
    if (
      this.current && this.dirty &&
      !confirm(`Drop the unsaved changes of ${this.current}.json?`)
    ) return;
    await this.refreshList();
    if (this.current && this.has(this.current)) {
      await this.load(this.current);
    } else this.update(this.ctx.state.cfg);
  }

  private has(name: string): boolean {
    return this.graphs.some((g) => g.name === name);
  }

  private render(): void {
    const rows = this.graphs.map(({ name, buildings }) => {
      const open = name === this.current, f = esc(name), n = buildings.length;
      const used = `<span class="small" title="${esc(buildings.join(", "))}">${n ? `${n} use${n > 1 ? "s" : ""}` : "not used"}</span>`;
      const locked = name === TEMPLATE_NAME ? "the default graph is always there" : n ? `used by ${buildings.join(", ")}` : "";
      const actions = this.confirming === name
        ? `<span class="small">Delete ${f}?</span> <button data-cf-yes="${f}" class="danger solid">Yes, delete</button> <button data-cf-no>No</button>`
        : `${open ? "" : `<button data-cf-open="${f}">Open</button>`}<button data-cf-del="${f}"${
          locked ? ` disabled title="${esc(locked)}"` : ` title="delete this graph"`
        }>Delete</button>`;
      return `<li class="${open ? "cur" : ""}"><span class="cf-name">${f} ${used}</span><span class="cf-act">${actions}</span></li>`;
    }).join("");
    this.root.innerHTML = `<ul class="cf-list">${rows || `<li class="small">No graph.</li>`}</ul>
      <p class="help">A graph is shared: saving it changes every building that uses it. Weights and steps set in a building stay its own.</p>
      <div class="btn-row"><button id="cf-new" title="copy the open graph into a new file">Save as new graph…</button></div>`;
    this.update(this.ctx.state.cfg);
  }

  /** Refreshes the header: Save / Revert and the saved / unsaved status. */
  update(cfg: BuildingConfig): void {
    const dirty = toJson(cfg) !== this.savedJson;
    // With no open file, Save asks for a name (New…).
    this.btnSave.disabled = !!this.current && !dirty;
    this.btnSave.title = this.current
      ? `Save the config into ${this.current}.json (Ctrl+S)`
      : "Save the config into a new file (Ctrl+S)";
    this.btnRevert.disabled = !this.current || !dirty;
    // Summary of the Config section.
    const sum = byId("fileSum");
    sum.textContent = this.current
      ? `${this.current}.json${dirty ? " · unsaved" : ""}`
      : "not saved";
    sum.classList.toggle("warn", !this.current || dirty);
    if (!this.current) return this.status("Not saved to a file.", "warn");
    this.status(
      dirty
        ? `${this.current}.json · unsaved changes`
        : `${this.current}.json · saved`,
      dirty ? "warn" : undefined,
    );
  }

  private status(text: string, kind?: "error" | "warn"): void {
    this.statusEl.textContent = text;
    this.statusEl.classList.toggle("error", kind === "error");
    this.statusEl.classList.toggle("warn", kind === "warn");
  }

  private get dirty(): boolean {
    return toJson(this.ctx.state.cfg) !== this.savedJson;
  }

  private async refreshList(): Promise<void> {
    this.graphs = await listGraphs();
    this.render();
    this.onList(this.graphs.map((g) => g.name));
  }

  private async load(name: string): Promise<void> {
    const { state } = this.ctx;
    const { cfg, rev } = await readGraph(name);
    this.rev = rev;
    state.cfg = cfg;
    state.selectedLink = null;
    state.undo = null;
    this.current = name;
    this.savedJson = toJson(state.cfg);
    this.render();
    this.ctx.rerender();
  }

  private async save(name: string): Promise<void> {
    const { cfg } = this.ctx.state, json = toJson(cfg);
    this.rev = await saveGraph(name, cfg, this.rev);
    this.savedJson = json;
    this.render();
  }

  /** Saves the current config into a new file, which becomes the open one. */
  private async create(): Promise<void> {
    const name = prompt(
      "New config file name (letters, digits, _ -), saved from the current config:",
    )?.trim();
    if (!name) return;
    if (!NAME.test(name)) return alert("Use letters, digits, _ and - only.");
    if (this.has(name)) return alert(`${name}.json already exists.`);
    const { cfg } = this.ctx.state;
    cfg.id = name;
    cfg.name = name;
    this.rev = await saveGraph(name, cfg);
    this.current = name;
    this.savedJson = toJson(cfg);
    await this.refreshList();
    this.ctx.rerender();
  }

  private async remove(name: string): Promise<void> {
    await deleteGraph(name);
    if (name === this.current) this.current = "";
    await this.refreshList();
  }

  private bind(): void {
    const run = (job: () => Promise<void>) =>
      job().catch((e) => this.status((e as Error).message, "error"));
    const save = () =>
      run(() => this.current ? this.save(this.current) : this.create());
    byId("btnReload").addEventListener("click", () => run(() => this.reload()));
    this.btnSave.addEventListener("click", save);
    this.btnRevert.addEventListener("click", () => {
      if (
        this.current &&
        confirm(
          `Back to the saved ${this.current}.json? The changes since are lost.`,
        )
      ) {
        run(() => this.load(this.current));
      }
    });
    window.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
        ev.preventDefault();
        // Commit the field being typed in first (its change event).
        if (isTyping()) (document.activeElement as HTMLElement).blur();
        save();
      }
    });
    delegate(this.root, "click", {
      "[data-cf-open]": (el) =>
        run(async () => {
          if (this.dirty && !confirm("Discard the unsaved changes?")) return;
          await this.load(el.dataset.cfOpen!);
        }),
      "[data-cf-del]": (el) => {
        this.confirming = el.dataset.cfDel!;
        this.render();
      },
      "[data-cf-yes]": (el) => {
        this.confirming = "";
        run(() => this.remove(el.dataset.cfYes!));
      },
      "[data-cf-no]": () => {
        this.confirming = "";
        this.render();
      },
      "#cf-new": () => run(() => this.create()),
    });
  }
}
