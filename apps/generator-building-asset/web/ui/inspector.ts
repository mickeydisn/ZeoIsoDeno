/// <reference lib="dom" />
/**
 * Right column, two tabs: "Tile" (the drawing of the selected tile type: Tile,
 * Variants, Stack, Colour) and "Whole building" (its look: Layers, Building
 * colours, Sizes, Check, Keys). Picking a tile shows the Tile tab.
 * - Tile: pick (cell / building), empty, ground colours rgb / rgbT; with several
 *   tiles selected, these apply to all of them.
 * - Variants: one card per variant (name, weight and share, on / off,
 *   duplicate, copy, remove, drag to reorder), "+ Variant".
 * - Stack: the assets of the selected variant, top (highest h) to bottom:
 *   picture, key (opens the picker), keyR (four buttons showing the asset
 *   turned), h, colour (opens the colour editor), offset (folded), remove,
 *   drag to reorder; "+ Asset".
 * - Colour: the colour editor of the selected asset's sufix (sliders, live
 *   preview, text, the building's colours first).
 * - Building colours: every sufix of the building, its use count, a name
 *   (view state), edit one: every asset using it changes.
 * - Sizes (config `sizes`): the grow steps the building can be grown at, shared by
 *   its grow phases in their ratio; Preview shows one in the Building tab.
 * - Layers: per layer, its colour change (config `layerTint`, over every asset of
 *   the layer's tiles, on top of their own sufix) and its storeys (− / +: every
 *   tile of the layer one floor lower / taller, roofs moved with it).
 * - Check: places the building for 20 seeds at each size and lists what goes
 *   wrong (a seed that does not place, a building with no tile of a grown layer).
 */
import { byId, h } from "../../../../libs/web/dom.ts";
import { drawStackThumb } from "../../../../libs/web/assetStack.ts";
import {
  addAsset,
  addVariant,
  buildingColours,
  layerStorey,
  layerStoreys,
  phaseGrowTotal,
  setLayerTint,
  setSizes,
  buildingSizes,
  sizeOf,
  tilesOf,
  duplicateVariant,
  moveAsset,
  moveVariant,
  removeAsset,
  removeVariant,
  replaceColour,
  setAsset,
  setVariant,
  variantShares,
} from "@iso-engine/generator/building/assets/model.ts";
import { directionOf } from "@iso-engine/generator/building/place.ts";
import { type BuildingHealth, sizeHealth } from "@iso-engine/generator/building/assets/health.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { formatSufix, parseSufix, SUFIX_NEUTRAL, SUFIX_RANGES, type SufixValues } from "@iso-engine/asset/sufix.ts";
import type { TileAsset, TileRef } from "../types.ts";
import type { AppContext } from "./context.ts";

type SectionId = "tile" | "variants" | "stack" | "colour" | "bcolours" | "sizes" | "ltint" | "check" | "keys";

/** Seeds per size of the Check section. */
const CHECK_SEEDS = 20;

const hex = (rgb?: readonly number[]) =>
  rgb ? "#" + rgb.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("") : "#000000";
const rgbOf = (hexText: string): [number, number, number] =>
  [1, 3, 5].map((i) => parseInt(hexText.slice(i, i + 2), 16)) as [number, number, number];

const SLIDERS: [keyof SufixValues, string, string][] = [
  ["hue", "H", "Hue (degrees)"],
  ["saturation", "S", "Saturation (%; empty in the text = 19, the game's default)"],
  ["contrast", "C", "C: towards white below 100 (the game's 'brightness' formula)"],
  ["brightness", "B", "B: contrast around grey (the game's 'contrast' formula)"],
];

export class InspectorView {
  private readonly root = byId("inspector");
  /** The sections folded: all of them at start, then as the user opens and closes them. */
  private readonly closed = new Set<string>(["tile", "variants", "stack", "colour", "bcolours", "sizes", "ltint", "check", "keys"]);
  /** The layer whose colour is being edited. */
  private editingLayer: string | null = null;
  /** The building colour being edited: its text now (it changes as the sliders move). */
  private editingColour: string | null = null;
  private drag: { kind: "variant" | "asset"; index: number } | null = null;
  /** The last check: of which building and config text. */
  private health: { key: string; result: BuildingHealth } | null = null;

  constructor(private readonly ctx: AppContext) {
    this.root.addEventListener("toggle", (event) => {
      const sec = event.target as HTMLDetailsElement;
      const id = sec.dataset?.sec;
      if (!id) return;
      if (sec.open) this.closed.delete(id);
      else this.closed.add(id);
    }, true);
    this.root.addEventListener("click", (e) => this.onClick(e));
    this.root.addEventListener("change", (e) => this.onChange(e.target as HTMLInputElement, false));
    this.root.addEventListener("input", (e) => {
      const t = e.target as HTMLInputElement;
      if (t.type === "range" || t.type === "color") this.onChange(t, true);
    });
    this.bindDrag();
  }

  // ---------- render ----------

  render(): void {
    const focused = this.root.contains(document.activeElement) ? document.activeElement as HTMLInputElement : null;
    const focusId = focused?.id;
    const caret = focused && "selectionStart" in focused && focused.type === "text" ? [focused.selectionStart, focused.selectionEnd] : null;
    const { ctx } = this;
    const ref = ctx.tile();
    const nodes: Node[] = [];
    if (!ctx.config) nodes.push(h("p", { class: "hint pad" }, "Pick a building on the left."));
    else {
      nodes.push(this.tabs(ref));
      if (ctx.prefs.insp === "building") {
        nodes.push(this.layerTintSec(), this.buildingColoursSec("bcolours"), this.sizesSec(), this.checkSec(), this.keysSec());
      } else if (!ref) {
        nodes.push(h("p", { class: "hint pad" }, "Pick a tile type on the left, or click a cell of the building in the middle."));
      } else {
        const d = ref.tile;
        nodes.push(this.tileSec(ref), this.variantsSec(ref));
        const v = d.variants[ctx.sel.variant];
        if (v) nodes.push(this.stackSec(ref, ctx.sel.variant));
        const a = v?.assets[ctx.sel.asset ?? -1];
        if (a) nodes.push(this.colourSec(a));
      }
    }
    // The Config section (first child, in the page) stays; only the sections after it are rebuilt.
    const config = this.root.querySelector(":scope > .config-sec");
    this.root.replaceChildren(...(config ? [config] : []), ...nodes);
    this.drawCanvases();
    if (focusId) {
      const el = document.getElementById(focusId) as HTMLInputElement | null;
      el?.focus();
      if (el && caret && el.type === "text") el.setSelectionRange(caret[0], caret[1]);
    }
  }

