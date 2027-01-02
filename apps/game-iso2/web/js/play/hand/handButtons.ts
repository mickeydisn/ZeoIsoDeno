/** The buttons this page adds to the bars, for what is in hand. */
import { say } from "../../../../../../libs/engine/game/rules.ts";
import { unlockOf } from "../../../../../../libs/engine/game/rules/lookup.ts";
import type { GameState, Rules } from "../../../../../../libs/engine/game/types.ts";
import type { Hand } from "../../../../../../libs/web/gameUi/play/tools/hand.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import type { HandButton } from "../../ui/types.ts";
import type { WaysTool } from "./waysTool.ts";

/** Why no high bridge can be made yet, or nothing. */
export const highRefused = (s: GameState, rules: Rules): string => {
  const needs = rules.settings.highBridge?.needs;
  return needs && !s.unlocks.includes(needs) ? say(rules, "bridge_high_needs", { need: unlockOf(rules, needs)?.name ?? needs }) : "";
};

const BEND_NAMES = { hand: "À la main", one: "Coude", other: "Autre coude" };

/** The floating settings: of a building only, the path and ground bars have theirs. */
export function handButtons(hand: Hand): HandButton[] {
  if (hand.tool?.kind !== "build") return [];
  return [
    { id: "rotate", icon: "rotate", label: "Tourner", key: "R", press: () => hand.rotate(false) },
    { id: "copy", icon: "copy", label: "Copier", on: hand.copying, press: () => void (hand.copying = !hand.copying) },
    { id: "undo", icon: "undo", label: "Annuler", key: "Ctrl Z", ...(hand.history.undoable ? {} : { off: "rien à annuler" }), press: () => hand.undo(false) },
    { id: "drop", icon: "close", label: "Ranger", press: () => hand.set(null) },
  ];
}

/** In the path bar: draw or erase, straight, the bend, and for water the bridges. */
export function wayButtons(trail: WaysTool, hand: Hand, s: GameState | undefined, rules: Rules | null, raise: (on: boolean) => void): HandButton[] {
  if (!s || !rules) return [];
  if (trail.wireOn) {
    const { wire } = trail;
    return [
      { id: "draw", icon: "path", label: "Tracer", on: !wire.erasing, press: () => void (wire.erasing = false) },
      { id: "erase", icon: "erase", label: "Effacer", key: "clic droit", on: wire.erasing, press: () => void (wire.erasing = true) },
    ];
  }
  const { highBridge: tall } = rules.settings, no = highRefused(s, rules);
  return [
    { id: "draw", icon: "path", label: "Tracer", on: !trail.erasing && !trail.upgrading, press: () => void (trail.erasing = trail.upgrading = false) },
    { id: "upgrade", icon: "raise", label: "Améliorer", on: trail.upgrading, press: () => trail.upgrade(s, rules) },
    { id: "erase", icon: "erase", label: "Effacer", key: "clic droit", on: trail.erasing, press: () => (trail.upgrading = false, void (trail.erasing = true)) },
    { id: "straight", icon: "line", label: "Tout droit", key: "Maj", on: hand.straight, press: () => void (trail.straight = hand.straight = !hand.straight) },
    // « Aplanir » lays two wide too: the button shows it, and takes both off
    ...(trail.canWiden(s) || trail.canFlatten(s) ? [{ id: "wide", icon: "wide" as const, label: "2 de large", on: trail.doubled(s), press: () => void (trail.doubled(s) ? trail.wide = trail.flatten = false : trail.wide = true) }] : []),
    ...(trail.canFlatten(s) ? [{ id: "flatten", icon: "flat" as const, label: "Aplanir le terrain", on: trail.flatten, press: () => void (trail.flatten = !trail.flatten) }] : []),
    { id: "bend", icon: "rotate", label: BEND_NAMES[trail.bend], key: keyName("tourner"), on: trail.bend !== "hand", press: () => trail.turn() },
    ...(tall && (!tall.needs || s.unlocks.includes(tall.needs)) ? [{ id: "high", icon: "bridge" as const, label: trail.high ? "Pont haut" : "Pont bas", key: "U", on: trail.high, ...(no ? { off: no } : {}), press: () => raise(!trail.high) }] : []),
  ];
}

/** In the monorail bar: draw, straight, erase, with the keys and words of the path bar. */
export function monoButtons(trail: WaysTool, hand: Hand, pick: () => void): HandButton[] {
  const { mono } = trail, drawing = trail.monoOn && mono.use === "track";
  const draw = (erasing: boolean) => (pick(), void (mono.erasing = erasing));
  return [
    { id: "draw", icon: "path", label: "Tracer", on: drawing && !mono.erasing, press: () => draw(false) },
    { id: "straight", icon: "line", label: "Tout droit", key: "Maj", on: hand.straight, press: () => void (trail.straight = hand.straight = !hand.straight) },
    { id: "erase", icon: "erase", label: "Effacer", key: "clic droit", on: drawing && mono.erasing, press: () => draw(true) },
  ];
}

/** In the path and ground bars: undo, redo, and for paths the pipette. */
export function editButtons(trail: WaysTool, hand: Hand): HandButton[] {
  return [
    { id: "undo", icon: "undo", label: "Annuler", key: "Ctrl Z", ...(hand.history.undoable ? {} : { off: "rien à annuler" }), press: () => hand.undo(false) },
    { id: "redo", icon: "redo", label: "Refaire", key: "Ctrl Y", ...(hand.history.redoable ? {} : { off: "rien à refaire" }), press: () => hand.undo(true) },
    ...(trail.ground.tool || trail.wireOn ? [] : [{ id: "copy", icon: "copy" as const, label: "Copier un chemin", key: keyName("pipette"), on: hand.copying, press: () => void (hand.copying = !hand.copying) }]),
  ];
}
