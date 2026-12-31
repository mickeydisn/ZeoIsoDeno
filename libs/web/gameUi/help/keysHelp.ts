/// <reference lib="dom" />
/** The list of the gestures and keys, grouped as in Paramètres > Touches (menus/settingsWindow.ts). */
import { h } from "../../dom.ts";
import { ACTIONS, KEY_GROUPS, keyName } from "../games/settings.ts";
import { facts, stack, title } from "../kit/pieces.ts";

const MOUSE: [string, string][] = [["Récolter, bâtir, poser", "Clic tenu"], ["Retirer", "Clic droit"], ["Zoom", "Molette"], ["Fermer, pause", "Échap"]];

/** `page`: the keys of one page alone, as [key, what it does]. */
export function keysHelp(page: [string, string][] = []): HTMLElement {
  const groups: [string, [string, string][]][] = [
    ["Souris et Échap", MOUSE],
    ...KEY_GROUPS.map((g): [string, [string, string][]] => [g, ACTIONS.filter((a) => a.group === g).map((a) => [a.label, keyName(a.id)])]),
    ["Aussi", page.map(([key, what]): [string, string] => [what, key])],
  ];
  return stack(...groups.filter(([, list]) => list.length).flatMap(([name, list]) => [title(name), facts(list.map(([what, key]) => [what, h("kbd", {}, key)]))]));
}