  /** Draws the pictures again (images arrived). */
  redraw(): void {
    this.drawCanvases();
  }

  /** The two tabs: what the fields below change. */
  private tabs(ref: TileRef | undefined): HTMLElement {
    const tab = this.ctx.prefs.insp;
    const warn = this.health?.result.warnings.length ?? 0;
    const n = this.ctx.sel.multi.length;
    return h(
      "div",
      { class: "tabs insp-tabs", attrs: { role: "tablist", "aria-label": "What to edit" } },
      h("button", {
        type: "button",
        attrs: { role: "tab", "aria-selected": String(tab === "tile") },
        dataset: { act: "insp-tab", tab: "tile" },
        title: "The drawing of the selected tile type: its variants and their assets",
      }, n > 1 ? `${n} tiles` : ref ? `Tile ${ref.name}` : "Tile"),
      h("button", {
        type: "button",
        attrs: { role: "tab", "aria-selected": String(tab === "building") },
        dataset: { act: "insp-tab", tab: "building" },
        title: "The look of the whole building: layer colours and storeys, its colours, sizes, check",
      }, "Whole building", warn ? h("span", { class: "badge warn" }, String(warn)) : null),
    );
  }

  private keysSec(): HTMLDetailsElement {
    const keys: [string, string][] = [
      ["Click", "a tile in the list or a cell of the building: edit it"],
      ["Ctrl/⌘+click", "select several tiles (Shift: a range)"],
      ["↑ ↓", "previous / next tile"],
      ["← →", "previous / next variant"],
      ["T / B", "middle view: one tile / the building"],
      ["R / V", "building: new seed / other variants"],
      ["Ctrl+C / V", "copy / paste the asset, variant or tile"],
      ["Ctrl+Z / Y", "undo / redo"],
      ["Ctrl+S", "save"],
      ["Esc", "back to one selected tile"],
    ];
    return this.section("keys", "Keys", "", [
      h("p", { class: "help" }, "Shortcuts of this editor. They do not work while you type in a field."),
      h("dl", { class: "stats" }, ...keys.flatMap(([k, what]) => [h("dt", null, k), h("dd", null, what)])),
    ]);
  }

  private section(id: SectionId | "bcolours-tile", title: string, hint: string, body: Node[], extra?: Node): HTMLDetailsElement {
    return h(
      "details",
      { class: "insp-sec disclose", open: !this.closed.has(id), dataset: { sec: id } },
      h("summary", null, h("h2", null, title), h("span", { class: "hint", title: hint }, hint)),
      ...(extra ? [extra] : []),
      h("div", { class: "inspector-body" }, ...body),
    );
  }

  private tileSec(ref: TileRef): HTMLDetailsElement {
    const t = ref.tile;
    const n = this.ctx.sel.multi.length;
    const colour = (field: "rgb" | "rgbT", label: string, title: string) =>
      h(
        "div",
        { class: "colour-field", title },
        h("label", { class: "field" }, label, h("input", { id: `f-${field}`, type: "color", value: hex(t[field]), dataset: { f: field } })),
        t[field]
          ? h("button", { type: "button", class: "ico", title: `No ${label}`, dataset: { act: `clear-${field}` } }, "✕")
          : h("span", { class: "hint" }, "none"),
      );
    return this.section("tile", "Tile", n > 1 ? `${n} tiles: the fields below apply to all` : `${ref.name} · ${ref.layer || "-"}`, [
      h(
        "p",
        { class: "hint mono faces" },
        `N ${t.face[0] ?? "∅"} · E ${t.face[1] ?? "∅"} · S ${t.face[2] ?? "∅"} · W ${t.face[3] ?? "∅"}`,
      ),
      h("p", { class: "help" }, "Variant picked: whether each cell rolls its own variant, or the whole building rolls once. Clear items draws bare ground."),
      h(
        "div",
        { class: "field-row" },
        h(
          "label",
          { class: "field", title: "cell: each cell rolls its variant; building: one roll per building for this tile type (every wall of a house alike)" },
          "Variant picked",
          h(
            "select",
            { id: "f-pick", dataset: { f: "pick" } },
            h("option", { value: "cell", selected: t.pick !== "building" }, "on each cell (mixed)"),
            h("option", { value: "building", selected: t.pick === "building" }, "once per building (all alike)"),
          ),
        ),
        h("label", { class: "check", title: "Clear the tile's items (with no variant: drawn as bare ground)" }, h("input", { id: "f-empty", type: "checkbox", checked: !!t.empty, dataset: { f: "empty" } }), " Clear items"),
      ),
      h(
        "details",
        { class: "off" },
        h("summary", { class: "hint" }, t.rgb || t.rgbT ? "Ground colours (set)" : "Ground colours"),
        h("div", { class: "field-row" }, colour("rgb", "Ground", "Ground colour of the tile (rgb)"), colour("rgbT", "Ground T", "Ground colour drawn first (rgbT)")),
      ),
      h("p", { class: "help" }, "Ground colours paint the tile under its assets. Copy tile and Paste move a whole tile's drawing to another tile type."),
      h(
        "div",
        { class: "btn-row" },
        h("button", { type: "button", dataset: { act: "copy-tile" }, title: "Copy every variant of this tile (Ctrl+C with the tile list focused)" }, "Copy tile"),
        h("button", {
          type: "button",
          dataset: { act: "paste" },
          disabled: !this.ctx.clip,
          title: this.ctx.clip ? `Paste the copied ${this.ctx.clip.kind} on the selected tile(s) (Ctrl+V)` : "Nothing copied",
        }, this.ctx.clip ? `Paste ${this.ctx.clip.kind}` : "Paste"),
      ),
    ]);
  }

