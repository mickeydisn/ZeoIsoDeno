/// <reference lib="dom" />
/** The window "Lancement": the stages of the launch pad, the button (confirmed in the game) and the countdown. */
import { h } from "../../dom.ts";
import { launchMissing } from "@iso-engine/game/ending.ts";
import type { WindowDef } from "../dock/windows.ts";
import { launchLines, padBuilt } from "./launchData.ts";

let asking = false;

export const launchWindow: WindowDef = {
  id: "launch",
  label: "Lancement",
  icon: "🚀",
  visible: ({ state, rules }) => !!rules.launch && (padBuilt(state, rules) || !!state.launch || !!state.ended),
  stamp: ({ state, rules }) => [asking, Math.floor(state.launch?.t ?? -1), !!state.ended, launchLines(state, rules).map((l) => l.have)],
  body({ state, rules, act }, again) {
    const lines = launchLines(state, rules);
    const ready = !launchMissing(state, rules).length && padBuilt(state, rules);
    if (state.ended) return [h("p", {}, "La capsule est partie. La vie du village continue.")];
    if (state.launch) return [h("p", { class: "ln-count" }, `Décollage dans ${Math.max(0, Math.ceil(rules.launch!.seconds - state.launch.t))} s`)];
    const button = (label: string, cls: string, on: () => void, off = false) => h("button", { type: "button", class: cls, disabled: off, onclick: () => (on(), again()) }, label);
    return [
      h("h3", {}, "1. Le pas de tir"),
      h("p", {}, padBuilt(state, rules) ? "● Construit." : "■ À construire."),
      h("h3", {}, "2. Le chargement (à déposer dans le pas de tir)"),
      ...lines.map((l) => h("div", { class: "dk-row" }, h("span", { class: "grow" }, `${l.have >= l.need ? "●" : "■"} ${l.name} : ${l.have} / ${l.need}`), l.have >= l.need ? null : h("span", { class: "dk-muted" }, `Où : ${l.source}`))),
      h("h3", {}, "3. Le départ"),
      asking
        ? h("div", { class: "dk-row" }, h("span", { class: "grow" }, "Lancer maintenant ? Le chargement partira avec la capsule."),
          button("Oui, lancer", "ln-yes", () => (asking = false, act({ type: "launch" }))),
          button("Pas encore", "ln-no", () => (asking = false)))
        : button("Lancer la capsule", "ln-go", () => (asking = true), !ready),
    ];
  },
};
