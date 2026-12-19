/// <reference lib="dom" />
/**
 * Right column, three modes by the selection:
 *  - a look: its building (read only), description, seed, and one row per
 *    layer of the building: kit, storeys, variants;
 *  - a tile type: its own kit, storeys, variants and skip over its layer's,
 *    and the parameters it changes (JSON);
 *  - a kit: archetype (read only), description, palette, then one section per
 *    group of parameters, made from the archetype's field spec (fields.ts).
 *
 * A number field has two boxes: a value, or a range [min, max] drawn by the
 * seed. Empty boxes: the archetype's default (shown greyed). A changed field
 * is marked and has a x to go back to the default. The DOM is built when the
 * selection changes; edits update the state in place, so the focus and the
 * cursor stay.
 */
import { h } from "../../../../libs/web/dom.ts";
import { BUILDING_ARCHETYPES } from "@iso-engine/asset/voxelBuilding/archetypes.ts";
import { MAX_STOREYS, MAX_VARIANTS } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { type EnvField, getParam, kitFields, setParam } from "@iso-engine/asset/voxelBuilding/fields.ts";
import { isRange } from "@iso-engine/asset/voxelEnv/params.ts";
import type { LayerLook, ParamTree, ParamValue, Storeys, TileLook } from "../types.ts";
import type { VoxelBuildingApp } from "../app.ts";

/** Choices of the text fields that have a fixed list (by path; `role` fields list the palette). */
const CHOICES: Record<string, string[]> = {
  "roof.kind": ["hip", "dome", "flat", "none"],
  "roof.panels": ["plain", "solar"],
  "kind": ["rails", "panel", "mesh", "bars"],
};

const sec = (title: string, hint: string, open: boolean, ...body: (HTMLElement | null)[]) =>
  h("details", { class: "insp-sec disclose", open }, h("summary", null, h("h2", null, title), h("span", { class: "hint" }, hint)), h("div", { class: "inspector-body" }, ...body));

const fmt = (v: ParamValue | undefined): string => (v === undefined ? "" : Array.isArray(v) ? `${v[0]} – ${v[1]}` : String(v));

/** "auto", a number of levels, or undefined (empty) from a text box; null when it is none of them. */
function readStoreys(text: string): Storeys | undefined | null {
  const t = text.trim().toLowerCase();
  if (!t) return undefined;
  if (t === "auto") return "auto";
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= MAX_STOREYS ? n : null;
}

export class Inspector {
  /** Field rows by path, to update their marks in place. */
  private rows = new Map<string, { el: HTMLElement; reset: HTMLButtonElement; path: string[] }>();
  private pal = new Map<string, { el: HTMLElement; reset: HTMLButtonElement }>();
  /** The kit whose fields are shown. */
  private kit: string | null = null;

  constructor(private root: HTMLElement, private app: VoxelBuildingApp) {}

  render(): void {
    this.rows.clear(), this.pal.clear(), this.kit = null;
    const app = this.app, sel = app.sel;
    if (!sel) return this.root.replaceChildren(h("p", { class: "empty" }, "Select a look or a kit."));
    if (sel.kind === "kit") {
      const e = app.kits.get(sel.kit);
      if (!e) return this.root.replaceChildren(h("p", { class: "empty" }, "No such kit."));
      this.kit = sel.kit;
      return this.root.replaceChildren(...this.kitSections(sel.kit));
    }
    const look = app.look();
    if (!look) return this.root.replaceChildren(h("p", { class: "empty" }, "No such look."));
    const parts = sel.kind === "tile" ? [this.tileSection(sel.tile), this.lookSection(false), this.layersSection()] : [this.lookSection(true), this.layersSection()];
    this.root.replaceChildren(...parts);
    this.refreshMarks();
  }

  /** Changed marks and reset buttons, after an edit. */
  refreshMarks(): void {
    const kit = this.kit ? this.app.kits.get(this.kit)?.conf : null;
    if (!kit) return;
    for (const r of this.rows.values()) {
      const on = getParam(kit.params, r.path) !== undefined;
      r.el.classList.toggle("changed", on);
      r.reset.hidden = !on;
    }
    for (const [role, p] of this.pal) {
      const on = role in kit.palette;
      p.el.classList.toggle("changed", on);
      p.reset.hidden = !on;
    }
  }

  // ---------- the look ----------

