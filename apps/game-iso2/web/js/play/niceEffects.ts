/// <reference lib="dom" />
/**
 * The player's choice of the beautiful effects: on or off, how strong, kept beside the other settings of this game only
 * (its own prefix). The drawing worker applies it; it says when the card cannot, or when it made them lighter.
 */
import type { EffectsStrength, SceneEffects, SceneToPage } from "../../../../../iso-game/protocol/sceneMessages.ts";
import type { SettingsStore } from "../../../../../libs/web/gameUi/settings.ts";
import { h } from "../../../../../libs/web/dom.ts";

export const EFFECTS_KEY = "zeoiso-effets";
/** The key that switches them, as the keyboard says it. It gives way to an action the player put on it. */
export const SWITCH_KEY = "KeyI";
export const SWITCH_NAME = "I";
export const EFFECTS_LABEL = "Beaux effets";
export const DEFAULT_EFFECTS: Readonly<SceneEffects> = { on: true, strength: "normal" };

const STRENGTHS: [EffectsStrength, string][] = [["light", "Léger"], ["normal", "Normal"], ["strong", "Fort"]];

/** What was kept; anything broken takes its first value again. */
export function readEffects(store: Pick<SettingsStore, "getItem">): SceneEffects {
  try {
    const raw = JSON.parse(store.getItem(EFFECTS_KEY) ?? "{}");
    return {
      on: typeof raw?.on === "boolean" ? raw.on : DEFAULT_EFFECTS.on,
      strength: STRENGTHS.some(([s]) => s === raw?.strength) ? raw.strength : DEFAULT_EFFECTS.strength,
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
  private note: HTMLElement | null = null;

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
    if (this.note) this.note.textContent = effectsNote(this.wanted, this.state);
    this.onChange();
  }

  /** The rows of the window "Paramètres". */
  rows(): HTMLElement[] {
    const seg = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": EFFECTS_LABEL } });
    const one = (label: string, on: boolean, press: () => void) =>
      h("button", { type: "button", class: `zm-btn small${on ? " on" : ""}`, attrs: { "aria-pressed": String(on) }, onclick: () => (press(), draw()) }, label);
    const draw = () => seg.replaceChildren(
      one("Éteints", !this.wanted.on, () => this.set({ on: false })),
      ...STRENGTHS.map(([id, label]) => one(label, this.wanted.on && this.wanted.strength === id, () => this.set({ on: true, strength: id }))),
    );
    draw();
    this.note = h("p", { class: "zs-note" }, effectsNote(this.wanted, this.state));
    return [h("div", { class: "zs-row" }, h("label", {}, EFFECTS_LABEL), seg, this.note)];
  }
}
