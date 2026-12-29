/// <reference lib="dom" />
/**
 * The player's choice of the beautiful effects: on or off, how strong, kept beside the other settings of this game only
 * (its own prefix). The drawing worker applies it; it says when the card cannot, or when it made them lighter.
 */
import type { EffectsStrength, SceneEffects, SceneToPage } from "../../../../../iso-game/protocol/sceneMessages.ts";
import type { SettingsStore } from "../../../../../libs/web/gameUi/settings.ts";
import { h } from "../../../../../libs/web/dom.ts";
import { onOffSwitch, setOnOff } from "../../../../../libs/web/gameUi/menus/onOffSwitch.ts";

export const EFFECTS_KEY = "zeoiso-effets";
/** The key that switches them, as the keyboard says it. It gives way to an action the player put on it. */
export const SWITCH_KEY = "KeyI";
export const SWITCH_NAME = "I";
export const EFFECTS_LABEL = "Beaux effets";
export const SUN_LABEL = "Ombres du soleil";
export const GRASS_LABEL = "Herbe vivante";
export const DEFAULT_EFFECTS: Readonly<SceneEffects> = { on: true, strength: "normal", sunShadows: true, liveGrass: true };

const STRENGTHS: [EffectsStrength, string][] = [["light", "Léger"], ["normal", "Normal"], ["strong", "Fort"]];

/** What was kept; anything broken takes its first value again. */
export function readEffects(store: Pick<SettingsStore, "getItem">): SceneEffects {
  try {
    const raw = JSON.parse(store.getItem(EFFECTS_KEY) ?? "{}");
    return {
      on: typeof raw?.on === "boolean" ? raw.on : DEFAULT_EFFECTS.on,
      strength: STRENGTHS.some(([s]) => s === raw?.strength) ? raw.strength : DEFAULT_EFFECTS.strength,
      sunShadows: typeof raw?.sunShadows === "boolean" ? raw.sunShadows : DEFAULT_EFFECTS.sunShadows,
      liveGrass: typeof raw?.liveGrass === "boolean" ? raw.liveGrass : DEFAULT_EFFECTS.liveGrass,
    };
  } catch {
    return { ...DEFAULT_EFFECTS };
  }
}

/** The sentence under the button, or "". */
export function effectsNote(wanted: SceneEffects, state: SceneToPage["effects"] | null): string {
  if (!wanted.on) return "Le jeu est dessiné simplement.";
  if (state?.refused) return "Ta carte graphique ne peut pas les montrer : ils restent éteints.";
  if (state && state.detail < 2) return "Ils sont allégés pour que le jeu reste fluide.";
  return "Couleurs selon l'heure, eau vivante, lumières, nuages.";
}

const GRASS_NOTE = "Elle bouge avec le vent et garde un moment la trace des pas.";
const SUN_NOTE = "Elles s'allongent matin et soir. À couper si le jeu ralentit.";

export class NiceEffects {
  private wanted: SceneEffects;
  private state: SceneToPage["effects"] | null = null;
  /** Told of each change of the choice. */
  onChange: () => void = () => {};
  /** Shows the choice on the rows of the window now open (set by rows()). */
  private paint: () => void = () => {};

  constructor(private store: SettingsStore, private send: (wanted: SceneEffects) => void) {
    this.wanted = readEffects(store);
    // off: the worker is not even told, and makes nothing
    if (this.wanted.on) send(this.wanted);
  }

  /** On the screen now. */
  get on(): boolean {
    return this.wanted.on && !this.state?.refused;
  }
  toggle(): void {
    this.set({ on: !this.on });
  }
  set(change: Partial<SceneEffects>): void {
    this.wanted = { ...this.wanted, ...change };
    this.state = null;
    try {
      this.store.setItem(EFFECTS_KEY, JSON.stringify(this.wanted));
    } catch (e) {
      console.warn("Effects: the choice was not kept", e);
    }
    this.send(this.wanted);
    this.changed();
  }
  reset(): void {
    this.set({ ...DEFAULT_EFFECTS });
  }
  /** What the worker says. */
  told(state: SceneToPage["effects"]): void {
    this.state = state;
    this.changed();
  }
  private changed(): void {
    this.paint();
    this.onChange();
  }

  /** The rows of the window "Paramètres": the switch, the strength, the parts one may switch off alone. */
  rows(): HTMLElement[] {
    const note = h("p", { class: "zs-note" });
    const power = onOffSwitch(EFFECTS_LABEL, this.on, (on) => this.set({ on }));
    const strength = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": "Force des effets" } },
      ...STRENGTHS.map(([id, label]) => h("button", {
        type: "button",
        class: "zm-btn small",
        attrs: { "aria-pressed": "false" },
        onclick: () => this.set({ on: true, strength: id }),
      }, label)));
    const sun = onOffSwitch(SUN_LABEL, this.wanted.sunShadows !== false, (sunShadows) => this.set({ sunShadows }));
    const grass = onOffSwitch(GRASS_LABEL, this.wanted.liveGrass !== false, (liveGrass) => this.set({ liveGrass }));
    const rowStrength = h("div", { class: "zs-row" }, h("label", {}, "Force"), strength);
    const rowSun = h("div", { class: "zs-row" }, h("label", {}, SUN_LABEL), sun, h("p", { class: "zs-note" }, SUN_NOTE));
    const rowGrass = h("div", { class: "zs-row" }, h("label", {}, GRASS_LABEL), grass, h("p", { class: "zs-note" }, GRASS_NOTE));
    const rowPower = h("div", { class: "zs-row" }, h("label", {}, EFFECTS_LABEL), power, note);
    this.paint = () => {
      const on = this.on;
      note.textContent = effectsNote(this.wanted, this.state);
      setOnOff(power, on);
      setOnOff(sun, this.wanted.sunShadows !== false);
      setOnOff(grass, this.wanted.liveGrass !== false);
      sun.disabled = grass.disabled = !on;
      for (const row of [rowSun, rowGrass]) row.classList.toggle("off", !on);
      rowStrength.classList.toggle("off", !on);
      strength.querySelectorAll("button").forEach((b, i) => {
        const picked = on && this.wanted.strength === STRENGTHS[i][0];
        b.disabled = !on;
        b.classList.toggle("on", picked);
        b.setAttribute("aria-pressed", String(picked));
      });
    };
    this.paint();
    return [rowPower, rowStrength, rowSun, rowGrass];
  }
}
