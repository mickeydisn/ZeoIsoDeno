/// <reference lib="dom" />
/** The building in the middle: in 2D as the 2D game draws it, in 3D, or both side by side, at one of its sizes. */
import { assembleBuilding, assembleLook, layerOf } from "@iso-engine/generator/building/assemble/assemble.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { type LayoutTile, villageLayout } from "@iso-engine/generator/building/villageLayout.ts";
import type { GrowsDef } from "@iso-engine/game/growTypes.ts";
import { exampleOrder } from "@iso-engine/registry/saveBuildings.ts";
import type { SaveList, Standing } from "./saves.ts";
import { buildingSizes } from "@iso-engine/generator/building/assets/model.ts";
import type { BuildingView3d } from "../../../../libs/3d/buildingView.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, number, segmented, select } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { BuildingView2d } from "../../../../libs/web/studio/view2d.ts";

type Mode = "config" | "save" | "try";
type Made = { tiles: LayoutTile[]; text: string; id?: string };

const pane = (label: string, msg: HTMLElement) => h("div", { class: "st-pane" }, h("span", { class: "st-tag" }, label), msg);

export class StageView {
  private readonly bar = h("div", { class: "st-bar" });
  private readonly msg2d = h("p", { class: "st-msg" });
  private readonly msg3d = h("p", { class: "st-msg" });
  private readonly flat = pane("2D", this.msg2d);
  private readonly solid = pane("3D", this.msg3d);
  private readonly views = h("div", { class: "st-views" }, this.flat, this.solid);
  private readonly view2d: BuildingView2d;
  private view3d: BuildingView3d | null = null;
  private loading = false;
  private mode: Mode = "config";
  /** The order tried: `total` units as the tiers allow, or `want` of each kind. */
  private total = 8;
  private want: Record<string, number> | null = null;
  private made: Made | null = null;

  constructor(private readonly studio: Studio<BuildingRecipe>, private readonly saves: SaveList) {
    // a click on a cell: its layer's card on the right
    this.view2d = new BuildingView2d(() => studio.images, (tile) => {
      const g = studio.lib.parts.graphs[studio.conf.graph];
      const t = [...g.startTileOptions, ...g.listFaceKey].find((x) => x.name === tile);
      if (t) studio.pick(layerOf(t));
    });
    this.flat.prepend(this.view2d.el);
  }

  /** The building picked in the save is shown from now on. */
  showStanding(): void {
    this.mode = "save";
  }

  private layout(cfg: BuildingConfig, key: string, make: () => Made): Made {
    const id = `${key}|${JSON.stringify(cfg).length}`;
    if (this.made?.id !== id) this.made = { id, ...make() };
    return this.made;
  }

  /** The building of the save, as it stands. */
  private standing(cfg: BuildingConfig, b: Standing): Made {
    return this.layout(cfg, b.key, () => {
      const normal = normalizeConfig(structuredClone(cfg));
      if ("village" in b) return { tiles: villageLayout(normal, b.village), text: `${b.title}: seed ${b.village.seed}, size ${b.village.size ?? "own"}` };
      const g = b.grown.placed.grow;
      if (!g?.grown.length) return { tiles: [], text: `${b.title}: not grown yet` };
      return { tiles: layoutOf(normal, g.names, g.grown, g.closed), text: `${b.title} as saved: ${b.grown.units} units, ${b.grown.w}×${b.grown.h}` };
    });
  }

  /** A growing building tried with an order of units. */
  private variant(cfg: BuildingConfig, grows: GrowsDef, seed: number): Made {
    const order = exampleOrder(grows, this.total, this.want ?? undefined);
    return this.layout(cfg, `v|${this.studio.current}|${seed}|${order.units.join()}`, () => {
      const normal = normalizeConfig(structuredClone(cfg));
      const units = order.units.map((id) => {
        const k = grows.kinds.find((x) => x.id === id)!;
        return { target: k.target, bias: k.bias ?? "radial" as const, targetFirst: !!k.targetFirst, steps: k.steps };
      });
      const a = grow(normal, { config: cfg.id, seed, units, blocked: [], reach: grows.reach });
      if (!a.ok) return { tiles: [], text: a.why === "no_room" ? "No room for this order" : "This config cannot grow" };
      const placed = new Set(a.steps.map((s) => s.unit)).size;
      return { tiles: layoutOf(normal, a.names, a.grown, a.closed), text: `${placed}/${units.length} units found room${order.over ? `; ${order.over} beyond what the tiers allow` : ""}${a.unresolved ? `; ${a.unresolved} open ends` : ""}` };
    });
  }

