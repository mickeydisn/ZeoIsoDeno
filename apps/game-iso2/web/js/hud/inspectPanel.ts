/** The card of what was tapped with no tool: a citizen, or a building with its actions. */
import type { Inspected } from "@iso-game/protocol/index.ts";
import { el } from "../menu/head/dom.ts";

export type InspectActions = {
  /** Choose this building config and the place tool. */
  buildSame: (config: string) => void;
  goTo: (x: number, y: number) => void;
};

export function closeInspect(): void {
  document.getElementById("inspectPanel")?.remove();
}

export function showInspected(found: Inspected, actions: InspectActions): void {
  closeInspect();
  const button = (text: string, title: string, onClick: () => void, extra = "") => {
    const b = el("button", { class: `dlg-btn ${extra}`, title }, text);
    b.addEventListener("click", onClick);
    return b;
  };
  const lines = found.kind === "citizen"
    ? [el("h3", {}, `🧍 ${found.name}`), el("div", {}, `Now: ${found.activity}`), el("div", {}, `Tile (${found.x}, ${found.y})`)]
    : [el("h3", {}, `🏠 ${found.config}`), el("div", {}, `${found.tiles} tiles`), el("div", {}, `Tile (${found.x}, ${found.y})`)];
  const row = el("div", { class: "hud-row" });
  if (found.kind === "building") {
    row.appendChild(button("Build the same", "Place another building like this one", () => {
      closeInspect();
      actions.buildSame(found.config);
    }, "is-primary"));
  }
  row.append(
    button("Go there", "Move the player to this tile", () => actions.goTo(found.x, found.y)),
    button("Close", "Close this card", closeInspect),
  );
  document.body.appendChild(el("div", { id: "inspectPanel", class: "hud-card" }, ...lines, row));
}
