/// <reference lib="dom" />
/** The strip of the settings ("view"): the camera, the effects, the game menu. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button, kept } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { StripDef } from "../shell/strip.ts";
import { group } from "./pieces.ts";

export const viewStrip = (help: () => void): StripDef => ({
  id: "view",
  stamp: ({ shell }) => shell.effects?.on(),
  body: ({ shell }) => {
    const one = (id: string, icon: IconName, text: string, press?: () => void, on?: boolean) =>
      press && button({ icon, text, on, data: { card: id }, title: on === undefined ? text : `${text} : ${on ? "allumés" : "éteints"}`, press });
    const ops = (...list: (HTMLElement | undefined | null | false)[]) => h("div", { class: "strip-ops one" }, ...kept(list));
    return [
      group("view", "Vue", [ops(
        one("near", "plus", "Plus près", shell.zoom && (() => shell.zoom!(1))),
        one("far", "minus", "Plus loin", shell.zoom && (() => shell.zoom!(-1))),
        shell.effects && one("effects", "effects", "Beaux effets", shell.effects.toggle, shell.effects.on()),
      )]),
      group("game", "Jeu", [ops(
        one("menu", "pause", "Pause", shell.menu),
        one("options", "gear", "Options", shell.options),
        one("help", "help", "Touches", help),
        one("create", "create", "Créer", shell.create),
      )]),
    ];
  },
});
