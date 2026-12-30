/// <reference lib="dom" />
/** The bar of the monorail tool: the level of the line and its price, how it is drawn, the signals, the depot, the lines on the map. It asks; the page does. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { MonoLevel } from "@iso-engine/game/mono/types.ts";
import type { Stack } from "@iso-engine/game/types.ts";
import type { MonoUse } from "../../../../../../libs/web/gameUi/play/tools/monoTool.ts";
import { missing, price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon, type IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import type { StripDef } from "../shell/strip.ts";
import { group, handButtons, line, saidBy } from "./pieces.ts";

const LEVELS: [MonoLevel, string, IconName, string][] = [
  ["auto", "Auto", "train", "En ville, la voie passe au-dessus des rues ; dehors, elle court au sol."],
  ["ground", "Au sol", "line", "Tu poses la voie au sol."],
  ["high", "En hauteur", "bridge", "Tu poses la voie sur ses piliers, ou sur ses poteaux au-dessus des rues."],
];

const SIGNALS: [Exclude<MonoUse, "track">, string, IconName, string][] = [
  ["block", "Feu de section", "signal_block", "Le train attend que toute la section derrière le feu soit vide."],
  ["path", "Feu de trajet", "signal_path", "Le train attend que son trajet soit libre : plusieurs trains peuvent partager la section."],
  ["remove", "Retirer un feu", "erase", "Clique sur un feu pour le retirer."],
];

export const monoStrip: StripDef = {
  id: "mono",
  stamp: ({ s, shell, trains }) => [trains?.open, trains?.show, s.unlocks.length, s.inventory.slots, shell.mono?.(), saidBy(shell.monoWays?.()), saidBy(shell.edits?.())],
  body: ({ s, rules, shell, trains }, again) => {
    const set = rules.settings.mono, now = shell.mono?.();
    if (!set || !now) return [];
    // every pick folds the panel of the trains away
    const pick = (f?: () => void) => () => (trains?.fold(), f?.(), again());
    const card = (id: string, name: string, pic: IconName, cost: Stack[] | null, about: string, press: () => void, on?: boolean, note?: string) =>
      tile({ name, picture: icon(pic), note, cost: cost && price(rules, cost, { s }), title: (cost && missing(s, rules, cost)) || about, data: { card: id }, on, press });
    const levels = LEVELS.map(([level, name, pic, what]) => {
      const cost = level === "ground" ? set.ground : level === "high" ? set.raised : null;
      return card(level, name, pic, cost, what, pick(() => shell.pickMono?.({ level, use: "track" })), now.level === level, cost ? undefined : "Au mieux");
    });
    const signals = SIGNALS.map(([use, name, pic, what]) =>
      card(use, name, pic, use === "remove" ? null : set.signal, what, pick(() => shell.pickMono?.({ use })), now.on && now.use === use));
    return [
      group("level", "Voie", [line(...levels)]),
      group("draw", "Tracer", [handButtons((shell.monoWays?.() ?? []).map((b) => ({ ...b, press: () => (trains?.fold(), b.press()) })), again)]),
      group("signals", "Feux", [line(...signals), h("small", { class: "strip-note" }, "Glisse le long d'une voie pour en poser plusieurs.")]),
      group("edit", "Modifier", [handButtons((shell.edits?.() ?? []).filter((b) => b.id !== "copy"), again)]),
      group("stations", "Gares", [h("small", { class: "strip-note" }, "Les gares se posent depuis un quartier : stockage, mine, récolte, ferme ou atelier. Les trains se règlent avec « Trajets ».")]),
      group("trains", "Trains", [
        line(
          card("depot", "Dépôt", "depot", set.depot, "Les trains s'y construisent et y dorment. Il se pose hors des quartiers.", pick(() => shell.pickDepot?.())),
          card("trains", "Trajets", "train", null, "Tes trajets et tes trains.", () => (trains?.openPanel(), again()), trains?.open),
        ),
        button({ text: "Voir les trajets", mini: true, on: !!trains?.show, data: { part: "show" }, press: () => (trains?.toggleShow(), again()) }),
      ]),
    ];
  },
};
