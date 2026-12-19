/**
 * "Add from preset" card: import layers of any file of iso-config/generator-building/ into
 * the current config (see config/compose.ts). Pick the file, tick its layers,
 * give a prefix (needed only when a name is taken), choose where its X links
 * attach, then Import. Undo restores the config as it was before the import.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { EditorContext } from "../../state.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import {
  applyImport,
  FIXED_LAYER,
  importableLayers,
  type ImportOptions,
  planImport,
  suggestPrefix,
} from "@iso-engine/generator/building/config/compose.ts";
import {
  labelsOfLayer,
  layerOf,
  tileLayer,
} from "@iso-engine/generator/building/config/model.ts";
import { layerColor } from "@iso-engine/generator/building/config/colors.ts";
import { data, delegate, esc } from "../../../../../libs/web/dom.ts";
import { fetchJson } from "../../../../../libs/web/http.ts";
import { labelOptions } from "../options.ts";

const API = "./api/configs";
const toJson = (cfg: BuildingConfig) => JSON.stringify(cfg, null, 2);
const linkText = ([a, b]: [string, string]) => `${esc(a)} ↔ ${esc(b)}`;

export class ImportPanel {
  private files: string[] = [];
  private source = "";
  private sourceCfg: BuildingConfig | null = null;
  private opts: ImportOptions = {
    layers: [],
    prefix: "",
    attach: {},
    phases: false,
  };
  /** The prefix was typed: stop suggesting one. */
  private prefixTyped = false;
  private message = "";
  private ctx!: EditorContext;

  constructor(private readonly root: HTMLElement) {}

  bind(ctx: EditorContext): void {
    this.ctx = ctx;
    const run = (job: () => Promise<void>) =>
      job().catch((e) => alert((e as Error).message));
    delegate(this.root, "change", {
      "#im-src": (el) => run(() => this.open(el.value)),
      "[data-im-layer]": (el) => {
        const layer = data(el, "im-layer");
        const set = new Set(this.opts.layers);
        if (el.checked) set.add(layer);
        else set.delete(layer);
        this.opts.layers = importableLayers(this.sourceCfg!).filter((l) =>
          set.has(l)
        );
        this.suggest();
        this.render();
      },
      "#im-phases": (el) => {
        this.opts.phases = el.checked;
        this.renderPreview();
      },
      "[data-im-at]": (el) => {
        this.opts.attach[data(el, "im-at")] = el.value;
        this.renderPreview();
      },
    });
    delegate(this.root, "input", {
      "#im-prefix": (el) => {
        this.opts.prefix = el.value.trim();
        this.prefixTyped = true;
        this.renderPreview();
      },
    });
    delegate(this.root, "click", {
      "#im-go": () => this.import(),
      "#im-undo": () => this.undo(),
    });
    this.render();
  }

  /** File list from the Config files card. */
  setFiles(files: string[]): void {
    this.files = files;
    if (this.source && !files.includes(this.source)) {
      this.source = "";
      this.sourceCfg = null;
    }
    this.render();
  }

  /** The current config changed: names taken and attach targets may differ. */
  update(): void {
    this.renderPreview();
    this.renderUndo();
  }

  private async open(name: string): Promise<void> {
    this.source = name;
    this.sourceCfg = null;
    this.message = "";
    if (name) {
      this.sourceCfg = normalizeConfig(await fetchJson(`${API}/${name}`));
      this.opts = {
        layers: importableLayers(this.sourceCfg),
        prefix: "",
        attach: {},
        phases: false,
      };
      this.prefixTyped = false;
      this.suggest();
    }
    this.render();
  }

  private suggest(): void {
    if (this.prefixTyped) return;
    this.opts.prefix = suggestPrefix(
      this.ctx.state.cfg,
      this.opts.layers,
      this.source.replace(/^preset-/, ""),
    );
  }

  private render(): void {
    const files = this.files
      .map((f) =>
        `<option value="${esc(f)}"${f === this.source ? " selected" : ""}>${
          esc(f)
        }.json</option>`
      )
      .join("");
    const src = this.sourceCfg;
    let body = "";
    if (src) {
      const chosen = new Set(this.opts.layers);
      const layers = importableLayers(src)
        .map((l) => {
          const tiles = src.listFaceKey.filter((t) =>
            tileLayer(t) === l
          ).length;
          return `<label class="im-layer"><input type="checkbox" data-im-layer="${
            esc(l)
          }"${
            chosen.has(l) ? " checked" : ""
          }><span class="dot" style="border-color:${
            layerColor(src, l)
          }"></span><b>${esc(l)}</b>
            <span class="hint">${
            labelsOfLayer(src, l).length
          } edges · ${tiles} tiles</span></label>`;
        })
        .join("");
      body = `${
        src.description ? `<p class="hint">${esc(src.description)}</p>` : ""
      }
        <h4>Layers <span class="hint">${FIXED_LAYER} is shared: never renamed, merged</span></h4>
        <div class="im-layers">${
        layers || `<span class="hint">No layer besides ${FIXED_LAYER}.</span>`
      }</div>
        <div class="row">
          <label title="put in front of each imported layer name: F becomes SF (F_out becomes SF_out)">prefix
            <input id="im-prefix" class="layer-name" value="${
        esc(this.opts.prefix)
      }" placeholder="none"></label>
          <label title="add the preset's grow phases that target an imported layer, before the first close phase">
            <input type="checkbox" id="im-phases"${
        this.opts.phases ? " checked" : ""
      }> add its grow phases</label>
        </div>
        <div id="im-preview"></div>`;
    }
    this.root.innerHTML = `<div class="row">
        <label>preset <select id="im-src" class="grow"><option value="">choose a file…</option>${files}</select></label>
      </div>
      <p class="help">Copies the layers of another config file into this one, renamed by the prefix; the shared layer is never merged twice.</p>
      ${body}
      <div id="im-undo-row"></div>`;
    this.renderPreview();
    this.renderUndo();
  }

  /** Renames, clashes, attach points, dropped links, totals, and the Import button. */
  private renderPreview(): void {
    const el = this.root.querySelector<HTMLElement>("#im-preview");
    if (!el || !this.sourceCfg) return;
    const target = this.ctx.state.cfg;
    const plan = planImport(target, this.sourceCfg, this.opts);
    const clash = new Set(plan.clashes);

    const names = plan.names
      .map(([from, to]) =>
        `<span class="${clash.has(to) ? "im-clash" : ""}">${esc(from)} → <b>${
          esc(to)
        }</b>${clash.has(to) ? " (taken)" : ""}</span>`
      )
      .join("");

    const rl = new Map(plan.names);
    const attach = plan.attachPoints
      .map((own) => {
        const layer = layerOf(own);
        const label = (rl.get(layer) ?? layer) + own.slice(layer.length);
        const cur = this.opts.attach[own] ?? FIXED_LAYER;
        return `<div class="row im-attach"><b>${esc(label)}</b> ↔
          <select data-im-at="${esc(own)}"><option value="${FIXED_LAYER}"${
          cur === FIXED_LAYER ? " selected" : ""
        }>${FIXED_LAYER} (keep)</option>${
          labelOptions(target, cur)
        }</select></div>`;
      })
      .join("");

    const lists = [
      plan.dropped.length &&
      `<p class="hint">Left out, they use a layer you did not tick: ${
        plan.dropped.map(linkText).join(", ")
      }</p>`,
      plan.skippedTiles.length &&
      `<p class="hint">Tiles left out (edge of a layer you did not tick): ${
        esc(plan.skippedTiles.join(", "))
      }</p>`,
    ].filter(Boolean).join("");

    const adds = [
      `${plan.tiles.length} tiles`,
      `${plan.links.length} links`,
      plan.xTiles.length && `${plan.xTiles.length} ${FIXED_LAYER} tiles`,
      plan.phases.length && `${plan.phases.length} grow phases`,
    ].filter(Boolean).join(" · ");

    el.innerHTML = `${names ? `<div class="pairs">${names}</div>` : ""}
      ${
      attach
        ? `<h4>Attach <span class="hint">links to ${FIXED_LAYER} in the preset: keep, or link to an edge of the current config</span></h4>${attach}`
        : ""
    }
      ${lists}
      <div class="row">
        <button id="im-go" class="primary"${
      plan.error ? " disabled" : ""
    }>Import</button>
        <span class="${plan.error ? "warn" : "hint"}">${
      esc(plan.error ?? `adds ${adds}`)
    }</span>
      </div>`;
  }

  private renderUndo(): void {
    const el = this.root.querySelector<HTMLElement>("#im-undo-row");
    if (!el) return;
    const undo = this.ctx.state.undo;
    el.innerHTML = `${
      this.message ? `<div class="msg-box">${esc(this.message)}</div>` : ""
    }${
      undo
        ? `<div class="row"><button id="im-undo" title="back to the config before this import (edits made since are lost)">Undo ${
          esc(undo.label)
        }</button></div>`
        : ""
    }`;
  }

  private import(): void {
    const { state } = this.ctx;
    if (!this.sourceCfg) return;
    const before = toJson(state.cfg);
    const r = applyImport(state.cfg, this.sourceCfg, this.opts);
    if ("error" in r) return alert(r.error);
    state.undo = { json: before, label: `import of ${this.source}` };
    this.message = `Imported ${
      r.layers.join(", ")
    } from ${this.source}.json: ${r.tiles} tiles, ${r.links} links${
      r.xTiles ? `, ${r.xTiles} ${FIXED_LAYER} tiles` : ""
    }${r.phases ? `, ${r.phases} grow phases` : ""}. See the Graph check.`;
    // The names are now taken: suggest the next prefix for another import.
    this.prefixTyped = false;
    this.suggest();
    this.opts.attach = {};
    this.render();
    this.ctx.rerender();
  }

  private undo(): void {
    const { state } = this.ctx;
    if (!state.undo) return;
    state.cfg = normalizeConfig(JSON.parse(state.undo.json));
    state.undo = null;
    state.selectedLink = null;
    this.message = "Import undone.";
    this.suggest();
    this.render();
    this.ctx.rerender();
  }
}
