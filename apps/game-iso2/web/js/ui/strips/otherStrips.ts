/// <reference lib="dom" />
/** The strip of the settings ("view"): the camera, the effects, the game menu. */
import { icon, type IconName } from "../icons.ts";
import type { StripDef } from "../shell/strip.ts";
import { card } from "./card.ts";

export const viewStrip = (help: () => void): StripDef => ({
  id: "view",
  stamp: ({ shell }) => shell.effects?.on(),
  body: ({ shell }) => {
    const one = (id: string, name: IconName, label: string, press?: () => void) => press ? card({ id, name: label, picture: icon(name), press }) : null;
    return [
      one("near", "plus", "Plus près", shell.zoom && (() => shell.zoom!(1))),
      one("far", "minus", "Plus loin", shell.zoom && (() => shell.zoom!(-1))),
      shell.effects ? card({ id: "effects", name: "Beaux effets", picture: icon("effects"), on: shell.effects.on(), under: shell.effects.on() ? "Allumés" : "Éteints", press: shell.effects.toggle }) : null,
      one("menu", "pause", "Pause", shell.menu),
      one("options", "gear", "Options", shell.options),
      one("help", "help", "Touches", help),
      one("create", "create", "Créer", shell.create),
    ].filter((x): x is HTMLElement => !!x);
  },
});
