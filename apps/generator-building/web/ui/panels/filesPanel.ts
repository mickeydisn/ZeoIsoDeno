/**
 * Config section, first of the right menu: the JSON files of iso-config/generator-building/
 * (served by configFiles.ts), one row each with Open and Delete (asks to
 * confirm in place); New saves the current config into a new file.
 * default.json (or the file of the page's #<name>) is opened at start; default.json cannot be deleted.
 * Also drives the header: Reload, Revert, Save (Ctrl+S) and the status line.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { EditorContext } from "../../state.ts";
import { graphText, groupLooks, withGraph } from "../../families.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import {
  byId,
  delegate,
  esc,
  isTyping,
  warnBeforeUnload,
} from "../../../../../libs/web/dom.ts";
import { fetchJson } from "../../../../../libs/web/http.ts";
import { configClient } from "../../../../../libs/web/configClient.ts";

const API = "./api/configs";
/** Opened at start; cannot be deleted (see configFiles.ts). */
export const TEMPLATE_NAME = "default";
const NAME = /^[A-Za-z0-9_-]{1,64}$/;

const toJson = (cfg: BuildingConfig) => JSON.stringify(cfg, null, 2);

/** Writes are signed (configClient): the change they make is known as this page's. */
const api = <T>(path: string, init?: RequestInit): Promise<T> =>
  fetchJson<T>(
    `${API}${path}`,
    init?.method && init.method !== "GET" ? configClient.sign(init) : init,
  );