  private lookSection(open: boolean): HTMLElement {
    const app = this.app, look = app.look()!, name = app.lookName()!;
    const building = h("input", { type: "text", value: look.building, disabled: true, title: "iso-config/generator-building is read only here" });
    const desc = h("input", { type: "text", value: look.description });
    desc.addEventListener("input", () => app.editLook((c) => ({ ...c, description: desc.value })));
    const seed = h("input", { type: "number", step: "1", value: String(look.seed), title: "base seed of every tile: another seed, other windows and yard objects" });
    seed.addEventListener("change", () => app.editLook((c) => ({ ...c, seed: Math.round(+seed.value) || 0 })));
    const missing = app.building() ? null : h("p", { class: "hint error" }, `Building "${look.building}" not found in iso-config/generator-building.`);
    return sec(
      "Look",
      `looks/${name}`,
      open,
      h("label", { class: "field" }, "Building (read only)", building),
      missing,
      h("label", { class: "field" }, "Description", desc),
      h("label", { class: "field" }, "Seed", seed),
    );
  }

  private layersSection(): HTMLElement {
    const app = this.app, look = app.look()!, b = app.building();
    const layers = b ? app.layersOf(b) : [];
    // A layer of the look the building has not: kept visible, so it can be changed.
    for (const l of Object.keys(look.layers)) if (!layers.includes(l)) layers.push(l);
    const kitNames = [...app.kits.keys()];
    const items = layers.map((layer) => {
      const cur = look.layers[layer];
      const kit = h("select", null, h("option", { value: "" }, "— none —"), ...kitNames.map((n) => h("option", { value: n, selected: n === cur?.kit }, n)));
      if (cur && !kitNames.includes(cur.kit)) kit.append(h("option", { value: cur.kit, selected: true }, `${cur.kit} (missing)`));
      const house = cur ? app.kits.get(cur.kit)?.conf.archetype === "house" : false;
      const storeys = h("input", {
        type: "text",
        value: cur?.storeys === undefined ? "" : String(cur.storeys),
        placeholder: "kit's own",
        disabled: !house,
        title: house ? `"auto" (from the 2D drawing), or 0 to ${MAX_STOREYS} levels` : "only house kits have storeys",
      });
      const variants = h("input", { type: "number", min: "1", max: String(MAX_VARIANTS), step: "1", value: String(cur?.variants ?? 1), disabled: !cur, title: `looks of each tile type, 1 to ${MAX_VARIANTS}` });
      const edit = (fn: (l: LayerLook) => LayerLook) => app.editLook((c) => {
        c.layers[layer] = fn({ ...(c.layers[layer] ?? { kit: "" }) });
        return c;
      });
      kit.addEventListener("change", () => {
        if (!kit.value) app.editLook((c) => (delete c.layers[layer], c));
        else edit((l) => ({ ...l, kit: kit.value }));
        this.render();
      });
      storeys.addEventListener("change", () => {
        const v = readStoreys(storeys.value);
        storeys.classList.toggle("error", v === null);
        if (v === null) return;
        edit((l) => {
          const out = { ...l };
          if (v === undefined) delete out.storeys;
          else out.storeys = v;
          return out;
        });
      });
      variants.addEventListener("change", () => {
        const n = Math.max(1, Math.min(MAX_VARIANTS, Math.round(+variants.value) || 1));
        variants.value = String(n);
        edit((l) => {
          const out = { ...l };
          if (n === 1) delete out.variants;
          else out.variants = n;
          return out;
        });
      });
      const editKit = h("button", { type: "button", title: "Edit this kit", disabled: !cur || !kitNames.includes(cur.kit) }, "Edit kit");
      editKit.addEventListener("click", () => cur && app.select({ kind: "kit", kit: cur.kit }));
      return h(
        "div",
        { class: "vb-layer" },
        h("div", { class: "vb-layer-h" }, h("span", { class: "badge" }, layer), editKit),
        h("div", { class: "vb-layer-f" }, kit, h("label", { class: "field" }, "storeys", storeys), h("label", { class: "field" }, "variants", variants)),
      );
    });
    return sec("Layers", "a kit per layer of the building", true, ...(items.length ? items : [h("p", { class: "empty" }, "No layer.")]));
  }

  // ---------- a tile type ----------