  private variantsSec(ref: TileRef): HTMLDetailsElement {
    const { variants } = ref.tile;
    const shares = variantShares(variants);
    const sel = this.ctx.sel.variant;
    const cards = variants.map((v, i) =>
      h(
        "div",
        { class: `variant-card${i === sel ? " is-active" : ""}${v.weight > 0 ? "" : " is-off"}`, dataset: { variant: String(i) } },
        h("span", { class: "grip", draggable: true, title: "Drag to reorder", dataset: { drag: "variant" } }, "⠿"),
        h("canvas", { class: "thumb", width: 40, height: 46, dataset: { vthumb: String(i) } }),
        h(
          "div",
          { class: "variant-main" },
          h("input", { id: `v-name-${i}`, type: "text", class: "vname", placeholder: `variant ${i + 1}`, value: v.name ?? "", dataset: { f: "vname", i: String(i) }, spellcheck: false }),
          h(
            "div",
            { class: "variant-row" },
            h("label", { class: "check", title: "Off: kept, but the game never draws it (weight 0)" }, h("input", { type: "checkbox", checked: v.weight > 0, dataset: { f: "von", i: String(i) } }), " Used"),
            h("label", { class: "field inline", title: "Weight: the higher, the more often the game picks this variant" }, "Weight", h("input", { id: `v-w-${i}`, type: "number", min: "0", step: "1", value: String(v.weight), dataset: { f: "vweight", i: String(i) } })),
            h("span", { class: "share", title: "How often the game picks it" }, `${Math.round(shares[i] * 1000) / 10} %`),
            h("span", { class: "hint" }, `${v.assets.length} asset${v.assets.length === 1 ? "" : "s"}`),
          ),
        ),
        h(
          "div",
          { class: "variant-acts" },
          h("button", { type: "button", class: "ico", title: "Duplicate this variant here", attrs: { "aria-label": "Duplicate" }, dataset: { act: "vdup", i: String(i) } }, "⧉"),
          h("button", { type: "button", class: "ico", title: "Copy, to paste on another tile (Ctrl+V)", attrs: { "aria-label": "Copy" }, dataset: { act: "vcopy", i: String(i) } }, "⎘"),
          h("button", { type: "button", class: "ico danger", title: "Delete this variant", attrs: { "aria-label": "Delete" }, dataset: { act: "vdel", i: String(i) } }, "✕"),
        ),
      )
    );
    if (!variants.length) {
      return this.section("variants", "Variants", "none", [
        h("p", { class: "hint" }, "Nothing is drawn on this tile type yet. Pick its first asset (a wall, a roof, a fence…)."),
        h(
          "div",
          { class: "btn-row" },
          h("button", { type: "button", class: "primary", dataset: { act: "first-asset", pickerOpen: "" }, title: "Pick an asset: it makes the first variant" }, "+ Pick the first asset"),
          h("button", { type: "button", dataset: { act: "paste" }, disabled: !this.ctx.clip, title: this.ctx.clip ? `Paste the copied ${this.ctx.clip.kind} (Ctrl+V)` : "Nothing copied" }, this.ctx.clip ? `Paste ${this.ctx.clip.kind}` : "Paste"),
        ),
      ]);
    }
    return this.section("variants", "Variants", ref.tile.pick === "building" ? "one pick per building" : "one pick per cell", [
      h("p", { class: "help" }, variants.length > 1 ? "The game picks one of them at random on each cell. Click one to edit its stack below." : "Add a variant to get some variety: the game picks one at random."),
      ...cards,
      h("p", { class: "help" }, "Weight sets how often a variant is picked; Used off keeps it but never draws it. Drag the grip to reorder."),
      h(
        "div",
        { class: "btn-row" },
        h("button", { type: "button", class: "primary", dataset: { act: "vadd-copy" }, disabled: !variants[sel], title: "A new variant, copy of the selected one: then change one asset of it" }, "+ Variant"),
        h("button", { type: "button", dataset: { act: "vadd" }, title: "A new variant with nothing in it" }, "+ Empty variant"),
      ),
    ]);
  }

