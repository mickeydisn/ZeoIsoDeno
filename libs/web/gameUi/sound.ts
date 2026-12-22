/// <reference lib="dom" />
/**
 * The game's sounds, all made in code with WebAudio (no audio file). The public door of `sound/`:
 * player.ts (what plays and when), engine.ts (WebAudio), effects.ts, steps.ts, ambience.ts,
 * theme.ts + scores.ts + arrange.ts + conductor.ts (the music), voices.ts (the instruments). The rendered sounds:
 * atelier/ (engine), render.ts, bank.ts + renderWorker.ts, samples.ts, scene.ts, catalog.ts (iso-config/game-sounds).
 */
import { Sound } from "./sound/player.ts";
import { webSynth } from "./sound/engine.ts";

export { MASTER_CEILING, MAX_SAME, MAX_SOUNDS, Sound } from "./sound/player.ts";
export { type Synth, webSynth } from "./sound/engine.ts";
export { newCauses, RECIPES, soundFor, type SoundName, type Tone, WORKSHOP_RANGE, workshopLoudness } from "./sound/effects.ts";
export { groundKind, StepMeter, type Ground } from "./sound/steps.ts";
export { type Place, type Weather } from "./sound/ambience.ts";
export { type MachineKind, machineKind } from "./sound/scene.ts";

/** The page's sounds: the menus set the volume, the game view plays. */
export const sound = new Sound(webSynth);

/** Unlocks on the first gesture, and makes every button of the page click. */
export function listenToPage(s: Sound = sound): void {
  const unlock = () => s.unlock();
  addEventListener("pointerdown", unlock, true);
  addEventListener("keydown", unlock, true);
  let hovered: Element | null = null;
  addEventListener("pointerover", (e) => {
    const button = (e.target as Element | null)?.closest?.("button") ?? null;
    if (button && button !== hovered) s.play("hover");
    hovered = button;
  }, true);
  addEventListener("click", (e) => {
    if ((e.target as Element | null)?.closest?.("button")) s.play("click");
  }, true);
}
