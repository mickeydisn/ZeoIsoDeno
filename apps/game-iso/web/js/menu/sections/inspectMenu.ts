/** The "look" tab: what the tile under the mouse holds (filled by screen/handler/handler-tiles.ts). */
import type { MenuTab } from "../head/types.ts";

function mountInfo(container: HTMLElement): void {
  container.innerHTML = `<div id="infoCell"><div class="inspect-empty">Hover over the map to see cell info...</div></div>`;
}

export const inspectMenuTab = (): MenuTab => ({
  id: "inspect",
  icon: "👀",
  label: "Look",
  params: [{ id: "inspectInfo", type: "div", mount: mountInfo }],
});
