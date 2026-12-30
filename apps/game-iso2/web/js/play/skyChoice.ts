/// <reference lib="dom" />
/**
 * The light of the picture: the game's clock (normal), or a day, a dusk or a night forced on the picture only.
 * The game's time, rules, inhabitants, sounds and save stay as they are (sound takes `nightAt` of the real hour).
 */
import type { SettingsStore } from "../../../../../libs/web/gameUi/settings.ts";
import { h } from "../../../../../libs/web/dom.ts";

export const SKY_KEY = "zeoiso-lumiere";
export const SKY_LABEL = "Lumière du jour";

export type Sky = "normal" | "day" | "dusk" | "night";

/** The hour of the light (clock.ts `lightHour`) forced for each choice; `undefined`: the game's clock. */
export const SKIES: { id: Sky; name: string; hour?: number; says: string }[] = [
  { id: "normal", name: "Normal", says: "La lumière suit l'horloge de la partie." },
  { id: "day", name: "Jour", hour: 13, says: "Plein jour, sans nuit." },
  { id: "dusk", name: "Crépuscule", hour: 19.4, says: "Le soir, la lumière rose et la nuit à moitié venue." },
  { id: "night", name: "Nuit", hour: 0, says: "Nuit profonde." },
];

/** A missing, broken or unknown value means normal. */
export function skyOf(text: string | null): Sky {
  return SKIES.find((s) => s.id === text)?.id ?? "normal";
}

/** The hour the picture is lit at: the forced one, else the game's own hour. */
export function skyHour(sky: Sky, hour: number): number {
  return SKIES.find((s) => s.id === sky)?.hour ?? hour;
}

export class SkyChoice {
  /** The one drawn now. */
  now: Sky;

  /** `apply`: gives the picture its new light at once. */
  constructor(private store: SettingsStore, private apply: (s: Sky) => void) {
    try {
      this.now = skyOf(store.getItem(SKY_KEY));
    } catch {
      this.now = "normal";
    }
  }

  /** Keeps the choice and lights the picture with it; else a sentence saying why not. */
  choose(s: Sky): string {
    if (s === this.now) return "";
    try {
      this.store.setItem(SKY_KEY, s);
    } catch (e) {
      console.warn("Lumière: the choice was not kept", e);
      return "Le choix n'a pas pu être gardé dans le navigateur.";
    }
    this.now = s;
    this.apply(s);
    return "";
  }

  /** The rows of the window "Paramètres". */
  rows(): HTMLElement[] {
    const note = h("p", { class: "zs-note" }, SKIES.find((s) => s.id === this.now)!.says);
    const buttons: HTMLButtonElement[] = [];
    const one = (s: { id: Sky; name: string; says: string }) => {
      const btn = h("button", {
        type: "button",
        class: `zm-btn small${s.id === this.now ? " on" : ""}`,
        title: s.says,
        attrs: { "aria-pressed": String(s.id === this.now) },
        onclick: () => {
          const failed = this.choose(s.id);
          note.textContent = failed || s.says;
          buttons.forEach((b, i) => {
            const on = SKIES[i].id === this.now;
            b.classList.toggle("on", on);
            b.setAttribute("aria-pressed", String(on));
          });
        },
      }, s.name) as HTMLButtonElement;
      buttons.push(btn);
      return btn;
    };
    const seg = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": SKY_LABEL } }, ...SKIES.map(one));
    return [h("div", { class: "zs-row" }, h("label", {}, SKY_LABEL), seg, note)];
  }
}
