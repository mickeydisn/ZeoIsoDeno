/// <reference lib="dom" />
/**
 * Right column: the row (label, model, seed, overrides), the model
 * (archetype, style, description), its palette, then one section per group
 * of parameters, made from the archetype's field spec (fields.ts).
 *
 * A number field has two boxes: a value, or a range [min, max] drawn by the
 * seed. Empty boxes: the archetype's default (shown greyed). A changed field
 * is marked and has a × to go back to the default. The DOM is built when the
 * selection or the archetype changes; edits update the state in place, so
 * the focus and the cursor stay.
 */
import { h } from "../../../../libs/web/dom.ts";
import { ARCHETYPES } from "@iso-engine/asset/voxelEnv/archetypes.ts";
import { ENV_STYLES } from "@iso-engine/asset/voxelEnv/conf.ts";
import {
  archetypeFields,
  type EnvField,
  getParam,
  setParam,
} from "@iso-engine/asset/voxelEnv/fields.ts";
import { isRange } from "@iso-engine/asset/voxelEnv/params.ts";
import type { EnvStyle, ParamTree, ParamValue } from "../types.ts";
import type { VoxelEnvApp } from "../app.ts";

/** Choices of the text fields that have a fixed list (by path; `role` fields list the palette). */
const CHOICES: Record<string, string[]> = {
  "crown.shape": ["egg", "ball", "box"],
  "head.kind": ["cup", "bud", "petals"],
  "kind": ["bamboo", "wheat"],
};

/** A section; the open state is set later by show() (only the first one is open). */
const sec = (
  id: string,
  title: string,
  hint: string,
  ...body: (HTMLElement | null)[]
) =>
  h(
    "details",
    { class: "insp-sec disclose", attrs: { "data-sec": `venv-${id}` } },
    h(
      "summary",
      null,
      h("h2", null, title),
      h("span", { class: "hint" }, hint),
    ),
    h("div", { class: "inspector-body" }, ...body),
  );

/** A short help line at the top of a section. */
const help = (text: string) => h("p", { class: "help" }, text);

const fmt = (
  v: ParamValue | undefined,
): string => (v === undefined
  ? ""
  : Array.isArray(v)
  ? `${v[0]} – ${v[1]}`
  : String(v));

export class Inspector {
  /** Field rows by path, to update their marks in place. */
  private rows = new Map<
    string,
    { el: HTMLElement; reset: HTMLButtonElement; path: string[] }
  >();
  private pal = new Map<
    string,
    { el: HTMLElement; reset: HTMLButtonElement }
  >();
  /** Live hints of the sections: the paths they hold, to count the edited ones. */
  private hints: {
    el: HTMLElement;
    base: string;
    keys: string[];
    palette?: boolean;
  }[] = [];

  constructor(private root: HTMLElement, private app: VoxelEnvApp) {}

  render(): void {
    this.rows.clear(), this.pal.clear(), (this.hints = []);
    const app = this.app, model = app.model(), name = app.modelName();
    if (!model || !name) {
      return this.root.replaceChildren(
        h("p", { class: "empty" }, "Select a sheet row or a model."),
      );
    }
    const parts: HTMLElement[] = [];
    const row = app.row();
    if (row) parts.push(this.rowSection());
    parts.push(this.modelSection(name));
    parts.push(this.paletteSection());
    for (const g of archetypeFields(model.archetype)) {
      const title = g.key || "general";
      const section = sec(
        `group-${title}`,
        title,
        g.key ? "" : "loose values",
        help(
          "Two boxes make a range the seed draws from. An empty box keeps the default. × goes back to it.",
        ),
        ...g.fields.map((f) => this.field(f)),
      );
      this.hints.push({
        el: section.querySelector(".hint")!,
        base: g.key ? "" : "loose values",
        keys: g.fields.map((f) => f.path.join(".")),
      });
      parts.push(section);
    }
    this.show(parts);
    this.refreshMarks();
  }

  /** Puts the sections in the column: the first one open by default (rememberSections restores the user's choice). */
  private show(list: HTMLElement[]): void {
    const parts = list as HTMLDetailsElement[];
    parts.forEach((el, i) => (el.open = i === 0));
    this.root.replaceChildren(...parts);
  }

  /** Changed marks and reset buttons, after an edit. */
  refreshMarks(): void {
    const model = this.app.model();
    if (!model) return;
    for (const r of this.rows.values()) {
      const on = getParam(model.params, r.path) !== undefined;
      r.el.classList.toggle("changed", on);
      r.reset.hidden = !on;
    }
    for (const [role, p] of this.pal) {
      const on = role in model.palette;
      p.el.classList.toggle("changed", on);
      p.reset.hidden = !on;
    }
    // Live hints: "N edited" in the accent colour.
    for (const g of this.hints) {
      const n = g.palette
        ? Object.keys(model.palette).length
        : g.keys.filter((k) =>
          this.rows.get(k) &&
          getParam(model.params, this.rows.get(k)!.path) !== undefined
        ).length;
      g.el.textContent = n ? `${n} edited` : g.base || "defaults";
      g.el.classList.toggle("edited", n > 0);
    }
  }