  private stackSec(ref: TileRef, vi: number): HTMLDetailsElement {
    const v = ref.tile.variants[vi];
    // Top (highest h) to bottom; ties: the one drawn last on top.
    const order = v.assets.map((a, i) => ({ a, i })).sort((x, y) => (y.a.h ?? 0) - (x.a.h ?? 0) || y.i - x.i);
    const known = (k: string) => this.ctx.images.has(k);
    const rows = order.map(({ a, i }) =>
      h(
        "div",
        { class: `stack-row${i === this.ctx.sel.asset ? " is-active" : ""}`, dataset: { asset: String(i) } },
        h("span", { class: "grip", draggable: true, title: "Drag to reorder (draw order, among equal heights)", dataset: { drag: "asset" } }, "⠿"),
        h("canvas", { class: "thumb", width: 40, height: 46, dataset: { athumb: String(i) } }),
        h(
          "div",
          { class: "stack-main" },
          h(
            "div",
            { class: "stack-line" },
            h("button", {
              type: "button",
              class: `keybtn mono${known(a.key) ? "" : " unknown"}`,
              title: known(a.key) ? "Pick another asset" : `Unknown asset "${a.key}": pick one`,
              dataset: { act: "akey", i: String(i), pickerOpen: "" },
            }, a.key || "pick…"),
            h("label", { class: "field inline", title: "Height, in levels: where it is drawn in the stack" }, "Height", h("input", { id: `a-h-${i}`, type: "number", step: "0.25", value: String(a.h ?? 0), dataset: { f: "ah", i: String(i) } })),
          ),
          h(
            "div",
            { class: "stack-line" },
            h("span", { class: "mini-label" }, "Facing"),
            h(
              "div",
              { class: "dirs", title: "Which way it faces: click the picture that fits (keyR). The other turns follow: check them in the middle view" },
              ...[0, 1, 2, 3].map((k) =>
                h(
                  "button",
                  { type: "button", class: `dir${(a.keyR ?? 0) === k ? " is-on" : ""}`, title: `At r0: ${directionOf(k).slice(1)} (keyR ${k})`, dataset: { act: "akeyr", i: String(i), k: String(k) } },
                  h("canvas", { width: 26, height: 30, dataset: { dthumb: `${i}:${k}` } }),
                )
              ),
            ),
            h("button", {
              type: "button",
              class: "swatch",
              title: a.sufix ? `Colour ${a.sufix}: edit` : "Original colour: click to change it",
              dataset: { act: "acolour", i: String(i) },
            }, h("canvas", { width: 26, height: 30, dataset: { sthumb: String(i) } }), h("span", null, "Colour")),
          ),
          h(
            "details",
            { class: "off", open: !!a.off },
            h("summary", { class: "hint" }, a.off ? `offset ${a.off.x}, ${a.off.y}` : "offset"),
            h(
              "div",
              { class: "field-row" },
              h("label", { class: "field inline" }, "x", h("input", { id: `a-ox-${i}`, type: "number", step: "0.05", value: String(a.off?.x ?? 0), dataset: { f: "aox", i: String(i) } })),
              h("label", { class: "field inline" }, "y", h("input", { id: `a-oy-${i}`, type: "number", step: "0.05", value: String(a.off?.y ?? 0), dataset: { f: "aoy", i: String(i) } })),
            ),
          ),
        ),
        h(
          "div",
          { class: "variant-acts" },
          h("button", { type: "button", class: "ico", title: "Copy this asset, to paste elsewhere (Ctrl+V)", attrs: { "aria-label": "Copy" }, dataset: { act: "acopy", i: String(i) } }, "⎘"),
          h("button", { type: "button", class: "ico danger", title: "Delete this asset", attrs: { "aria-label": "Delete" }, dataset: { act: "adel", i: String(i) } }, "✕"),
        ),
      )
    );
    return this.section("stack", `Assets of ${v.name || `variant ${vi + 1}`}`, `${v.assets.length} asset${v.assets.length === 1 ? "" : "s"}`, [
      h("p", { class: "help" }, "Drawn together, top to bottom. Click an asset's name to change it."),
      ...rows,
      ...(v.assets.length ? [] : [h("p", { class: "hint" }, "Empty stack.")]),
      h(
        "div",
        { class: "btn-row" },
        h("button", { type: "button", class: "primary", dataset: { act: "aadd", pickerOpen: "" }, title: "Pick an asset: it goes on top of the stack" }, "+ Asset on top"),
      ),
    ]);
  }

  private colourSec(a: TileAsset): HTMLDetailsElement {
    const values = parseSufix(a.sufix);
    const named = this.ctx.prefs.colourNames[this.ctx.current ?? ""] ?? {};
    const colours = buildingColours(this.ctx.config!).filter((c) => c.sufix);
    colours.sort((x, y) => Number(!!named[y.sufix]) - Number(!!named[x.sufix]));
    return this.section("colour", "Colour", a.sufix || "none", [
      h("p", { class: "help" }, "Changes the colour of the selected asset only. H hue, S saturation, C and B lighten or add contrast."),
      h("canvas", { class: "colour-preview checker", width: 192, height: 224, dataset: { preview: "" } }),
      ...(values
        ? this.sliders(values, "sufix")
        : [h("p", { class: "hint" }, "This text is not one the editor reads: edit it below, it is kept as it is.")]),
      h("label", { class: "field" }, "Text (sufix)", h("input", { id: "f-sufix", type: "text", class: "mono", value: a.sufix ?? "", placeholder: "#H0_S100_C100_B100", dataset: { f: "sufix" }, spellcheck: false })),
      h(
        "div",
        { class: "btn-row" },
        h("button", { type: "button", dataset: { act: "sufix-clear" }, disabled: !a.sufix }, "No colour change"),
      ),
      ...(colours.length
        ? [
          h("h3", { class: "sec" }, "Pick a colour of the building"),
          h(
            "div",
            { class: "chips" },
            ...colours.map((c) =>
              h("button", {
                type: "button",
                class: `chip${c.sufix === a.sufix ? " is-active" : ""}`,
                title: `${c.sufix} (${c.count} use${c.count === 1 ? "" : "s"})`,
                dataset: { act: "sufix-pick", sufix: c.sufix },
              }, named[c.sufix] || c.sufix)
            ),
          ),
        ]
        : []),
    ]);
  }

  private sliders(values: SufixValues, target: "sufix" | "bcolour" | "ltint"): Node[] {
    return SLIDERS.map(([k, letter, title]) => {
      const r = SUFIX_RANGES[k];
      return h(
        "div",
        { class: "slider", title },
        h("span", { class: "mono" }, letter),
        h("input", { id: `${target}-${k}-r`, type: "range", min: String(r.min), max: String(r.max), step: String(r.step), value: String(values[k]), dataset: { f: target, k } }),
        h("input", { id: `${target}-${k}-n`, type: "number", min: String(r.min), max: String(r.max), step: String(r.step), value: String(values[k]), dataset: { f: target, k } }),
      );
    });
  }

