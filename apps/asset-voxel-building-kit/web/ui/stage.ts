/// <reference lib="dom" />
/** Every piece of the kit in 3D (click one to see it alone), over a small building of one layer that wears it. */
import { facesMesh, planTiles, tileFaces } from "@iso-engine/generator/voxelBuilding/generate.ts";
import type { ColoredFace, KitConf, Vec3 } from "@iso-engine/generator/voxelBuilding/types.ts";
import { renderDirections } from "@iso-engine/asset/voxelEnv/sheet.ts";
import { KIT_VARIANTS } from "@iso-engine/generator/building/assemble/assemble.ts";
import { kitLook, kitRole, kitTiles } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { pieceInfo, showTurn } from "@iso-engine/generator/building/assemble/pieces.ts";
import { kitPreview } from "@iso-engine/generator/building/assemble/preview.ts";
import type { BuildingView3d } from "../../../../libs/3d/buildingView.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, number, segmented } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { openColors } from "./colors.ts";

const SIZES = [{ value: "3", label: "Small" }, { value: "12", label: "Medium" }, { value: "40", label: "Large" }];
/** Between two variants of a piece shown alone, in tiles. */
const GAP = 1.5;

export class StageView {
  private readonly bar = h("div", { class: "st-bar" });
  private readonly pieces = h("div", { class: "kit-pieces" });
  private readonly msg = h("p", { class: "st-msg" });
  private readonly pane = h("div", { class: "st-pane" }, this.msg);
  private view: BuildingView3d | null = null;
  private loading = false;
  /** The pictures of the pieces: drawn again only when the shape or the colours change, once the hand stops. */
  private readonly thumbs = new Map<string, HTMLCanvasElement>();
  private drawn = "";
  private timer = 0;

  constructor(private readonly studio: Studio<KitConf>) {}

  /** Each piece the kit draws, with the faces of its variants. */
  private faces(): { id: string; variants: ColoredFace[][] }[] {
    const { conf, current, envModels } = this.studio;
    const look = kitLook(current, conf, openColors(this.studio) || undefined, 1);
    return planTiles(look, kitTiles(kitRole(conf)), { [current]: conf }).plans.map((p) => ({
      id: p.tile,
      variants: Array.from({ length: KIT_VARIANTS }, (_, v) => tileFaces(look, p, v, envModels)),
    }));
  }

  render(host: HTMLElement): void {
    const { studio } = this, { prefs, conf, current, lib } = studio;
    if (this.pieces.parentElement !== host) host.replaceChildren(this.bar, this.pieces, h("div", { class: "st-views" }, this.pane));
    const seed = Number(prefs.seed ?? 1), grow = Number(prefs.grow ?? 12), colors = openColors(studio);
    const all = this.faces(), alone = all.find((p) => p.id === prefs.piece);
    const set = (p: Record<string, unknown>) => (studio.setPrefs(p), studio.renderStage());
    this.bar.replaceChildren(
      ...(alone ? [button("Show them together", () => set({ piece: "" })), h("span", { class: "hint" }, `${pieceInfo(alone.id)?.label}: its ${KIT_VARIANTS} variants`)] : [
        segmented(SIZES, String(grow), (v) => set({ grow: Number(v) }), "Size of the preview"),
        h("label", null, "Seed", number(seed, (v) => set({ seed: v }), { min: 0 })),
        button("Another one", () => set({ seed: Math.floor(Math.random() * 1e6) }), { title: "Another layout, other details" }),
      ]),
    );
    this.pieces.replaceChildren(...all.map(({ id, variants }) => {
      const empty = !variants.some((v) => v.length);
      const info = pieceInfo(id)!, canvas = this.thumbs.get(id) ?? this.thumbs.set(id, h("canvas", { width: 192, height: 192 })).get(id)!;
      const b = h("button", { type: "button", class: `kit-piece${id === alone?.id ? " is-active" : ""}${empty ? " is-empty" : ""}`, title: empty ? `${info.what}: this recipe draws nothing there` : `${info.what}. Click to see it alone` }, canvas, h("span", null, info.label), empty && h("small", null, "nothing here"));
      b.addEventListener("click", () => set({ piece: id === alone?.id ? "" : id }));
      return b;
    }));
    this.drawThumbs(`${current}|${colors}|${JSON.stringify([conf.params, conf.palette, conf.colors?.[colors]])}`, all);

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
    if (alone) {
      const move = (f: ColoredFace, x: number): ColoredFace => ({ ...f, pts: f.pts.map((p) => [p[0] + x, p[1] - x, p[2]] as Vec3) });
      this.view.showFaces(alone.variants.flatMap((v, i) => v.map((f) => move(f, (i - (KIT_VARIANTS - 1) / 2) * GAP))), `${current}|${alone.id}`);
      this.msg.textContent = "";
      return;
    }
    const { config, look, problems } = kitPreview(kitRole(conf), { kit3d: { kit: current, ...(colors ? { colors } : {}) } }, lib.parts);
    this.msg.textContent = problems[0] ?? this.view.show(look, config, lib.parts.kits3d, { seed, grow, envModels: studio.envModels, key: `${current}|${grow}|${seed}` });
  }

  private drawThumbs(key: string, all: { id: string; variants: ColoredFace[][] }[]): void {
    if (key === this.drawn) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.drawn = key;
      for (const { id, variants } of all) {
        // one of its four sides, as on the 2D game's sheet; the lower part, where the tile stands
        const cell = renderDirections(facesMesh(variants[0]))[showTurn(id)], canvas = this.thumbs.get(id)!;
        const ctx = canvas.getContext("2d")!;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.putImageData(new ImageData(new Uint8ClampedArray(cell.data), cell.width, cell.height), 0, canvas.height - cell.height);
      }
    }, 120);
  }
}
