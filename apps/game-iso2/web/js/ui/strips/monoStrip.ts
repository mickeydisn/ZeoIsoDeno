/// <reference lib="dom" />
/** The bar of the monorail tool: the level of the line and its price, how it is drawn, the signals, the depot and the trains. It asks; the page does. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { MonoLevel } from "@iso-engine/game/mono/types.ts";
import type { MonoUse } from "../../../../../../libs/web/gameUi/play/monoTool.ts";
import { icon, type IconName } from "../icons.ts";
import type { StripDef } from "../shell/strip.ts";
import { card, missing, price } from "./card.ts";
import { group, op, said } from "./toolStrips.ts";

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
  stamp: ({ s, shell }) => [s.unlocks.length, s.inventory.slots, shell.mono?.(), said(shell.monoWays?.()), said(shell.edits?.())],
  body: ({ s, rules, shell }, again) => {
    const set = rules.settings.mono, now = shell.mono?.();
    if (!set || !now) return [];
    const levels = LEVELS.map(([level, name, pic, what]) => {
      const cost = level === "ground" ? set.ground : level === "high" ? set.raised : null;
      const lacks = cost ? missing(s, rules, cost) : "";
      return card({ id: level, name, picture: icon(pic), under: cost ? price(s, rules, cost) : "Au mieux", poor: !!lacks, title: lacks ? `${name}, prix d'une case. ${lacks}` : what, on: now.level === level, press: () => (shell.pickMono?.({ level, use: "track" }), again()) });
    });
    const signals = SIGNALS.map(([use, name, pic, what]) =>
      card({ id: use, name, picture: icon(pic), ...(use === "remove" ? {} : { under: price(s, rules, set.signal) }), title: what, on: now.on && now.use === use, press: () => (shell.pickMono?.({ use }), again()) })
    );
    return [
      group("level", "Voie", h("div", { class: "i2-bline" }, ...levels)),
      group("draw", "Tracer", h("div", { class: "i2-ops" }, ...(shell.monoWays?.() ?? []).map((b) => op(b, again)))),
      group("signals", "Feux", h("div", { class: "i2-bline" }, ...signals), h("small", { class: "i2-note" }, "Glisse le long d'une voie pour en poser plusieurs.")),
      group("edit", "Modifier", h("div", { class: "i2-ops edit" }, ...(shell.edits?.() ?? []).filter((b) => b.id !== "copy").map((b) => op(b, again)))),
      group("stations", "Gares", h("small", { class: "i2-note" }, "Les gares se posent depuis un quartier : stockage, mine, récolte, ferme ou atelier. Les trains se règlent dans leur dépôt.")),
      group("trains", "Trains", h("div", { class: "i2-bline" },
        card({ id: "depot", name: "Dépôt", picture: icon("depot"), under: price(s, rules, set.depot), poor: !!missing(s, rules, set.depot), title: missing(s, rules, set.depot) || "Les trains s'y construisent et y dorment. Il se pose hors des quartiers.", press: () => (shell.pickDepot?.(), again()) }),
        card({ id: "trains", name: "Mes trains", picture: icon("train"), title: "Où sont tes trains, et leurs lignes.", press: () => shell.openTrains?.() }),
      )),
    ];
  },
};