  private buildingColoursSec(id: "bcolours" | "bcolours-tile"): HTMLDetailsElement {
    const building = this.ctx.current ?? "";
    const named = this.ctx.prefs.colourNames[building] ?? {};
    const colours = buildingColours(this.ctx.config!);
    const editing = this.editingColour;
    const rows = colours.map((c) =>
      h(
        "div",
        { class: `bcolour${c.sufix === editing ? " is-active" : ""}` },
        h("canvas", { class: "thumb", width: 32, height: 37, dataset: { cthumb: c.labels[0] ?? "", csufix: c.sufix } }),
        h(
          "div",
          { class: "bcolour-main" },
          h("input", {
            id: `cname-${c.sufix || "none"}`,
            type: "text",
            placeholder: c.sufix ? "name (wall, roof…)" : "no colour change",
            value: named[c.sufix] ?? "",
            disabled: !c.sufix,
            dataset: { f: "cname", sufix: c.sufix },
            spellcheck: false,
          }),
          h("span", { class: "hint mono" }, `${c.sufix || "(none)"} · ${c.count} use${c.count === 1 ? "" : "s"}`),
        ),
        c.sufix
          ? h("button", { type: "button", dataset: { act: "bcolour-edit", sufix: c.sufix }, title: "Edit: every asset using this colour changes" }, c.sufix === editing ? "Done" : "Edit")
          : null,
      )
    );
    const values = editing ? parseSufix(editing) : null;
    return this.section(id, "Building colours", `${colours.filter((c) => c.sufix).length}`, [
      ...rows,
      ...(colours.length ? [] : [h("p", { class: "hint" }, "No asset yet.")]),
      ...(editing && values ? [h("h3", { class: "sec" }, `Editing ${named[editing] || editing}`), ...this.sliders(values, "bcolour")] : []),
      h("p", { class: "help" }, "Names are kept in this browser only. Editing a colour changes every asset that uses it."),
    ]);
  }

  private sizesSec(): HTMLDetailsElement {
    const cfg = this.ctx.config!;
    const own = cfg.sizes ?? [];
    const total = phaseGrowTotal(cfg);
    const showing = sizeOf(cfg, this.ctx.prefs.size).name;
    const phases = (cfg.phases ?? []).flatMap((p) => (p.kind === "grow" ? [`${p.target || "any"} ${p.count}`] : []));
    const rows = own.map((sz, i) =>
      h(
        "div",
        { class: `size-row${sz.name === showing ? " is-active" : ""}` },
        h("input", { id: `size-name-${i}`, type: "text", value: sz.name, placeholder: "name", dataset: { f: "size-name", i: String(i) }, spellcheck: false }),
        h("input", { id: `size-grow-${i}`, type: "number", min: "1", step: "1", value: String(sz.grow), title: "Grow steps in all", dataset: { f: "size-grow", i: String(i) } }),
        h("button", { type: "button", dataset: { act: "size-show", name: sz.name }, title: "Show this size in the Building view", disabled: sz.name === showing && this.ctx.prefs.tab === "building" }, "Preview"),
        h("button", { type: "button", class: "ico", dataset: { act: "size-del", i: String(i) }, title: "Remove this size" }, "✕"),
      )
    );
    return this.section("sizes", "Sizes", own.length ? `${own.length}` : "none", [
      h("p", { class: "help" }, `Grow phases: ${phases.join(" · ") || "none"} = ${total} steps. A size is the steps in all, shared by the phases in that ratio. The game's city picks one at random.`),
      ...rows,
      ...(own.length ? [] : [h("p", { class: "hint" }, `No sizes: the building grows at its phases' counts (${total}).`)]),
      h(
        "div",
        { class: "btn-row" },
        h("button", { type: "button", dataset: { act: "size-add" } }, "+ Size"),
        own.length ? null : h("button", { type: "button", dataset: { act: "size-preset" }, title: "Small, medium, large: 60 %, 100 %, 150 % of the phases' steps" }, "Small / medium / large"),
      ),
    ]);
  }

  /** The layers that draw something (a tile of theirs has an asset). */
  private drawnLayers(): string[] {
    const out: string[] = [];
    for (const t of tilesOf(this.ctx.config!)) {
      if (!out.includes(t.layer) && t.tile.variants.some((v) => v.assets.length)) out.push(t.layer);
    }
    return out;
  }

  private layerTintSec(): HTMLDetailsElement {
    const cfg = this.ctx.config!;
    const tint = cfg.layerTint ?? {};
    const layers = [...new Set([...this.drawnLayers(), ...Object.keys(tint)])];
    const editing = this.editingLayer && layers.includes(this.editingLayer) ? this.editingLayer : null;
    const rows = layers.map((layer) =>
      h(
        "div",
        { class: `bcolour${layer === editing ? " is-active" : ""}` },
        h("span", { class: "layer-dot", style: { background: cfg.layerColor?.[layer] ?? "#888" } }),
        h(
          "div",
          { class: "bcolour-main" },
          h("b", null, layer),
          h("input", {
            id: `ltint-text-${layer}`,
            type: "text",
            class: "mono",
            value: tint[layer] ?? "",
            placeholder: "no change",
            dataset: { f: "ltint-text", layer },
            spellcheck: false,
          }),
        ),
        h(
          "span",
          { class: "storeys", title: "Storeys: every tile of the layer one floor lower / taller (the roofs move with it)" },
          h("button", { type: "button", class: "ico", dataset: { act: "storey", layer, dir: "-1" }, disabled: layerStoreys(cfg, layer) < 2 }, "−"),
          h("span", { class: "hint" }, `${layerStoreys(cfg, layer)} fl.`),
          h("button", { type: "button", class: "ico", dataset: { act: "storey", layer, dir: "1" } }, "+"),
        ),
        h("button", { type: "button", class: layer === editing ? "primary" : "", dataset: { act: "ltint-edit", layer } }, layer === editing ? "Done" : "Colour"),
        tint[layer] ? h("button", { type: "button", class: "ico", dataset: { act: "ltint-clear", layer }, title: "No colour change" }, "✕") : null,
      )
    );
    const values = editing ? parseSufix(tint[editing]) : null;
    return this.section("ltint", "Layers", `${layers.length}`, [
      h("p", { class: "help" }, "The quickest way to make a new look. Colour: tints every tile of the layer. − / +: a floor less / more on every tile of the layer (roofs move up with it)."),
      ...rows,
      ...(editing && values ? [h("h3", { class: "sec" }, `Layer ${editing}`), ...this.sliders(values, "ltint")] : []),
      ...(editing && !values ? [h("p", { class: "hint" }, "This text is not one the editor reads: edit it above.")] : []),
    ]);
  }

