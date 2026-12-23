/// <reference lib="dom" />
/** The building shown: what it is, its recipe's source file and the rules that use it. */
import { appHref, askServer } from "../../../../libs/web/appNav.ts";
import { gameBadges } from "../../../../libs/web/gameFilter.ts";
import type { Item } from "../items.ts";
import { h } from "../../../../libs/web/dom.ts";
import { managerHref } from "../../../../libs/web/exportPanel.ts";
import { lifeSheet } from "@iso-engine/registry/lifeSheets.ts";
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
  const b = app.building(), iso2 = app.filter.choice === "game-iso2" && item.games.includes("game-iso2");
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
      app.sheets.has(b.id)
        ? h("p", { class: "hint" }, "The game shows the sheet under the view, not the model. A colour or a number changed below reaches it once exported again. Not edited here, because it is code: the cartoon look (isoDress.ts) and the height beside a person (isoHeights.ts), in")
        : h("p", { class: "hint" }, "The game draws this one again, bigger, from its own code: what is edited below changes the 3D game only. The code is in"),
      h("code", null, app.sheets.has(b.id) ? "libs/engine/generator/voxelBuilding/placeable/" : lifeSheet(`life_veh_${b.id}`)?.source ?? ""),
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
  const text = item.kind === "layers"
    ? [
      h("p", null, "Not a voxel model: a building that grows by layers, drawn with pictures (walls, corners, roofs). It cannot be edited here."),
      h("p", { class: "hint" }, "Iso game keeps its own frozen copy (iso-config/v1): a change made in Building Config is for the new worlds, it does not reach Iso game."),
      appLink(`/building-config/#${item.config}`, "Open in Building Config ↗"),
    ]
    : [
      h("p", null, "Not a voxel model of this app: Iso game 2 draws it by code, then bakes the sheet shown. It cannot be edited here."),
      h("p", null, "Drawn by:"),
      h("code", null, item.source),
      h("p", null, "Baked by:"),
      h("code", null, "apps/game-3d/tools/isoLife/bake.ts"),
      h("a", { href: managerHref(`life/${item.group}.png`), target: "_blank" }, "Its sheet in the Asset Manager ↗"),
    ];
  return h("div", { class: "vb-sec" }, h("h2", null, item.label), gameBadges(item.games), ...text);
}