export class FilesPanel {
  private files: string[] = [];
  /** The other looks with the same graph as the open file, when it was read. */
  private twins: string[] = [];
  /** Save writes the graph in the twins too. */
  private together = true;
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
    configClient.onSettled({ domain: "generator-building" }, (changes) => {
      const open = this.current;
      const touched = !!open &&
        changes.some((c) => c.kind === "resync" || c.name === open);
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
      // #<name> (a link from the Building Asset Editor) opens that file, else default.json.
      const wanted = decodeURIComponent(location.hash.slice(1)).split("/")[0];
      const first = this.files.includes(wanted) ? wanted : TEMPLATE_NAME;
      if (this.files.includes(first)) await this.load(first);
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
    if (this.current && this.files.includes(this.current)) {
      await this.load(this.current);
    } else this.update(this.ctx.state.cfg);
  }

  /** Several looks of one layout: one line, a button per look; Delete is for the open one. */
  private looksRow(layout: string, files: string[]): string {
    const open = files.includes(this.current) ? this.current : "";
    const buttons = files.map((f) =>
      `<button data-cf-open="${esc(f)}" class="${f === open ? "primary" : ""}" title="open ${esc(f)}.json">${
        esc(f.slice(layout.length + 1))
      }</button>`
    ).join("");
    const del = !open ? "" : this.confirming === open
      ? `<li class="cur"><span class="small">Delete ${esc(open)}.json?</span><span class="cf-act"><button data-cf-yes="${
        esc(open)
      }" class="danger solid">Yes, delete</button> <button data-cf-no>No</button></span></li>`
      : `<li class="cur"><span class="small">${esc(open)}.json (open)</span><span class="cf-act"><button data-cf-del="${
        esc(open)
      }" title="delete this look">Delete</button></span></li>`;
    return `<li class="${open ? "cur" : ""}"><span class="cf-name">${esc(layout)} <span class="small">${files.length} looks</span></span><span class="cf-act">${buttons}</span></li>${del}`;
  }

  private render(): void {
    const rows = groupLooks(this.files)
      .map(({ layout, files }) => {
        if (files.length > 1) return this.looksRow(layout, files);
        const f = files[0];
        const open = f === this.current;
        const actions = this.confirming === f
          ? `<span class="small">Delete ${esc(f)}.json?</span>
             <button data-cf-yes="${
            esc(f)
          }" class="danger solid">Yes, delete</button>
             <button data-cf-no>No</button>`
          : `<button data-cf-open="${
            esc(f)
          }" title="open this file (replaces the current config)">Open</button>
             ${
            f === TEMPLATE_NAME
              ? `<button disabled title="${TEMPLATE_NAME}.json is opened at start: it cannot be deleted">Delete</button>`
              : `<button data-cf-del="${
                esc(f)
              }" title="delete this file">Delete</button>`
          }`;
        return `<li class="${open ? "cur" : ""}"><span class="cf-name">${
          esc(f)
        }.json${
          open ? ` <span class="small">(open)</span>` : ""
        }</span><span class="cf-act">${actions}</span></li>`;
      })
      .join("");
    this.root.innerHTML = `<ul class="cf-list">${
      rows || `<li class="small">No file.</li>`
    }</ul>
      ${
      this.twins.length
        ? `<label class="check" title="These looks have the same graph: phases, links, weights, tile types. Their drawings, sizes and colours are never changed."><input type="checkbox" id="cf-together" ${
          this.together ? "checked" : ""
        }> Save the graph in ${this.twins.map(esc).join(", ")} too</label>`
        : ""
    }
      <div class="btn-row">
        <button id="cf-new" title="save the current config into a new file">Save as new file…</button>
      </div>`;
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
    this.files = await api<string[]>("");
    this.render();
    this.onList(this.files);
  }

  private async load(name: string): Promise<void> {
    const { state } = this.ctx;
    const res = await fetch(`${API}/${name}`);
    if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`);
    this.rev = res.headers.get("ETag")?.replace(/^W\/|"/g, "") ?? "";
    state.cfg = normalizeConfig(await res.json() as BuildingConfig);
    state.selectedLink = null;
    state.undo = null;
    this.current = name;
    this.savedJson = toJson(state.cfg);
    this.twins = await this.findTwins(name, graphText(state.cfg));
    this.render();
    this.ctx.rerender();
  }

  /** The other looks of the layout of `name` whose graph is `graph`. */
  private async findTwins(name: string, graph: string): Promise<string[]> {
    const looks = groupLooks(this.files).find((g) => g.files.includes(name))?.files ?? [];
    const same = await Promise.all(looks.filter((f) => f !== name).map(async (f) => {
      const cfg = normalizeConfig(await api<BuildingConfig>(`/${f}`));
      return graphText(cfg) === graph ? f : "";
    }));
    return same.filter(Boolean);
  }

  /** Writes the graph just saved in one more look, if that look still has the graph we read. */
  private async saveTwin(name: string, before: string): Promise<boolean> {
    const res = await fetch(`${API}/${name}`);
    if (!res.ok) return false;
    const rev = res.headers.get("ETag")?.replace(/^W\/|"/g, "") ?? "";
    const look = normalizeConfig(await res.json() as BuildingConfig);
    if (graphText(look) !== before) return false;
    await api(`/${name}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": `"${rev}"` },
      body: toJson(withGraph(look, this.ctx.state.cfg)),
    });
    return true;
  }

  private async save(name: string): Promise<void> {
    const json = toJson(this.ctx.state.cfg);
    const before = graphText(JSON.parse(this.savedJson)), moved = graphText(this.ctx.state.cfg) !== before;
    // The drawing of the tiles (Building Asset Editor) is kept by the server: only the layout is written.
    const { rev } = await api<{ rev: string }>(`/${name}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(name === this.current && this.rev ? { "If-Match": `"${this.rev}"` } : {}),
      },
      body: json,
    });
    this.rev = rev;
    this.current = name;
    this.savedJson = json;
    const kept: string[] = [];
    if (moved && this.together) {
      for (const t of this.twins) if (!(await this.saveTwin(t, before))) kept.push(t);
    }
    if (moved) this.twins = this.together ? this.twins.filter((t) => !kept.includes(t)) : [];
    this.render();
    if (kept.length) this.status(`Saved, but ${kept.join(", ")} changed elsewhere: left as they are.`, "warn");
  }

  /** Saves the current config into a new file, which becomes the open one. */
  private async create(): Promise<void> {
    const name = prompt(
      "New config file name (letters, digits, _ -), saved from the current config:",
    )?.trim();
    if (!name) return;
    if (!NAME.test(name)) return alert("Use letters, digits, _ and - only.");
    if (this.files.includes(name)) return alert(`${name}.json already exists.`);
    const { cfg } = this.ctx.state;
    cfg.id = name;
    cfg.name = name;
    const json = toJson(cfg);
    const { rev } = await api<{ rev: string }>(`/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
    });
    this.rev = rev;
    this.current = name;
    this.savedJson = json;
    this.twins = [];
    await this.refreshList();
    this.ctx.rerender();
  }

  private async remove(name: string): Promise<void> {
    await api(`/${name}`, { method: "DELETE" });
    if (name === this.current) this.current = "", this.twins = [];
    this.twins = this.twins.filter((t) => t !== name);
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
      "#cf-together": (el) => {
        this.together = (el as HTMLInputElement).checked;
      },
    });
  }
}