  private checkSec(): HTMLDetailsElement {
    const key = `${this.ctx.current}|${JSON.stringify(this.ctx.config)}`;
    const res = this.health?.result;
    const first = (this.ctx.config?.phases ?? []).find((p) => p.kind === "grow" && p.count > 0 && p.target);
    const main = first?.kind === "grow" ? first.target : "";
    const stale = !!this.health && this.health.key !== key;
    const body: Node[] = [
      h("p", { class: "help" }, `Places the building for ${CHECK_SEEDS} seeds at each size, as the game does.`),
      h("div", { class: "btn-row" }, h("button", { type: "button", dataset: { act: "check" } }, res ? "Check again" : "Run check")),
    ];
    if (res) {
      if (stale) body.push(h("p", { class: "hint" }, "Changed since this check."));
      for (const s of res.sizes) {
        const miss = Object.entries(s.missing).filter(([, n]) => n).map(([l, n]) => `no ${l}: ${n}`).join(", ");
        body.push(h("p", { class: "check-line" }, h("b", null, `${s.name} (${s.grow})`), ` placed ${s.placed}/${s.seeds} · cells ${s.cells.min}–${s.cells.max}${miss ? ` · ${miss}` : ""}`));
      }
      body.push(
        res.warnings.length
          ? h("ul", { class: "check-warn" }, ...res.warnings.map((w) => h("li", null, w)))
          : h("p", { class: "check-ok" }, `All good: every size places${main ? ` and grows its main layer, ${main}` : ""}. Other layers missing are only counted.`),
      );
    }
    const hint = !res ? "not run" : res.warnings.length ? `${res.warnings.length} warning${res.warnings.length === 1 ? "" : "s"}` : "ok";
    return this.section("check", "Check", hint, body);
  }

  /** Checks the edited building, one size at a time (the page stays responsive between them). */
  private async runCheck(): Promise<void> {
    const { ctx } = this;
    if (!ctx.config) return;
    const key = `${ctx.current}|${JSON.stringify(ctx.config)}`;
    const cfg = normalizeConfig(structuredClone(ctx.config));
    const result: BuildingHealth = { sizes: [], warnings: [] };
    for (const size of buildingSizes(cfg)) {
      ctx.setStatus(`Checking ${size.name}…`);
      await new Promise((r) => setTimeout(r, 0));
      const part = sizeHealth(cfg, size, CHECK_SEEDS);
      result.sizes.push(part.size);
      result.warnings.push(...part.warnings);
    }
    this.health = { key, result };
    const n = result.warnings.length;
    ctx.setStatus(n ? `Check: ${n} warning${n === 1 ? "" : "s"} (see Check).` : "Check: all good.");
    this.render();
  }

  /** Every picture of the inspector. */
  private drawCanvases(): void {
    const ref = this.ctx.tile();
    const images = this.ctx.images;
    const v = ref?.tile.variants[this.ctx.sel.variant];
    for (const c of this.root.querySelectorAll<HTMLCanvasElement>("canvas")) {
      const d = c.dataset;
      if (d.vthumb !== undefined) drawStackThumb(c, images, ref?.tile.variants[+d.vthumb]?.assets ?? []);
      else if (d.athumb !== undefined) {
        const a = v?.assets[+d.athumb];
        drawStackThumb(c, images, a ? [{ ...a, h: 0, off: undefined }] : []);
      } else if (d.dthumb !== undefined) {
        const [i, k] = d.dthumb.split(":").map(Number);
        const a = v?.assets[i];
        drawStackThumb(c, images, a ? [{ key: a.key, keyR: k, sufix: a.sufix }] : []);
      } else if (d.sthumb !== undefined) {
        const a = v?.assets[+d.sthumb];
        drawStackThumb(c, images, a ? [{ key: a.key, keyR: a.keyR, sufix: a.sufix }] : []);
      } else if (d.preview !== undefined) {
        const a = v?.assets[this.ctx.sel.asset ?? -1];
        drawStackThumb(c, images, a ? [{ key: a.key, keyR: a.keyR, sufix: a.sufix }] : []);
      } else if (d.cthumb !== undefined) {
        drawStackThumb(c, images, d.cthumb ? [{ key: d.cthumb, sufix: d.csufix || undefined }] : []);
      }
    }
  }

  // ---------- events ----------

