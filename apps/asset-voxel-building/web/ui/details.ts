/// <reference lib="dom" />
/** The building shown: what it is and the rules that use it. */
import { appHref, askServer } from "../../../../libs/web/appNav.ts";
import { gameBadges } from "../../../../libs/web/gameFilter.ts";
import type { Item } from "../items.ts";
import { h } from "../../../../libs/web/dom.ts";
import type { VoxelBuildingApp } from "../app.ts";
import { seeIn, type SeeLink, thingLinks } from "../../../../libs/web/view/links.ts";
import type { RulesFiles } from "@iso-game/3d/singleBuildings.ts";

const ruleLink = (file: string, id: string, text: string) => appLink(`/game-rules/#${file}/${id}`, text);

function appLink(path: string, text: string): HTMLAnchorElement {
  const href = () => appHref(path);
  const a = h("a", { href: href(), target: "_blank" }, text);
  askServer().then(() => a.href = href());
  return a;
}

export function renderDetails(root: HTMLElement, app: VoxelBuildingApp): void {
  const item = app.item();
  if (item.kind !== "model") return root.replaceChildren(otherSection(item, app.rules));
  const b = app.building();
  root.replaceChildren(
    h("div", { class: "vb-sec" },
      h("h2", null, b.label),
      gameBadges(item.games),
      seeIn(b.rules.flatMap((r): SeeLink[] => isLone(app.rules, r.id) ? [["Le jeu, âge par âge", thingLinks.block(`lone.${r.id}`)]] : []).slice(0, 1)),
      h("p", { class: "help" }, `${b.group} · ${b.familyLabel} · ${b.w ? `${b.w} × ${b.h} tiles` : "small decor"}`),
    ),
    h("div", { class: "vb-sec", id: "rules" },
      h("h2", null, "Game rules"),
      ...b.rules.length
        ? b.rules.map((r) => h("div", { class: "vb-row" }, h("span", null, `${r.name}, age ${r.age}`), ruleLink(r.file, r.id, "Open rule ↗")))
        : [h("p", { class: "help" }, "No rule of the game uses this look.")],
    ),
  );
}

const builds = (rules: RulesFiles) => Object.values(rules).flatMap((f) => (f as { builds?: Built[] }).builds ?? []);
type Built = { id: string; hidden?: boolean; grows?: { config: string } };
/** A building the player places alone, out of the quarters: it has its sheet in "Le jeu, âge par âge". */
const isLone = (rules: RulesFiles, id: string) => {
  const all = builds(rules).filter((d) => d.id === id);
  return all.length > 0 && !/[.~]/.test(id) && all.every((d) => !d.grows && !d.hidden);
};

/** What is not a voxel model: what it is, and where it is made. Nothing is edited here. */
function otherSection(item: Exclude<Item, { kind: "model" }>, rules: RulesFiles): HTMLElement {
  const grown = item.kind === "wave" && builds(rules).some((d) => d.grows?.config === item.config);
  const text = item.kind === "code"
    ? [h("p", null, "No 3D model: Iso game 2 draws this one from the pictures shown.")]
    : [
      h("p", null, "A wave collapse building: it grows floor by floor, drawn with pictures (walls, corners, roofs)."),
      h("p", null, "Used by:"),
      h("ul", null, ...(item.uses.length ? item.uses : ["No game"]).map((u) => h("li", null, u))),
      grown ? seeIn([["Building Config", thingLinks.config(item.config)], ["Le jeu, âge par âge", thingLinks.quarter(item.config)]]) : "",
    ];
  return h("div", { class: "vb-sec" }, h("h2", null, item.label), gameBadges(item.games), ...text);
}