  // ---------- sections ----------

  private rowSection(): HTMLElement {
    const app = this.app, row = app.row()!, sel = app.sel!;
    const label = h("input", { type: "text", value: row.label });
    label.addEventListener(
      "change",
      () => app.editRow((r) => ({ ...r, label: label.value.trim() })),
    );
    const model = h(
      "select",
      null,
      ...[...app.models.keys()].map((n) =>
        h("option", { value: n, selected: n === row.model }, n)
      ),
    );
    model.addEventListener(
      "change",
      () => app.editRow((r) => ({ ...r, model: model.value })),
    );
    const seed = h("input", {
      type: "number",
      step: "1",
      value: String(row.seed),
    });
    seed.addEventListener(
      "change",
      () => app.editRow((r) => ({ ...r, seed: Math.round(+seed.value) || 0 })),
    );
    const over = h("textarea", {
      class: "venv-json",
      value: row.overrides ? JSON.stringify(row.overrides) : "",
      attrs: { placeholder: '{ "height": 0.6 }' },
    });
    over.addEventListener("change", () => {
      const t = over.value.trim();
      try {
        const v = t ? JSON.parse(t) : undefined;
        if (v !== undefined && (typeof v !== "object" || Array.isArray(v))) {
          throw new Error("an object");
        }
        over.classList.remove("error");
        app.editRow((r) => {
          const out = { ...r };
          if (v && Object.keys(v).length) out.overrides = v as ParamTree;
          else delete out.overrides;
          return out;
        });
      } catch {
        over.classList.add("error");
      }
    });
    const sheetName = sel.kind === "row" ? sel.sheet : "";
    return sec(
      "row",
      "Row",
      `sheets/${sheetName}, row ${sel.kind === "row" ? sel.row : 0}`,
      help(
        "One line of the sheet: its label, the model it draws, the seed and the changes for this row only.",
      ),
      h(
        "label",
        { class: "field" },
        "Label (the game finds the asset by it)",
        label,
      ),
      h(
        "div",
        { class: "field-row" },
        h("label", { class: "field" }, "Model", model),
        h("label", { class: "field" }, "Seed", seed),
      ),
      h(
        "label",
        {
          class: "field",
          attrs: {
            title:
              "Parameters changed for this row only (JSON). Applied when the box loses focus.",
          },
        },
        "Overrides",
        over,
      ),
    );
  }

  private modelSection(name: string): HTMLElement {
    const app = this.app, m = app.model()!;
    const arch = h(
      "select",
      null,
      ...app.archetypes().map((a) =>
        h("option", {
          value: a,
          selected: a === m.archetype,
          title: ARCHETYPES.get(a)!.label,
        }, a)
      ),
    );
    arch.addEventListener(
      "change",
      () => app.editModel((c) => ({ ...c, archetype: arch.value })),
    );
    const style = h(
      "select",
      null,
      ...ENV_STYLES.map(([s, l]) =>
        h("option", { value: s, selected: s === m.style, title: l }, s)
      ),
    );
    style.addEventListener(
      "change",
      () => app.editModel((c) => ({ ...c, style: style.value as EnvStyle })),
    );
    const desc = h("input", { type: "text", value: m.description });
    desc.addEventListener(
      "input",
      () => app.editModel((c) => ({ ...c, description: desc.value })),
    );
    const seedNote = app.row() ? null : h(
      "p",
      { class: "help" },
      `Seed shown: ${app.seed()} (click a variant to change it; not saved in the model).`,
    );
    return sec(
      "model",
      "Model",
      `models/${name}`,
      help(
        "The recipe: archetype (kind of plant), style, description. Shared by every row that uses it.",
      ),
      h(
        "div",
        { class: "field-row" },
        h("label", { class: "field" }, "Archetype", arch),
        h("label", { class: "field" }, "Style", style),
      ),
      h("p", { class: "hint" }, ARCHETYPES.get(m.archetype)?.label ?? ""),
      h("label", { class: "field" }, "Description", desc),
      seedNote,
    );
  }