  private onClick(e: Event): void {
    const t = e.target as Element;
    const btn = t.closest<HTMLElement>("[data-act]");
    const { ctx } = this;
    if (!btn) {
      // A click on a card or a row selects it.
      if (t.closest("input, select, button, label, summary, details.off")) return;
      const card = t.closest<HTMLElement>("[data-variant]");
      const row = t.closest<HTMLElement>("[data-asset]");
      if (row) ctx.select(ctx.sel.tile, { variant: ctx.sel.variant, asset: +row.dataset.asset!, focus: "asset" });
      else if (card) ctx.select(ctx.sel.tile, { variant: +card.dataset.variant!, asset: null, focus: "variant" });
      return;
    }
    const i = Number(btn.dataset.i);
    const vi = ctx.sel.variant;
    const act = btn.dataset.act!;
    switch (act) {
      case "insp-tab":
        return ctx.setInspectorTab(btn.dataset.tab === "building" ? "building" : "tile");
      case "first-asset":
        return ctx.pickAsset(btn, undefined, (label) => {
          ctx.editTile((d) => addAsset(addVariant(d), d.variants.length, { key: label }), "first asset");
          const v = ctx.tile()!.tile.variants.length - 1;
          ctx.select(ctx.sel.tile, { variant: v, asset: 0, focus: "asset" });
        });
      case "copy-tile":
        return ctx.copy("tile");
      case "paste":
        return ctx.paste();
      case "clear-rgb":
      case "clear-rgbT": {
        const f = act === "clear-rgb" ? "rgb" : "rgbT";
        return ctx.editTiles(ctx.sel.multi, (d) => {
          const out = { ...d };
          delete out[f];
          return out;
        }, `no ${f}`);
      }
      case "vadd":
        ctx.editTile((d) => addVariant(d), "add variant");
        return ctx.select(ctx.sel.tile, { variant: ctx.tile()!.tile.variants.length - 1, asset: null, focus: "variant" });
      case "vadd-copy":
        ctx.editTile((d) => addVariant(d, vi), "copy variant");
        return ctx.select(ctx.sel.tile, { variant: ctx.tile()!.tile.variants.length - 1, asset: null, focus: "variant" });
      case "vdup":
        ctx.editTile((d) => duplicateVariant(d, i), "duplicate variant");
        return ctx.select(ctx.sel.tile, { variant: i + 1, asset: null, focus: "variant" });
      case "vcopy":
        ctx.select(ctx.sel.tile, { variant: i, asset: null, focus: "variant" });
        return ctx.copy("variant");
      case "vdel": {
        const v = ctx.tile()?.tile.variants[i];
        if (v?.assets.length && !confirm(`Remove ${v.name || `variant ${i + 1}`} (${v.assets.length} assets)?`)) return;
        ctx.editTile((d) => removeVariant(d, i), "remove variant");
        return ctx.select(ctx.sel.tile, { variant: Math.max(0, Math.min(i, ctx.tile()!.tile.variants.length - 1)), asset: null });
      }
      case "akey":
        return ctx.pickAsset(btn, ctx.tile()?.tile.variants[vi]?.assets[i]?.key, (label) => {
          ctx.editTile((d) => setAsset(d, vi, i, { key: label }), "asset");
          ctx.select(ctx.sel.tile, { variant: vi, asset: i, focus: "asset" });
        });
      case "aadd":
        return ctx.pickAsset(btn, undefined, (label) => {
          ctx.editTile((d) => addAsset(d, vi, { key: label }), "add asset");
          ctx.select(ctx.sel.tile, { variant: vi, asset: ctx.tile()!.tile.variants[vi].assets.length - 1, focus: "asset" });
        });
      case "akeyr":
        ctx.editTile((d) => setAsset(d, vi, i, { keyR: Number(btn.dataset.k) }), "direction");
        return ctx.select(ctx.sel.tile, { variant: vi, asset: i, focus: "asset" });
      case "acolour":
        this.closed.delete("colour");
        return ctx.select(ctx.sel.tile, { variant: vi, asset: i, focus: "asset" });
      case "acopy":
        ctx.select(ctx.sel.tile, { variant: vi, asset: i, focus: "asset" });
        return ctx.copy("asset");
      case "adel":
        ctx.editTile((d) => removeAsset(d, vi, i), "remove asset");
        return ctx.select(ctx.sel.tile, { variant: vi, asset: null, focus: "variant" });
      case "sufix-clear":
        return ctx.editTile((d) => setAsset(d, vi, ctx.sel.asset!, { sufix: undefined }), "colour");
      case "sufix-pick":
        return ctx.editTile((d) => setAsset(d, vi, ctx.sel.asset!, { sufix: btn.dataset.sufix }), "colour");
      case "size-show":
        ctx.setPrefs({ size: btn.dataset.name!, tab: "building" });
        return this.render();
      case "size-add": {
        const own = ctx.config!.sizes ?? [];
        const total = phaseGrowTotal(ctx.config!);
        const last = own.at(-1)?.grow ?? total;
        return ctx.editConfig((cfg) => setSizes(cfg, [...own, { name: `size ${own.length + 1}`, grow: Math.max(1, Math.round(last * 1.5)) }]), "add size");
      }
      case "size-preset": {
        const total = Math.max(1, phaseGrowTotal(ctx.config!));
        return ctx.editConfig((cfg) =>
          setSizes(cfg, [
            { name: "small", grow: Math.round(total * 0.6) },
            { name: "medium", grow: total },
            { name: "large", grow: Math.round(total * 1.5) },
          ]), "sizes");
      }
      case "size-del":
        return ctx.editConfig((cfg) => setSizes(cfg, (cfg.sizes ?? []).filter((_, k) => k !== i)), "remove size");
      case "ltint-edit":
        this.editingLayer = this.editingLayer === btn.dataset.layer ? null : btn.dataset.layer!;
        ctx.sealHistory();
        return this.render();
      case "storey": {
        const dir = Number(btn.dataset.dir) < 0 ? -1 : 1;
        return ctx.editConfig((cfg) => layerStorey(cfg, btn.dataset.layer!, dir), dir > 0 ? "storey +" : "storey −");
      }
      case "check":
        return void this.runCheck();
      case "ltint-clear":
        return ctx.editConfig((cfg) => setLayerTint(cfg, btn.dataset.layer!, ""), "layer colour");
      case "bcolour-edit":
        this.editingColour = this.editingColour === btn.dataset.sufix ? null : btn.dataset.sufix!;
        ctx.sealHistory();
        return this.render();
    }
  }

