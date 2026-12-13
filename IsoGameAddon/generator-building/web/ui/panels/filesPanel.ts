/**
 * "Config files" card, first of the side menu: the JSON files of IsoConf/buildings/
 * (served by configFiles.ts), one row each with Open and Delete (asks to
 * confirm in place). Save writes into the open file; New saves the current
 * config into a new file. default.json is opened at start and cannot be deleted.
 */
import type { BuildingConfig } from "../../../../lib/engine/generator/building/types.ts";
import type { EditorContext } from "../../state.ts";
import { normalizeConfig } from "../../../../lib/engine/generator/building/config/normalize.ts";
import { delegate, esc } from "../../../../lib/web/dom.ts";

const API = "./api/configs";
/** Opened at start; cannot be deleted (see configFiles.ts). */
export const TEMPLATE_NAME = "default";
const NAME = /^[A-Za-z0-9_-]{1,64}$/;

const toJson = (cfg: BuildingConfig) => JSON.stringify(cfg, null, 2);

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error ?? `${res.status} ${res.statusText}`);
  return body as T;
}

export class FilesPanel {
  private files: string[] = [];
  /** File the current config was loaded from / saved to ("" = none). */
  private current = "";
  /** JSON at the last load / save, to show unsaved changes. */
  private savedJson = "";
  /** File whose Delete is waiting for "Yes". */
  private confirming = "";
  private ctx!: EditorContext;

  /** `onList` gets the file names after each refresh (the import card lists them too). */
  constructor(
    private readonly root: HTMLElement,
    private readonly onList: (files: string[]) => void = () => {},
  ) {}

  /** Binds the card, then loads the file list and default.json. */
  async start(ctx: EditorContext): Promise<void> {
    this.ctx = ctx;
    this.bind();
    this.render();
    try {
      await this.refreshList();
      if (this.files.includes(TEMPLATE_NAME)) await this.load(TEMPLATE_NAME);
    } catch (e) {
      this.status(`file list unavailable: ${(e as Error).message}`, true);
    }
  }

  private render(): void {
    const rows = this.files
      .map((f) => {
        const open = f === this.current;
        const actions = this.confirming === f
          ? `<span class="small">Delete ${esc(f)}.json?</span>
             <button data-cf-yes="${esc(f)}" class="danger solid">Yes, delete</button>
             <button data-cf-no>No</button>`
          : `<button data-cf-open="${esc(f)}" title="open this file (replaces the current config)">Open</button>
             ${
            f === TEMPLATE_NAME
              ? `<button disabled title="${TEMPLATE_NAME}.json is opened at start: it cannot be deleted">Delete</button>`
              : `<button data-cf-del="${esc(f)}" title="delete this file">Delete</button>`
          }`;
        return `<li class="${open ? "cur" : ""}"><span class="cf-name">${esc(f)}.json${
          open ? ` <span class="small">(open)</span>` : ""
        }</span><span class="cf-act">${actions}</span></li>`;
      })
      .join("");
    this.root.innerHTML = `<ul class="cf-list">${rows || `<li class="small">No file.</li>`}</ul>
      <div class="row">
        <button id="cf-save" class="primary"${this.current ? "" : " disabled"} title="save the current config into the open file">Save${
      this.current ? ` ${esc(this.current)}.json` : ""
    }</button>
        <button id="cf-new" title="save the current config into a new file">New…</button>
      </div>
      <div id="cf-status" class="small"></div>`;
    this.update(this.ctx.state.cfg);
  }

  /** Refreshes the saved / unsaved status. */
  update(cfg: BuildingConfig): void {
    if (!this.current) return this.status("not saved to a file");
    const dirty = toJson(cfg) !== this.savedJson;
    this.status(dirty ? `${this.current}.json · unsaved changes` : `${this.current}.json · saved`, dirty);
  }

  private status(text: string, warn = false): void {
    const el = this.root.querySelector<HTMLElement>("#cf-status");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("warn", warn);
  }

  private get dirty(): boolean {
    return toJson(this.ctx.state.cfg) !== this.savedJson;
  }

  private async refreshList(): Promise<void> {
    this.files = await api<string[]>("");
    this.render();
    this.onList(this.files);
  }

  private async load(name: string): Promise<void> {
    const { state } = this.ctx;
    state.cfg = normalizeConfig(await api<BuildingConfig>(`/${name}`));
    state.selectedLink = null;
    state.undo = null;
    this.current = name;
    this.savedJson = toJson(state.cfg);
    this.render();
    this.ctx.rerender();
  }

  private async save(name: string): Promise<void> {
    const json = toJson(this.ctx.state.cfg);
    await api(`/${name}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: json });
    this.current = name;
    this.savedJson = json;
    this.render();
  }

  /** Saves the current config into a new file, which becomes the open one. */
  private async create(): Promise<void> {
    const name = prompt("New config file name (letters, digits, _ -), saved from the current config:")?.trim();
    if (!name) return;
    if (!NAME.test(name)) return alert("Use letters, digits, _ and - only.");
    if (this.files.includes(name)) return alert(`${name}.json already exists.`);
    const { cfg } = this.ctx.state;
    cfg.id = name;
    cfg.name = name;
    const json = toJson(cfg);
    await api(`/${name}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: json });
    this.current = name;
    this.savedJson = json;
    await this.refreshList();
    this.ctx.rerender();
  }

  private async remove(name: string): Promise<void> {
    await api(`/${name}`, { method: "DELETE" });
    if (name === this.current) this.current = "";
    await this.refreshList();
  }

  private bind(): void {
    const run = (job: () => Promise<void>) => job().catch((e) => alert((e as Error).message));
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
      "#cf-save": () => run(() => this.current ? this.save(this.current) : this.create()),
      "#cf-new": () => run(() => this.create()),
    });
  }
}
