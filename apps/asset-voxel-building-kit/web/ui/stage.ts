/// <reference lib="dom" />
/** The kit in 3D, on a small building of one layer. */
import type { KitConf } from "@iso-engine/asset/voxelBuilding/types.ts";
import { kitRole } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { kitPreview } from "@iso-engine/generator/building/assemble/preview.ts";
import type { BuildingView3d } from "../../../../libs/3d/buildingView.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, number, segmented } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { openColors } from "./colors.ts";

const SIZES = [{ value: "3", label: "Small" }, { value: "12", label: "Medium" }, { value: "40", label: "Large" }];

export class StageView {
  private readonly bar = h("div", { class: "st-bar" });
  private readonly msg = h("p", { class: "st-msg" });
  private readonly pane = h("div", { class: "st-pane" }, this.msg);
  private view: BuildingView3d | null = null;
  private loading = false;

  constructor(private readonly studio: Studio<KitConf>) {}

  render(host: HTMLElement): void {
    const { studio } = this, { prefs, conf, current, lib } = studio;
    if (this.pane.parentElement?.parentElement !== host) host.replaceChildren(this.bar, h("div", { class: "st-views" }, this.pane));
    const seed = Number(prefs.seed ?? 1), grow = Number(prefs.grow ?? 12), colors = openColors(studio);
    const set = (p: Record<string, unknown>) => (studio.setPrefs(p), studio.renderStage());
    this.bar.replaceChildren(
      segmented(SIZES, String(grow), (v) => set({ grow: Number(v) }), "Size of the preview"),
      h("label", null, "Seed", number(seed, (v) => set({ seed: v }), { min: 0 })),
      button("Another one", () => set({ seed: Math.floor(Math.random() * 1e6) }), { title: "Another layout, other details" }),
    );
    if (!this.view) {
      this.msg.textContent = "Loading 3D…";
      if (this.loading) return;
      this.loading = true;
      studio.run(async () => {
        const { BuildingView3d } = await import("../../../../libs/3d/buildingView.ts");
        this.view = new BuildingView3d();
        this.pane.prepend(this.view.el);
        studio.renderStage();
      });
      return;
    }
    const { config, look, problems } = kitPreview(kitRole(conf), { kit3d: { kit: current, variants: 3, ...(colors ? { colors } : {}) } }, lib.parts);
    this.msg.textContent = problems[0] ?? this.view.show(look, config, lib.parts.kits3d, { seed, grow, envModels: studio.envModels, key: `${current}|${grow}|${seed}` });
  }
}