  private tileSection(tile: string): HTMLElement {
    const app = this.app, look = app.look()!;
    const cur = look.tiles[tile] ?? {};
    const def = app.building() && [...(app.building()!.startTileOptions ?? []), ...(app.building()!.listFaceKey ?? [])].find((t) => t.name === tile);
    const layer = def?.layer ?? "start", layerLook = look.layers[layer];
    const edit = (fn: (t: TileLook) => TileLook) => app.editTile(tile, fn);

    const kitNames = [...app.kits.keys()];
    const kit = h("select", null, h("option", { value: "" }, `layer's (${layerLook?.kit ?? "none"})`), ...kitNames.map((n) => h("option", { value: n, selected: n === cur.kit }, n)));
    kit.addEventListener("change", () => {
      edit((t) => {
        const out = { ...t };
        if (kit.value) out.kit = kit.value;
        else delete out.kit;
        return out;
      });
      this.render();
    });
    const storeys = h("input", { type: "text", value: cur.storeys === undefined ? "" : String(cur.storeys), placeholder: `layer's (${layerLook?.storeys ?? "kit's own"})`, title: `"auto", or 0 to ${MAX_STOREYS} levels` });
    storeys.addEventListener("change", () => {
      const v = readStoreys(storeys.value);
      storeys.classList.toggle("error", v === null);
      if (v === null) return;
      edit((t) => {
        const out = { ...t };
        if (v === undefined) delete out.storeys;
        else out.storeys = v;
        return out;
      });
    });
    const variants = h("input", { type: "number", min: "1", max: String(MAX_VARIANTS), step: "1", value: cur.variants === undefined ? "" : String(cur.variants), placeholder: `layer's (${layerLook?.variants ?? 1})` });
    variants.addEventListener("change", () => {
      const n = variants.value === "" ? undefined : Math.max(1, Math.min(MAX_VARIANTS, Math.round(+variants.value) || 1));
      if (n !== undefined) variants.value = String(n);
      edit((t) => {
        const out = { ...t };
        if (n === undefined) delete out.variants;
        else out.variants = n;
        return out;
      });
    });
    const skip = h("input", { type: "checkbox", checked: cur.skip === true });
    skip.addEventListener("change", () => edit((t) => {
      const out = { ...t };
      if (skip.checked) out.skip = true;
      else delete out.skip;
      return out;
    }));
    const over = h("textarea", { class: "vb-json", value: cur.overrides ? JSON.stringify(cur.overrides) : "", attrs: { placeholder: '{ "wall": { "windows": 0 } }' } });
    over.addEventListener("change", () => {
      const t = over.value.trim();
      try {
        const v = t ? JSON.parse(t) : undefined;
        if (v !== undefined && (typeof v !== "object" || Array.isArray(v))) throw new Error("an object");
        over.classList.remove("error");
        edit((x) => {
          const out = { ...x };
          if (v && Object.keys(v).length) out.overrides = v as ParamTree;
          else delete out.overrides;
          return out;
        });
      } catch {
        over.classList.add("error");
      }
    });
    const effective = cur.kit ?? layerLook?.kit;
    const editKit = h("button", { type: "button", disabled: !effective || !app.kits.has(effective) }, "Edit kit");
    editKit.addEventListener("click", () => effective && app.select({ kind: "kit", kit: effective }));
    const back = h("button", { type: "button" }, "Back to the look");
    back.addEventListener("click", () => app.select({ kind: "look", look: app.lookName()! }));
    return sec(
      "Tile",
      `${tile}, layer ${layer}`,
      true,
      h("label", { class: "field" }, "Kit", kit),
      h("div", { class: "field-row" }, h("label", { class: "field" }, "Storeys", storeys), h("label", { class: "field" }, "Variants", variants)),
      h("label", { class: "check" }, skip, " Skip (draw nothing for this tile type)"),
      h("label", { class: "field", attrs: { title: "Kit parameters changed for this tile only (JSON). Applied when the box loses focus." } }, "Overrides", over),
      h("div", { class: "btn-row" }, editKit, back),
    );
  }

  // ---------- a kit ----------

  private kitSections(name: string): HTMLElement[] {
    const kit = this.app.kits.get(name)!.conf;
    const parts = [this.kitSection(name), this.paletteSection(name)];
    for (const g of kitFields(kit.archetype)) {
      const title = g.key || "general";
      parts.push(sec(title, g.key ? "" : "loose values", g.key !== "shade", ...g.fields.map((f) => this.field(name, f))));
    }
    queueMicrotask(() => this.refreshMarks());
    return parts;
  }

  private kitSection(name: string): HTMLElement {
    const app = this.app, m = app.kits.get(name)!.conf, arch = BUILDING_ARCHETYPES.get(m.archetype);
    const archBox = h("input", { type: "text", value: m.archetype, disabled: true, title: "The archetype is fixed: duplicate the kit to start another one" });
    const desc = h("input", { type: "text", value: m.description });
    desc.addEventListener("input", () => app.editKit(name, (c) => ({ ...c, description: desc.value })));
    const users = app.kitUsers(name);
    return sec(
      "Kit",
      `kits/${name}`,
      true,
      h("label", { class: "field" }, "Archetype (read only)", archBox),
      h("p", { class: "hint" }, arch?.label ?? ""),
      h("label", { class: "field" }, "Description", desc),
      h("p", { class: "hint" }, users.length ? `Used by ${users.join(", ")}.` : "Used by no look."),
    );
  }

