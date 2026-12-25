/// <reference lib="dom" />
/**
 * Over the list: a save of the project or of this browser (read only, as in the Asset Manager), and what of the
 * buildings it shows: those standing in an Iso game 2 save, all those the rules of Iso game 2 name, or every one.
 */
import { itemAsset } from "@iso-engine/asset/assetLabel.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import type { VillageBuilding } from "@iso-engine/game/worldTypes.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { buildingUses, type ConfigUse, type GrownBuilding, type SavedBuildings, savedBuildings } from "@iso-engine/registry/saveBuildings.ts";
import type { Iso2Content } from "@iso-engine/saves/format.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import { h, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import type { Entry } from "../../../../libs/web/saves/entries.ts";
import { saveOptions } from "../../../../libs/web/saves/pick.ts";
import { link, note, section, segmented } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";

const STORE_KEY = "building-config-save";
type Scope = "save" | "game2" | "all";

/** One building of the save, to be shown as it stands. */
export type Standing = { key: string; config: string; title: string } & ({ grown: GrownBuilding } | { village: VillageBuilding });

export class SaveList {
  private readonly select = h("select", { attrs: { "aria-label": "Buildings of a save" } });
  private readonly clear = h("button", { type: "button", class: "ico", title: "No save", attrs: { "aria-label": "Clear the save" } }, "✕");
  private readonly info = h("div", { class: "save-info" });
  private readonly scopes = h("div", { class: "save-scope" });
  readonly el = h("div", { class: "save-tools" }, h("div", { class: "save-pick" }, this.select, this.clear), this.scopes, this.info);
  private entries = new Map<string, Entry>();
  private entry?: Entry;
  private found: SavedBuildings | null = null;
  private error = "";
  private scope: Scope = "all";
  private rules: Rules | null = null;
  /** "section/id" of a rule -> its file. */
  private readonly files = new Map<string, string>();
  uses = new Map<string, ConfigUse[]>();
  /** The building of the save that is picked. */
  standing: Standing | null = null;

  constructor(private readonly studio: Studio<BuildingRecipe>, private readonly picked: (b: Standing) => void) {
    this.select.addEventListener("change", () => void this.choose(this.select.value));
    this.clear.addEventListener("click", () => void this.choose(""));
  }

  /** The rules of Iso game 2 as they are now, the saves, and the one chosen before. */
  async load(): Promise<void> {
    let rules: Rules | null = null;
    try {
      const state = await fetchJson<{ game: string; rules: Record<string, string> }>("/game-rules/api/state", { cache: "no-store" });
      const read = checkRules(JSON.parse(state.game));
      if (!read.rules) throw new Error(read.problems[0]);
      rules = read.rules;
      for (const [file, text] of Object.entries(state.rules)) {
        const doc = JSON.parse(text) as Record<string, { id: string }[]>;
        for (const s of ["builds", "neighbours"]) for (const e of Array.isArray(doc[s]) ? doc[s] : []) this.files.set(`${s}/${e.id}`, file);
      }
    } catch (e) {
      this.error = `The rules of Iso game 2 cannot be read: ${(e as Error).message}`;
    }
    this.rules = rules;
    this.uses = rules ? buildingUses(rules) : new Map();
    this.entries = await saveOptions(this.select, "No save");
    const kept = readLocal(STORE_KEY);
    this.scope = kept.scope === "game2" || kept.scope === "save" ? kept.scope : "all";
    await this.choose(typeof kept.key === "string" && this.entries.has(kept.key) ? kept.key : "", this.scope);
  }

  private async choose(key: string, scope?: Scope): Promise<void> {
    this.entry = this.entries.get(key);
    this.select.value = this.entry ? key : "";
    this.found = null, this.standing = null;
    if (this.entry?.game === "iso2" && this.rules) {
      try {
        const { content } = await this.entry.content!();
        this.found = savedBuildings((content as Iso2Content).save, this.rules);
      } catch (e) {
        this.error = `The save cannot be read: ${(e as Error).message}`;
      }
    }
    this.show(scope ?? (this.found ? "save" : "all"));
  }

  private show(scope: Scope): void {
    this.scope = scope === "save" && !this.found ? "all" : scope;
    writeLocal(STORE_KEY, { key: this.entry?.key ?? "", scope: this.scope });
    this.draw();
    this.studio.render();
  }

  /** Is this file in the list? */
  only(name: string): boolean {
    if (this.scope === "game2") return this.uses.has(name);
    return this.scope !== "save" || this.standings().some((b) => b.config === name);
  }

  /** The folder of a file: by graph for an old world, else by the game that uses it. */
  group(name: string, conf: BuildingRecipe): string {
    if (name.startsWith("_")) return "Presets of one layer";
    if (this.entry?.game === "iso1" && this.scope === "all") return conf.graph;
    return this.uses.has(name) ? "Iso game 2" : "Iso game only";
  }

  private standings(): Standing[] {
    const out: Standing[] = [];
    for (const g of this.found?.grown ?? []) out.push({ key: `g${g.placed.id}`, config: g.config, title: `${g.name} #${g.placed.id}`, grown: g });
    for (const { def } of this.found?.villages ?? []) {
      def.buildings!.forEach((v, i) => out.push({ key: `v${def.id}:${i}`, config: v.config, title: `${def.name}, ${v.role}`, village: v }));
    }
    return out;
  }

