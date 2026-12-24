/// <reference lib="dom" />
/** "Map generator", beside the map: which map the save was made with, and the way to it. */
import { h } from "../../../../libs/web/dom.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import { mapHref, type SaveMap } from "../world/mapLink.ts";

export function renderMapSection(root: HTMLElement, map: SaveMap | null, configs: Record<string, unknown>): void {
  if (!map) return root.replaceChildren();
  const href = mapHref(map, configs);
  const rows: [string, string | undefined][] = [["Config", map.config ?? "its own"], ["Land", map.code], ["Seed", map.seed]];
  const why = map.config ? `The config "${map.config}" is not in the generator any more.` : "This world carries its own map, not one of the generator's.";
  root.replaceChildren(
    h("section", { class: "map-section" },
      h("h2", null, "Map generator"),
      h("dl", null, ...rows.filter(([, v]) => v).flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v!)])),
      href ? h("a", { class: "btn", href: appHref(href), target: "_blank" }, "Open this map ↗") : h("p", null, why)),
  );
}
