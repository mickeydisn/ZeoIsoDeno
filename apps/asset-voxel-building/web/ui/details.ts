/// <reference lib="dom" />
/** The building shown: what it is, its recipe's source file and the rules that use it. */
import { appHref, askServer } from "../../../../libs/web/appNav.ts";
import { h } from "../../../../libs/web/dom.ts";
import { renderEditor } from "./editor.ts";
import type { VoxelBuildingApp } from "../app.ts";

function ruleLink(file: string, id: string, text: string): HTMLAnchorElement {
  const href = () => appHref(`/game-rules/#${file}/${id}`);
  const a = h("a", { href: href(), target: "_blank" }, text);
  askServer().then(() => a.href = href());
  return a;
}

export function renderDetails(root: HTMLElement, app: VoxelBuildingApp): void {
  const b = app.building();
  const source = app.sources[`piece:${b.piece}`] ?? app.sources[b.family] ?? "";
  root.replaceChildren(
    h("div", { class: "vb-sec" },
      h("h2", null, b.label),
      h("p", { class: "help" }, `${b.group} · ${b.familyLabel} · ${b.w ? `${b.w} × ${b.h} tiles` : "small decor"}`),
      h("p", null, "Recipe (code, not edited here):"),
      h("code", null, source),
    ),
    renderEditor(app),
    h("div", { class: "vb-sec", id: "rules" },
      h("h2", null, "Game rules"),
      ...b.rules.length
        ? b.rules.map((r) => h("div", { class: "vb-row" }, h("span", null, `${r.name}, age ${r.age}`), ruleLink(r.file, r.id, "Open rule ↗")))
        : [h("p", { class: "help" }, "No rule of the game uses this look.")],
    ),
  );
}
