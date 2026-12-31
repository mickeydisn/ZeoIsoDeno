/// <reference lib="dom" />
/** The tab of the town totem: the town, moving it, taking it down (a second click says yes). */
import { removalWarning } from "@iso-engine/game/sites/move.ts";
import { button, note, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Ui, Win } from "../parts/win.ts";

/** "Supprimer" was clicked once, in this opening of the window. */
const asked = new WeakSet<Ui>();

export function totemTab(v: Win, openTown: () => void): (HTMLElement | null)[] {
  const { s, rules, p, def, ui } = v, removing = asked.has(ui);
  const ask = (on: boolean) => (on ? asked.add(ui) : asked.delete(ui), v.redraw());
  const remove = () => {
    if (!removing) return ask(true);
    v.close();
    v.on.remove?.(p.id);
  };
  // the small totem of the start has a larger square once it is set down again
  const small = p.cells.length < 25;
  return [
    row(button({ text: "Ouvrir la ville", kind: "go", data: { k: "town" }, press: openTown })),
    row(
      def.movable ? button({ text: "Déplacer le totem", data: { k: "move" }, press: () => (v.close(), v.on.move?.(p.id)) }) : null,
      def.removable ? button({ text: removing ? "Confirmer la suppression" : "Supprimer le totem", kind: "no", data: { k: "remove" }, press: remove }) : null,
      removing ? button({ text: "Garder", data: { k: "keep" }, press: () => ask(false) }) : null),
    removing ? note(removalWarning(s, rules, p) ?? "", "bad") : small && def.movable ? note("Déplace-le pour avoir la grande place.") : null,
  ];
}
