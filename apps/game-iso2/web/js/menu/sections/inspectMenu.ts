/** The "look" tab: what the tile under the mouse holds (filled by screen/handler/handlerTiles.ts). */
import type { MenuTab } from "../head/types.ts";

function mountInfo(container: HTMLElement): void {
  container.innerHTML = `<div id="infoCell"><div class="inspect-empty">Passe sur la carte pour voir ce que contient une case.</div></div>`;
}

export const inspectMenuTab = (): MenuTab => ({
  id: "inspect",
  icon: { svg: "search" },
  label: "Regarder",
  params: [{ id: "inspectInfo", type: "div", mount: mountInfo }],
});
