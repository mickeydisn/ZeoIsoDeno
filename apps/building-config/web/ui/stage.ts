/// <reference lib="dom" />
/** The building in the middle: in 2D as the 2D game draws it, in 3D, or both side by side, at one of its sizes. */
import { assembleBuilding, assembleLook, layerOf } from "@iso-engine/generator/building/assemble/assemble.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { buildingSizes } from "@iso-engine/generator/building/assets/model.ts";
import type { BuildingView3d } from "../../../../libs/3d/buildingView.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, number, segmented, select } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { BuildingView2d } from "../../../../libs/web/studio/view2d.ts";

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

  constructor(private readonly studio: Studio<BuildingRecipe>) {
    // a click on a cell: its layer's card on the right
    this.view2d = new BuildingView2d(() => studio.images, (tile) => {
      const g = studio.lib.parts.graphs[studio.conf.graph];
      const t = [...g.startTileOptions, ...g.listFaceKey].find((x) => x.name === tile);
      if (t) studio.pick(layerOf(t));
    });
    this.flat.prepend(this.view2d.el);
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
    this.bar.replaceChildren(
      segmented([{ value: "2d", label: "2D" }, { value: "both", label: "Both" }, { value: "3d", label: "3D" }], show, (v) => set({ show: v }), "View"),
      h("label", null, "Size", select(sizes.map((s) => ({ value: s.name, label: `${s.name} (${s.grow} steps)` })), size?.name ?? "", (v) => set({ size: v }))),
      h("label", { title: "The same seed always gives the same building" }, "Seed", number(seed, (v) => set({ seed: v }), { min: 0 })),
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
