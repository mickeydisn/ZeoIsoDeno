/// <reference lib="dom" />
/**
 * The player's choice of the beautiful effects: on or off, how strong, kept beside the other settings of this game only
 * (its own prefix). The drawing worker applies it; it says when the card cannot, or when it made them lighter.
 */
import type { EffectsStrength, SceneEffects, SceneToPage } from "../../../../../../iso-game/protocol/sceneMessages.ts";
import type { SettingsStore } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { segment, setSwitch, setting, switcher } from "../../../../../../libs/web/gameUi/menus/pieces.ts";

export const EFFECTS_KEY = "zeoiso-effets";
/** The key that switches them, as the keyboard says it. It gives way to an action the player put on it. */
export const SWITCH_KEY = "KeyI";
export const SWITCH_NAME = "I";
export const EFFECTS_LABEL = "Beaux effets";

/** The parts one may switch off alone: their name in SceneEffects, their label, their sentence. */
type Part = Exclude<keyof SceneEffects, "on" | "strength">;
export const PARTS: readonly [Part, label: string, note: string][] = [
  ["sunShadows", "Ombres du soleil", "Elles s'allongent matin et soir. À couper si le jeu ralentit."],
  ["cloudShadows", "Ombres des nuages", "De grandes ombres douces passent sur le pays en plein jour."],
  ["liveGrass", "Herbe vivante", "Elle bouge avec le vent et garde un moment la trace des pas."],
  ["treeWind", "Vent dans les arbres", "Les feuillages suivent les mêmes rafales que l'herbe."],
  ["morningMist", "Brume du matin", "Dans les creux et sur l'eau, jusqu'à ce que le soleil monte."],
  ["flowers", "Fleurs et papillons", "Dans les prés, surtout au printemps et en été."],
  ["stepsStir", "Surprises dans l'herbe", "En marchant, des pétales, un papillon ou des lucioles s'envolent parfois."],
  ["fireflies", "Lucioles", "Les nuits de printemps et d'été, près des arbres et de l'eau."],
  ["hotAir", "Air chaud", "L'image tremble un peu au-dessus des feux et des cheminées."],
  ["wetGround", "Sol mouillé", "Des flaques quand il pleut, qui sèchent ensuite."],
];
export const DEFAULT_EFFECTS: Readonly<SceneEffects> = { on: true, strength: "normal", ...Object.fromEntries(PARTS.map(([id]) => [id, true])) };

/** The one choice on top of the window; "custom" shows the switches. */
export const LOOK_LABEL = "Beauté de l'image";
type Level = "light" | "normal" | "fine" | "custom";
const LEVELS: [Level, string, Partial<SceneEffects> | null][] = [
  ["light", "Légère", { on: false }],
  ["normal", "Normale", DEFAULT_EFFECTS],
  ["fine", "Belle", { ...DEFAULT_EFFECTS, strength: "strong" }],
  ["custom", "À la carte", null],
];

/** The level these switches are; "custom": none of the three. */
export function levelOf(w: SceneEffects): Level {
  if (!w.on) return "light";
  const found = LEVELS.find(([id, , set]) => id !== "light" && set && set.strength === w.strength && PARTS.every(([part]) => w[part] !== false));
  return found ? found[0] : "custom";
}

const STRENGTHS: [EffectsStrength, string][] = [["light", "Léger"], ["normal", "Normal"], ["strong", "Fort"]];

/** What was kept; anything broken takes its first value again. */
export function readEffects(store: Pick<SettingsStore, "getItem">): SceneEffects {
  try {
    const raw = JSON.parse(store.getItem(EFFECTS_KEY) ?? "{}");
    return {
      on: typeof raw?.on === "boolean" ? raw.on : DEFAULT_EFFECTS.on,
      strength: STRENGTHS.some(([s]) => s === raw?.strength) ? raw.strength : DEFAULT_EFFECTS.strength,
      ...Object.fromEntries(PARTS.map(([id]) => [id, typeof raw?.[id] === "boolean" ? raw[id] : DEFAULT_EFFECTS[id]])),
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

export class NiceEffects {
  private wanted: SceneEffects;
  private state: SceneToPage["effects"] | null = null;
  /** Told of each change of the choice. */
  onChange: () => void = () => {};
  /** The switches one by one are shown. */
  private unfolded = false;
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

  /** The rows of the window "Paramètres": the level, then under "À la carte" the switch, the strength and the parts. */
  rows(): HTMLElement[] {
    const note = h("small");
    const power = switcher(EFFECTS_LABEL, this.on, (on) => this.set({ on }));
    const strength = segment("Force des effets",
      () => STRENGTHS.map(([id, label]) => ({ id, label, off: !this.on && "Les effets sont éteints" })),
      () => this.on ? this.wanted.strength : null,
      (id) => this.set({ on: true, strength: id }));
    const parts = PARTS.map(([id, label, note]) => {
      const button = switcher(label, this.wanted[id] !== false, (on) => this.set({ [id]: on }));
      return { id, button, row: setting(label, note, button) };
    });
    const rowStrength = setting("Force", "", strength.el);
    const each = h("div", { class: "ui-stack" });
    const level = segment(LOOK_LABEL, () => LEVELS.map(([id, label]) => ({ id, label })),
      () => this.unfolded ? "custom" : levelOf({ ...this.wanted, on: this.on }),
      (id) => {
        const set = LEVELS.find((l) => l[0] === id)![2];
        this.unfolded = !set && !this.unfolded;
        if (set) this.set(set);
        else this.paint();
      });
    this.paint = () => {
      const on = this.on;
      note.textContent = effectsNote(this.wanted, this.state);
      setSwitch(power, on);
      for (const { id, button, row } of parts) {
        setSwitch(button, this.wanted[id] !== false);
        button.disabled = !on;
        row.classList.toggle("off", !on);
      }
      rowStrength.classList.toggle("off", !on);
      strength.draw();
      each.hidden = !this.unfolded;
      level.draw();
    };
    each.append(setting(EFFECTS_LABEL, "", power), rowStrength, ...parts.map((p) => p.row));
    this.paint();
    return [setting(LOOK_LABEL, note, level.el), each];
  }
}