  /** How many units of each kind the variant has. */
  private orderBar(grows: GrowsDef): HTMLElement[] {
    const counts = new Map<string, number>();
    for (const id of exampleOrder(grows, this.total, this.want ?? undefined).units) counts.set(id, (counts.get(id) ?? 0) + 1);
    const set = () => this.studio.renderStage();
    return [
      h("label", null, "Units", segmented([3, 8, 16, 24].filter((n) => n <= grows.max).map((n) => ({ value: String(n), label: String(n) })), this.want ? "" : String(this.total), (v) => (this.total = Number(v), this.want = null, set()))),
      ...grows.kinds.map((k) => h("label", null, k.name, number(counts.get(k.id) ?? 0, (v) => (this.want = { ...Object.fromEntries(grows.kinds.map((x) => [x.id, counts.get(x.id) ?? 0])), [k.id]: v }, set()), { min: 0, max: grows.max }))),
    ];
  }

  render(host: HTMLElement): void {
    const { studio } = this, { prefs, conf, current, lib } = studio;
    if (this.bar.parentElement !== host) host.replaceChildren(this.bar, this.views);
    studio.onImages(() => this.view2d.redraw());
    const show = String(prefs.show ?? "both"), seed = Number(prefs.seed ?? 1);
    const flat = assembleBuilding(current, conf, lib.parts), solid = assembleLook(current, conf, lib.parts);
    const sizes = flat.config ? buildingSizes(flat.config) : [];
    const size = sizes.find((s) => s.name === prefs.size) ?? sizes[Math.floor(sizes.length / 2)];
    const set = (p: Record<string, unknown>) => (studio.setPrefs(p), studio.renderStage());
    const grows = this.saves.uses.get(current)?.flatMap((u) => u.by === "build" ? [u.grows] : [])[0];
    const standing = this.saves.standing?.config === current ? this.saves.standing : null;
    if ((this.mode === "save" && !standing) || (this.mode === "try" && !grows)) this.mode = "config";
    const modes = [{ value: "config", label: "Config" }, ...(standing ? [{ value: "save", label: "In the save" }] : []), ...(grows ? [{ value: "try", label: "Try growth" }] : [])];
    const pick = modes.length > 1 ? segmented(modes, this.mode, (v) => (this.mode = v as Mode, studio.renderStage()), "What is shown") : null;
    const seedField = h("label", { title: "The same seed always gives the same building" }, "Seed", number(seed, (v) => set({ seed: v }), { min: 0 }));
    if (this.mode !== "config") {
      const cfg = flat.config;
      const made = !cfg ? { tiles: [], text: flat.problems[0] ?? "nothing to draw" } : this.mode === "save" ? this.standing(cfg, standing!) : this.variant(cfg, grows!, seed);
      this.bar.replaceChildren(pick!, ...(this.mode === "try" ? [seedField, ...this.orderBar(grows!)] : []));
      this.flat.hidden = false, this.solid.hidden = true;
      this.view2d.showTiles(made.tiles, "id" in made ? String(made.id).split("|").slice(0, 2).join("|") + made.tiles.length : "");
      this.msg2d.textContent = made.text;
      return;
    }
    this.bar.replaceChildren(
      ...(pick ? [pick] : []),
      segmented([{ value: "2d", label: "2D" }, { value: "both", label: "Both" }, { value: "3d", label: "3D" }], show, (v) => set({ show: v }), "View"),
      h("label", null, "Size", select(sizes.map((s) => ({ value: s.name, label: `${s.name} (${s.grow} steps)` })), size?.name ?? "", (v) => set({ size: v }))),
      seedField,
      button("Another one", () => set({ seed: Math.floor(Math.random() * 1e6) }), { title: "Grow it again with another seed" }),
    );
    this.flat.hidden = show === "3d", this.solid.hidden = show === "2d";
    const at = { seed, grow: size?.grow, key: `${current}|${conf.graph}|${size?.grow}|${seed}` };
    if (show !== "3d") {
      const error = flat.problems[0] ?? this.view2d.show(flat.config, at);
      this.msg2d.textContent = error;
    }
    if (show === "2d") return;
    if (!this.view3d) {
      this.msg3d.textContent = "Loading 3D…";
      if (this.loading) return;
      this.loading = true;
      studio.run(async () => {
        const { BuildingView3d } = await import("../../../../libs/3d/buildingView.ts");
        this.view3d = new BuildingView3d();
        this.solid.prepend(this.view3d.el);
        studio.renderStage();
      });
      return;
    }
    this.msg3d.textContent = solid.problems[0] ?? this.view3d.show(solid.look, flat.config, lib.parts.kits3d, { ...at, envModels: studio.envModels });
  }
}
