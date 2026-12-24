/// <reference lib="dom" />
/** The pieces of the kit (click one to edit it), over a small building that wears it. */
import { stackPiece } from "@iso-engine/generator/building/assemble/assemble.ts";
import { pieceInfo, PIECES, showTurn } from "@iso-engine/generator/building/assemble/pieces.ts";
import { kitPreview } from "@iso-engine/generator/building/assemble/preview.ts";
import type { BuildingKit } from "@iso-engine/generator/building/assemble/types.ts";
import { drawStackThumb } from "../../../../libs/web/asset/assetStack.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, number } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { BuildingView2d } from "../../../../libs/web/studio/view2d.ts";

/** The pieces a kit may draw: those of its role, and any other it already has. */
export const kitPieces = (kit: BuildingKit) => PIECES.filter((p) => p.roles.includes(kit.role) || kit.pieces[p.id]);
export const openPiece = (s: Studio<BuildingKit>): string => kitPieces(s.conf).find((p) => p.id === s.part)?.id ?? kitPieces(s.conf)[0].id;

export class StageView {
  private readonly pieces = h("div", { class: "kit-pieces" });
  private readonly bar = h("div", { class: "st-bar" });
  private readonly msg = h("p", { class: "st-msg" });
  private readonly view: BuildingView2d;
  private readonly pane = h("div", { class: "st-pane" }, h("span", { class: "st-tag" }, "Preview"), this.msg);

  constructor(private readonly studio: Studio<BuildingKit>) {
    this.view = new BuildingView2d(() => studio.images, (tile) => pieceInfo(tile) && studio.pick(tile));
    this.pane.prepend(this.view.el);
  }

  render(host: HTMLElement): void {
    const { studio } = this, { conf, current, prefs } = studio;
    if (this.pieces.parentElement !== host) host.replaceChildren(this.bar, this.pieces, h("div", { class: "st-views" }, this.pane));
    const seed = Number(prefs.seed ?? 1), open = openPiece(studio);
    const reseed = (v: number) => (studio.setPrefs({ seed: v }), studio.renderStage());
    this.bar.replaceChildren(
      h("span", { class: "hint" }, `${Object.keys(conf.pieces).length} of ${kitPieces(conf).length} pieces drawn`),
      h("label", null, "Preview seed", number(seed, reseed, { min: 0 })),
      button("Another one", () => reseed(Math.floor(Math.random() * 1e6))),
    );
    const thumbs: (() => void)[] = [];
    this.pieces.replaceChildren(...kitPieces(conf).map((p) => {
      const n = conf.pieces[p.id]?.variants.length ?? 0, canvas = h("canvas", { width: 192, height: 192 });
      thumbs.push(() => drawStackThumb(canvas, studio.images, (conf.pieces[p.id] ? conf.levels ? stackPiece(conf.pieces[p.id], 1) : conf.pieces[p.id] : null)?.variants[0]?.assets ?? [], showTurn(p.id)));
      const b = h("button", { type: "button", class: `kit-piece${p.id === open ? " is-active" : ""}${n ? "" : " is-empty"}`, title: p.what }, canvas, h("span", null, p.label), h("small", null, n ? `${n} variant${n > 1 ? "s" : ""}` : "not drawn"));
      b.addEventListener("click", () => studio.pick(p.id));
      return b;
    }));
    const paint = () => thumbs.forEach((f) => f());
    paint();
    studio.onImages(() => (paint(), this.view.redraw(), document.dispatchEvent(new Event("kit-images"))));
    const { config, problems } = kitPreview(conf.role, { kit: current }, studio.lib.parts);
    this.msg.textContent = problems[0] ?? this.view.show(config, { seed, key: `${current}|${seed}` });
  }
}