  private paletteSection(): HTMLElement {
    const app = this.app, m = app.model()!, arch = ARCHETYPES.get(m.archetype);
    const roles = [
      ...new Set([
        ...Object.keys(arch?.palette ?? {}),
        ...Object.keys(m.palette),
      ]),
    ];
    const items = roles.map((role) => {
      const input = h("input", {
        type: "color",
        value: m.palette[role] ?? arch?.palette[role] ?? "#9a9a9a",
      });
      input.addEventListener(
        "input",
        () =>
          app.editModel((c) => ({
            ...c,
            palette: { ...c.palette, [role]: input.value },
          })),
      );
      const reset = h("button", {
        type: "button",
        class: "reset ico",
        title: "Back to the archetype's colour",
      }, "×");
      reset.addEventListener("click", () => {
        input.value = arch?.palette[role] ?? "#9a9a9a";
        app.editModel((c) => {
          const p = { ...c.palette };
          delete p[role];
          return { ...c, palette: p };
        });
      });
      const el = h(
        "div",
        { class: "venv-pal" },
        h("span", { class: "name" }, role),
        input,
        reset,
      );
      this.pal.set(role, { el, reset });
      return el;
    });
    const section = sec(
      "palette",
      "Palette",
      "neutral: the game recolours by biome",
      help("One colour per role. × goes back to the archetype's colour."),
      ...items,
    );
    this.hints.push({
      el: section.querySelector(".hint")!,
      base: "neutral: the game recolours by biome",
      keys: [],
      palette: true,
    });
    return section;
  }

  // ---------- one field ----------

  private field(f: EnvField): HTMLElement {
    const app = this.app,
      key = f.path.join("."),
      cur = getParam(app.model()!.params, f.path);
    const name = h("span", {
      class: "name",
      attrs: {
        title: `${key}${f.help ? ": " + f.help : ""}\ndefault: ${fmt(f.def)}`,
      },
    }, f.path[f.path.length - 1]);
    const reset = h("button", {
      type: "button",
      class: "reset ico",
      title: `Back to the default (${fmt(f.def)})`,
    }, "×");
    const set = (v: ParamValue | undefined) =>
      app.editModel((c) => ({ ...c, params: setParam(c.params, f.path, v) }));
    let el: HTMLElement;

    if (f.kind === "number") {
      const lo = h("input", {
        type: "number",
        step: String(f.step),
        title: "value, or the min of a range",
      });
      const hi = h("input", {
        type: "number",
        step: String(f.step),
        title: "max of the range (empty: a single value)",
      });
      const show = (v: ParamValue | undefined) => {
        const d = f.def;
        lo.placeholder = String(isRange(d) ? d[0] : d),
          hi.placeholder = isRange(d) ? String(d[1]) : "";
        lo.value = v === undefined ? "" : String(isRange(v) ? v[0] : v);
        hi.value = isRange(v) ? String(v[1]) : "";
      };
      show(cur);
      const num = (s: string) => (f.int ? Math.round(+s) : +s);
      const read = () => {
        if (lo.value === "" && hi.value === "") return set(undefined);
        const d = f.def,
          a = lo.value === "" ? (isRange(d) ? d[0] : +d) : num(lo.value);
        if (hi.value === "") return set(a);
        const b = num(hi.value);
        set([Math.min(a, b), Math.max(a, b)]);
      };
      lo.addEventListener("input", read), hi.addEventListener("input", read);
      reset.addEventListener("click", () => (show(undefined), set(undefined)));
      el = h("div", { class: "venv-field" }, name, lo, hi, reset);
    } else if (f.kind === "bool") {
      const box = h("input", {
        type: "checkbox",
        checked: (cur ?? f.def) === true,
      });
      box.addEventListener(
        "change",
        () => set(box.checked === f.def ? undefined : box.checked),
      );
      reset.addEventListener(
        "click",
        () => ((box.checked = f.def === true), set(undefined)),
      );
      el = h("div", { class: "venv-field bool" }, name, box, reset);
    } else {
      const last = f.path[f.path.length - 1];
      const m = app.model()!;
      const options = last === "role"
        ? [
          ...new Set([
            ...Object.keys(ARCHETYPES.get(m.archetype)?.palette ?? {}),
            ...Object.keys(m.palette),
          ]),
        ]
        : CHOICES[key] ?? null;
      let input: HTMLInputElement | HTMLSelectElement;
      if (options) {
        input = h(
          "select",
          null,
          h("option", { value: "" }, `default (${fmt(f.def)})`),
          ...options.map((o) =>
            h("option", { value: o, selected: o === cur }, o)
          ),
        );
      } else {
        input = h("input", {
          type: "text",
          value: cur === undefined ? "" : String(cur),
          placeholder: String(f.def),
        });
      }
      input.addEventListener(
        "change",
        () => set(input.value === "" ? undefined : input.value),
      );
      reset.addEventListener(
        "click",
        () => ((input.value = ""), set(undefined)),
      );
      el = h("div", { class: "venv-field text" }, name, input, reset);
    }
    this.rows.set(key, { el, reset, path: f.path });
    return el;
  }
}
