/// <reference lib="dom" />
/** The middle of the page for what Iso game 2 draws by code: its real sheet, and the file that makes it. */
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { GroupView } from "../../../../libs/web/asset/groupView.ts";
import { byId, h } from "../../../../libs/web/dom.ts";
import { managerHref } from "../../../../libs/web/exportPanel.ts";
import { gameBadges } from "../../../../libs/web/gameFilter.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import type { CodeSheet } from "../games.ts";

export class CodeSheetView {
  private view = new GroupView((src) => `./api/image?path=${encodeURIComponent(src)}`);
  private shown = "";

  /** null: a model or a sheet of the app is shown, the page is as usual. */
  show(sheet: CodeSheet | null): void {
    document.body.classList.toggle("shows-code", !!sheet);
    if ((sheet?.group ?? "") === this.shown) return;
    this.shown = sheet?.group ?? "";
    if (!sheet) return void this.view.show(null);
    byId("codeSheet").replaceChildren(
      h("div", { class: "stage-h" }, h("h2", null, sheet.label), gameBadges(["game-iso2"])),
      h("p", { class: "hint" }, "The real sheet of Iso game 2. It is drawn by code, not from a voxel model: nothing to edit here. Drawn by ", h("code", null, sheet.source), ", baked by ", h("code", null, "apps/game-iso2/tools/isoLife/bake.ts"), ". ", h("a", { href: managerHref(`life/${sheet.group}.png`), target: "_blank" }, "Open in the Asset Manager ↗")),
      this.view.el,
    );
    fetchJson<TypeAssetGroupConfig>(`./api/export-config/${sheet.group}`, { cache: "no-store" })
      .then((group) => this.shown === sheet.group ? this.view.show(group) : undefined)
      .catch((e) => this.view.el.replaceChildren(h("p", { class: "hint" }, `Cannot be shown: ${(e as Error).message}`)));
  }
}