  private paletteSection(name: string): HTMLElement {
    const app = this.app, m = app.kits.get(name)!.conf, arch = BUILDING_ARCHETYPES.get(m.archetype);
    const roles = [...new Set([...Object.keys(arch?.palette ?? {}), ...Object.keys(m.palette)])];
    const items = roles.map((role) => {
      const input = h("input", { type: "color", value: m.palette[role] ?? arch?.palette[role] ?? "#9a9a9a" });
      input.addEventListener("input", () => app.editKit(name, (c) => ({ ...c, palette: { ...c.palette, [role]: input.value } })));
      const reset = h("button", { type: "button", class: "reset ico", title: "Back to the archetype's colour" }, "×");
      reset.addEventListener("click", () => {
        input.value = arch?.palette[role] ?? "#9a9a9a";
        app.editKit(name, (c) => {
          const p = { ...c.palette };
          delete p[role];
          return { ...c, palette: p };
        });
      });
      const el = h("div", { class: "vb-pal" }, h("span", { class: "name" }, role), input, reset);
      this.pal.set(role, { el, reset });
      return el;
    });
    return sec("Palette", "neutral: the game recolours by biome", true, ...items);
  }

  // ---------- one field ----------

  private field(kitName: string, f: EnvField): HTMLElement {
    const app = this.app, key = f.path.join("."), kit = app.kits.get(kitName)!.conf, cur = getParam(kit.params, f.path);
    const name = h("span", { class: "name", attrs: { title: `${key}${f.help ? ": " + f.help : ""}\ndefault: ${fmt(f.def)}` } }, f.path[f.path.length - 1]);
    const reset = h("button", { type: "button", class: "reset ico", title: `Back to the default (${fmt(f.def)})` }, "×");
    const set = (v: ParamValue | undefined) => app.editKit(kitName, (c) => ({ ...c, params: setParam(c.params, f.path, v) }));
    let el: HTMLElement;

    if (f.kind === "number") {
      const lo = h("input", { type: "number", step: String(f.step), title: "value, or the min of a range" });
      const hi = h("input", { type: "number", step: String(f.step), title: "max of the range (empty: a single value)" });
      const show = (v: ParamValue | undefined) => {
        const d = f.def;
        lo.placeholder = String(isRange(d) ? d[0] : d), hi.placeholder = isRange(d) ? String(d[1]) : "";
        lo.value = v === undefined ? "" : String(isRange(v) ? v[0] : v);
        hi.value = isRange(v) ? String(v[1]) : "";
      };
      show(cur);
      const num = (s: string) => (f.int ? Math.round(+s) : +s);
      const read = () => {
        if (lo.value === "" && hi.value === "") return set(undefined);
        const d = f.def, a = lo.value === "" ? (isRange(d) ? d[0] : +d) : num(lo.value);
        if (hi.value === "") return set(a);
        const b = num(hi.value);
        set([Math.min(a, b), Math.max(a, b)]);
      };
      lo.addEventListener("input", read), hi.addEventListener("input", read);
      reset.addEventListener("click", () => (show(undefined), set(undefined)));
      el = h("div", { class: "vb-field" }, name, lo, hi, reset);
    } else if (f.kind === "bool") {
      const box = h("input", { type: "checkbox", checked: (cur ?? f.def) === true });
      box.addEventListener("change", () => set(box.checked === f.def ? undefined : box.checked));
      reset.addEventListener("click", () => ((box.checked = f.def === true), set(undefined)));
      el = h("div", { class: "vb-field bool" }, name, box, reset);
    } else {
      const last = f.path[f.path.length - 1];
      const options = last === "role"
        ? [...new Set([...Object.keys(BUILDING_ARCHETYPES.get(kit.archetype)?.palette ?? {}), ...Object.keys(kit.palette)])]
        : CHOICES[key] ?? CHOICES[last] ?? null;
      let input: HTMLInputElement | HTMLSelectElement;
      if (options) {
        input = h("select", null, h("option", { value: "" }, `default (${fmt(f.def)})`), ...options.map((o) => h("option", { value: o, selected: o === cur }, o)));
      } else {
        input = h("input", { type: "text", value: cur === undefined ? "" : String(cur), placeholder: String(f.def) });
      }
      input.addEventListener("change", () => set(input.value === "" ? undefined : input.value));
      reset.addEventListener("click", () => ((input.value = ""), set(undefined)));
      el = h("div", { class: "vb-field text" }, name, input, reset);
    }
    this.rows.set(key, { el, reset, path: f.path });
    return el;
  }
}
