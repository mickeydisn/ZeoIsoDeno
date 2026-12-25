/// <reference lib="dom" />
/** The building shown: what it is, its recipe's source file and the rules that use it. */
import { appHref, askServer } from "../../../../libs/web/appNav.ts";
import { gameBadges } from "../../../../libs/web/gameFilter.ts";
import type { Item } from "../items.ts";
import { h } from "../../../../libs/web/dom.ts";
import { renderEditor } from "./editor.ts";
import type { VoxelBuildingApp } from "../app.ts";

const ruleLink = (file: string, id: string, text: string) => appLink(`/game-rules/#${file}/${id}`, text);

function appLink(path: string, text: string): HTMLAnchorElement {
  const href = () => appHref(path);
  const a = h("a", { href: href(), target: "_blank" }, text);
  askServer().then(() => a.href = href());
  return a;
}

export function renderDetails(root: HTMLElement, app: VoxelBuildingApp): void {
  const item = app.item();
  if (item.kind !== "model") return root.replaceChildren(otherSection(item));
  const b = app.building(), iso2 = item.games.includes("game-iso2");
  const source = app.sources[`piece:${b.piece}`] ?? app.sources[b.family] ?? "";
  root.replaceChildren(
    h("div", { class: "vb-sec" },
      h("h2", null, b.label),
      gameBadges(item.games),
      h("p", { class: "help" }, `${b.group} · ${b.familyLabel} · ${b.w ? `${b.w} × ${b.h} tiles` : "small decor"}`),
      h("p", null, "Recipe (code, not edited here):"),
      h("code", null, source),
    ),
    ...iso2 ? [h("div", { class: "vb-sec" },
      h("h2", null, "In Iso game 2"),
      h("p", { class: "hint" }, "The game shows the sheet, not the model. A colour or a number changed below reaches it once exported again. Not edited here, because it is code: the cartoon look (isoDress.ts) and the height beside a person (isoHeights.ts), in"),
      h("code", null, "libs/engine/generator/voxelBuilding/placeable/"),
    )] : [],
    renderEditor(app),
    h("div", { class: "vb-sec", id: "rules" },
      h("h2", null, "Game rules"),
      ...b.rules.length
        ? b.rules.map((r) => h("div", { class: "vb-row" }, h("span", null, `${r.name}, age ${r.age}`), ruleLink(r.file, r.id, "Open rule ↗")))
        : [h("p", { class: "help" }, "No rule of the game uses this look.")],
    ),
  );
}

/** What is not a voxel model: what it is, and where it is made. Nothing is edited here. */
function otherSection(item: Exclude<Item, { kind: "model" }>): HTMLElement {
  const text = item.kind === "code"
    ? [
      h("p", null, "No 3D model here: Iso game 2 draws it by code, then bakes the sheet shown."),
      h("p", null, "Drawn by:"),
      h("code", null, item.source),
      h("p", null, "Baked by:"),
      h("code", null, "apps/game-3d/tools/isoLife/bake.ts"),
    ]
    : [
      h("p", null, "A wave collapse building: it grows by layers, drawn with pictures (walls, corners, roofs)."),
      h("p", null, "Used by:"),
      h("ul", null, ...(item.uses.length ? item.uses : ["No game"]).map((u) => h("li", null, u))),
      ...item.frozen
        ? [h("p", { class: "hint" }, "Iso game keeps its own frozen copy (iso-config/v1): a change made in Building Config is for the new worlds, it does not reach Iso game.")]
        : [],
      appLink(`/building-config/#${item.config}`, "Open in Building Config ↗"),
    ];
  return h("div", { class: "vb-sec" }, h("h2", null, item.label), gameBadges(item.games), ...text);
}
