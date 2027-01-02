/// <reference lib="dom" />
/** The window "Lancement": the stages of the launch pad, the button (confirmed in the game) and the countdown. */
import { h } from "../../dom.ts";
import { launchMissing } from "@iso-engine/game/goals/ending.ts";
import type { WindowDef } from "../dock/windows.ts";
import { pixelText } from "../kit/pixelText.ts";
import { bar, button, note, say, title } from "../kit/pieces.ts";
import { launchLines, padBuilt, placeFor } from "./launchData.ts";

let asking = false;

export const launchWindow: WindowDef = {
  id: "launch",
  label: "Lancement",
  visible: ({ state, rules }) => !!rules.launch && (padBuilt(state, rules) || !!state.launch || !!state.ended),
  stamp: ({ state, rules }) => [asking, state.placed.length, state.unlocks.length, Math.floor(state.launch?.t ?? -1), !!state.ended, launchLines(state, rules).map((l) => l.have)],
  body({ state, rules, act, look, build }, again) {
    const lines = launchLines(state, rules);
    const ready = !launchMissing(state, rules).length && padBuilt(state, rules);
    if (state.ended) return [note("La capsule est partie. La vie du village continue.", "ok")];
    if (state.launch) return [h("div", { class: "launch-count" }, pixelText(`Décollage dans ${Math.max(0, Math.ceil(rules.launch!.seconds - state.launch.t))} s`))];
    /** "Voir" the building that makes it, else "Bâtir" it. */
    const goThere = (item: string) => {
      const to = placeFor(state, rules, item);
      if (!to) return null;
      if ("see" in to) return button({ text: "Voir", mini: true, data: { do: `see-${item}` }, press: () => look(to.see.x, to.see.y) });
      return build ? button({ text: "Bâtir", mini: true, data: { do: `build-${item}` }, press: () => build(to.build) }) : null;
    };
    const press = (on: () => void) => () => (on(), again());
    return [
      title("1. Le pas de tir"),
      note(padBuilt(state, rules) ? "Construit." : "À construire.", padBuilt(state, rules) ? "ok" : "gold"),
      title("2. Le chargement (à déposer dans le pas de tir)"),
      ...lines.map((l) => say([h("b", {}, l.name), bar(l.need ? l.have / l.need : 1, l.name, l.have >= l.need ? "ok" : "gold")], l.have >= l.need ? "" : `Où : ${l.source}`, {
        actions: [h("b", { class: l.have >= l.need ? "ok" : "" }, `${l.have} / ${l.need}`), l.have < l.need ? goThere(l.id) : null],
      })),
      title("3. Le départ"),
      asking
        ? say("Lancer maintenant ?", "Le chargement partira avec la capsule.", { actions: [
          button({ text: "Oui, lancer", kind: "go", data: { do: "launch" }, press: press(() => (asking = false, act({ type: "launch" }))) }),
          button({ text: "Pas encore", data: { do: "keep" }, press: press(() => (asking = false)) }),
        ] })
        : button({ text: "Lancer la capsule", icon: "rocket", kind: "go", off: !ready && "le pas de tir n'est pas prêt", data: { do: "ask-launch" }, press: press(() => (asking = true)) }),
    ];
  },
};