  private row(b: Standing, detail: string, title = ""): HTMLElement {
    const el = h("button", { type: "button", class: `menu-item${this.standing?.key === b.key ? " is-active" : ""}`, title }, h("span", { class: "name" }, b.title), h("small", null, detail));
    el.addEventListener("click", () => (this.standing = b, this.draw(), this.picked(b)));
    return el;
  }

  private draw(): void {
    this.clear.hidden = !this.entry;
    const scopes = [
      ...(this.found ? [{ value: "save", label: "In the save", title: "The configs of the buildings standing in it" }] : []),
      { value: "game2", label: "Iso game 2", title: "Every config the game rules name" },
      { value: "all", label: "Everything", title: "Every config there is" },
    ];
    const out: (Node | null)[] = [this.error ? h("p", { class: "error" }, this.error) : null];
    this.scopes.replaceChildren(segmented(scopes, this.scope, (v) => this.show(v as Scope), "Buildings listed"));
    if (this.entry?.game === "iso1") {
      out.push(note("A world of Iso game keeps its tiles, not which building placed them: every graph and config of the game is listed, by graph."));
    }
    if (this.found && this.scope === "save") {
      const all = this.standings(), grown = all.filter((b) => "grown" in b), { villages, others } = this.found;
      out.push(h("h4", null, `Growing buildings (${grown.length})`), ...grown.map((b) => {
        const g = (b as { grown: GrownBuilding }).grown;
        return this.row(b, `${g.units}/${g.grows.max} units, ${g.w}×${g.h}, level ${g.level}`, `${g.config}, ${g.tiles} tiles kept`);
      }), grown.length ? null : note("None in this save."));
      out.push(h("h4", null, `Trade villages (${villages.length})`));
      for (const { def, choice } of villages) {
        out.push(h("p", { class: "save-head" }, `${def.name}, age ${def.age}${choice ? `, chose ${choice}` : ""}`),
          ...all.filter((b) => b.key.startsWith(`v${def.id}:`)).map((b) => {
            const v = (b as { village: VillageBuilding }).village;
            return this.row({ ...b, title: v.config }, `${v.role}, ${v.size ?? "own size"}`, `seed ${v.seed}`);
          }));
      }
      if (!villages.length) out.push(note("None at the age of this save."));
      out.push(h("details", { class: "disclose" }, h("summary", null, `Other buildings, one picture each (${others.reduce((n, o) => n + o.n, 0)})`),
        h("ul", null, ...others.map((o) => h("li", null, `${o.name} ×${o.n}`))), link("Asset Manager", appHref("/asset-manager/"))));
    }
    this.info.replaceChildren(...out.filter((n): n is Node => !!n));
  }

  /** The sheets the open config draws from, each in the Asset Manager. */
  private sheets(): HTMLElement | null {
    const cfg = this.studio.lib.configs[this.studio.current];
    if (!cfg) return null;
    const known = new Map(this.studio.labels.map((l) => [l.label, l.src])), found = new Map<string, string>();
    for (const t of [...cfg.startTileOptions, ...cfg.listFaceKey]) {
      for (const a of (t.variants ?? []).flatMap((v) => v.assets)) {
        const label = a.key ? itemAsset(a.key) : "", src = known.get(label);
        if (src && !found.has(src)) found.set(src, label);
      }
    }
    if (!found.size) return null;
    return h("details", { class: "disclose" }, h("summary", null, `Its sheets in the Asset Manager (${found.size})`),
      h("ul", null, ...[...found].map(([src, label]) => h("li", null, h("a", { href: appHref(`/asset-manager/#${encodeURIComponent(`${src}@${label}`)}`) }, src)))));
  }

  /** On the right: who of Iso game 2 uses the open config, and what stands of it. */
  useSection(): HTMLElement {
    const uses = this.uses.get(this.studio.current) ?? [];
    const lines = uses.map((u) => {
      if (u.by === "village") return h("p", { class: "st-note" }, `Village "${u.name}" (age ${u.age}): ${u.spec.role}, size ${u.spec.size ?? "own"}, seed ${u.spec.seed}`);
      const tiers = (u.grows.tiers ?? []).map((t) => `up to ${t.upTo}: ${Object.entries(t.most).map(([k, n]) => `${k} ${n}`).join(", ") || "no limit"}${t.working !== undefined ? `, at work ${t.working}` : ""}`);
      return h("div", { class: "st-note" }, h("p", null, `${u.name} (age ${u.age}): grows to ${u.grows.max} units, reach ${u.grows.reach}`),
        h("p", { class: "hint" }, `Kinds: ${u.grows.kinds.map((k) => k.name).join(", ")}`),
        tiers.length ? h("ul", { class: "hint" }, ...tiers.map((t) => h("li", null, t))) : null,
        link("In the rules", appHref(`/game-rules/#${this.files.get(`builds/${u.id}`)}/builds/${u.id}`)));
    });
    const b = this.standing;
    const here = b && "grown" in b && b.config === this.studio.current
      ? h("p", { class: "st-note" }, `${b.title}: ${b.grown.kinds.map((k) => `${k.name} ${k.n}${k.max === undefined ? "" : `/${k.max}`}`).join(", ")}; ${b.grown.tiles} tiles, ${b.grown.w}×${b.grown.h}`)
      : null;
    return section("secUses", "Iso game 2", uses.length ? `${uses.length} rule${uses.length > 1 ? "s" : ""}` : "not used", !!uses.length,
      here, ...lines, uses.length ? null : note("No rule of Iso game 2 names this config."), this.sheets());
  }
}