  private onChange(input: HTMLInputElement, live: boolean): void {
    const { ctx } = this;
    const f = input.dataset.f;
    if (!f) return;
    const i = Number(input.dataset.i);
    const vi = ctx.sel.variant;
    const num = Number(input.value);
    switch (f) {
      case "pick":
        return ctx.editTiles(ctx.sel.multi, (d) => {
          const out = { ...d };
          if (input.value === "building") out.pick = "building";
          else delete out.pick;
          return out;
        }, "pick");
      case "empty":
        return ctx.editTiles(ctx.sel.multi, (d) => ({ ...d, empty: input.checked }), "empty");
      case "rgb":
      case "rgbT":
        return ctx.editTiles(ctx.sel.multi, (d) => ({ ...d, [f]: rgbOf(input.value) }), f, live ? `${f}:${ctx.sel.tile}` : undefined);
      case "vname":
        return ctx.editTile((d) => setVariant(d, i, { name: input.value.trim() }), "variant name");
      case "vweight":
        if (!Number.isFinite(num) || num < 0) return void (input.value = String(ctx.tile()?.tile.variants[i]?.weight ?? 1));
        return ctx.editTile((d) => setVariant(d, i, { weight: num }), "weight");
      case "von": {
        const w = ctx.tile()?.tile.variants[i]?.weight ?? 0;
        if (!input.checked && w > 0) this.offWeights.set(`${ctx.sel.tile}:${i}`, w);
        return ctx.editTile((d) => setVariant(d, i, { weight: input.checked ? Math.max(1, this.lastWeight(i)) : 0 }), input.checked ? "variant on" : "variant off");
      }
      case "ah":
        if (!Number.isFinite(num)) return;
        return ctx.editTile((d) => setAsset(d, vi, i, { h: num }), "height");
      case "aox":
      case "aoy": {
        if (!Number.isFinite(num)) return;
        const a = ctx.tile()?.tile.variants[vi]?.assets[i];
        const off = { x: a?.off?.x ?? 0, y: a?.off?.y ?? 0, [f === "aox" ? "x" : "y"]: num };
        return ctx.editTile((d) => setAsset(d, vi, i, { off }), "offset");
      }
      case "sufix": {
        const a = ctx.tile()?.tile.variants[vi]?.assets[ctx.sel.asset ?? -1];
        if (!a) return;
        let text: string;
        if (input.dataset.k) {
          const values = parseSufix(a.sufix) ?? { ...SUFIX_NEUTRAL };
          values[input.dataset.k as keyof SufixValues] = num;
          text = formatSufix(values);
        } else text = input.value.trim();
        ctx.editTile((d) => setAsset(d, vi, ctx.sel.asset!, { sufix: text || undefined }), "colour", live ? `sufix:${ctx.sel.tile}:${vi}:${ctx.sel.asset}` : undefined);
        if (!live) ctx.sealHistory();
        return;
      }
      case "size-name":
      case "size-grow": {
        const own = [...(ctx.config!.sizes ?? [])];
        if (!own[i]) return;
        if (f === "size-grow") {
          if (!Number.isFinite(num) || num < 1) return void (input.value = String(own[i].grow));
          own[i] = { ...own[i], grow: Math.round(num) };
        } else {
          const name = input.value.trim();
          if (!name || own.some((x, k) => k !== i && x.name === name)) return void (input.value = own[i].name);
          if (ctx.prefs.size === own[i].name) ctx.setPrefs({ size: name });
          own[i] = { ...own[i], name };
        }
        return ctx.editConfig((cfg) => setSizes(cfg, own), "size");
      }
      case "ltint-text":
        return ctx.editConfig((cfg) => setLayerTint(cfg, input.dataset.layer!, input.value.trim()), "layer colour");
      case "ltint": {
        const layer = this.editingLayer;
        if (!layer || !input.dataset.k) return;
        const values = parseSufix(ctx.config!.layerTint?.[layer]) ?? { ...SUFIX_NEUTRAL };
        values[input.dataset.k as keyof SufixValues] = num;
        ctx.editConfig((cfg) => setLayerTint(cfg, layer, formatSufix(values)), "layer colour", live ? `ltint:${layer}` : undefined);
        if (!live) ctx.sealHistory();
        return;
      }
      case "cname": {
        const building = ctx.current ?? "";
        const names = { ...(ctx.prefs.colourNames[building] ?? {}) };
        if (input.value.trim()) names[input.dataset.sufix!] = input.value.trim();
        else delete names[input.dataset.sufix!];
        return ctx.setPrefs({ colourNames: { ...ctx.prefs.colourNames, [building]: names } });
      }
      case "bcolour": {
        const from = this.editingColour;
        if (!from || !input.dataset.k) return;
        const values = parseSufix(from) ?? { ...SUFIX_NEUTRAL };
        values[input.dataset.k as keyof SufixValues] = num;
        const to = formatSufix(values);
        if (!to || to === from) return;
        // The name follows the colour.
        const building = ctx.current ?? "";
        const names = { ...(ctx.prefs.colourNames[building] ?? {}) };
        if (names[from]) {
          names[to] = names[from];
          delete names[from];
          ctx.setPrefs({ colourNames: { ...ctx.prefs.colourNames, [building]: names } });
        }
        this.editingColour = to;
        ctx.editConfig((cfg) => replaceColour(cfg, from, to).config, "building colour", live ? "bcolour" : undefined);
        if (!live) ctx.sealHistory();
        return;
      }
    }
  }

  /** The weight a variant had before it was switched off (this session), else 1. */
  private readonly offWeights = new Map<string, number>();
  private lastWeight(i: number): number {
    return this.offWeights.get(`${this.ctx.sel.tile}:${i}`) ?? 1;
  }

  // ---------- drag to reorder ----------

  private bindDrag(): void {
    this.root.addEventListener("dragstart", (e) => {
      const grip = (e.target as Element).closest<HTMLElement>("[data-drag]");
      if (!grip) return;
      const kind = grip.dataset.drag as "variant" | "asset";
      const host = grip.closest<HTMLElement>(kind === "variant" ? "[data-variant]" : "[data-asset]")!;
      this.drag = { kind, index: Number(kind === "variant" ? host.dataset.variant : host.dataset.asset) };
      e.dataTransfer?.setData("text/plain", String(this.drag.index));
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
      host.classList.add("is-dragging");
    });
    this.root.addEventListener("dragover", (e) => {
      if (!this.drag) return;
      const over = (e.target as Element).closest(this.drag.kind === "variant" ? "[data-variant]" : "[data-asset]");
      if (over) e.preventDefault();
    });
    this.root.addEventListener("drop", (e) => {
      const drag = this.drag;
      this.drag = null;
      if (!drag) return;
      const over = (e.target as Element).closest<HTMLElement>(drag.kind === "variant" ? "[data-variant]" : "[data-asset]");
      if (!over) return;
      e.preventDefault();
      const to = Number(drag.kind === "variant" ? over.dataset.variant : over.dataset.asset);
      if (to === drag.index) return this.render();
      const { ctx } = this;
      if (drag.kind === "variant") {
        ctx.editTile((d) => moveVariant(d, drag.index, to), "reorder variants");
        ctx.select(ctx.sel.tile, { variant: to, asset: null, focus: "variant" });
      } else {
        const vi = ctx.sel.variant;
        ctx.editTile((d) => moveAsset(d, vi, drag.index, to), "reorder stack");
        ctx.select(ctx.sel.tile, { variant: vi, asset: to, focus: "asset" });
      }
    });
    this.root.addEventListener("dragend", () => {
      this.drag = null;
      this.root.querySelectorAll(".is-dragging").forEach((n) => n.classList.remove("is-dragging"));
    });
  }
}
