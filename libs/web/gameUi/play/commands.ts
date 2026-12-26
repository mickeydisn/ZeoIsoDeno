/**
 * What each key of the game does. The list of the keys, their names and the ones the player chose are in ../settings.ts
 * (`ACTIONS`): nothing here names a key. The walking keys are in walkKeys.ts, those of the windows in ../dock/windows.ts.
 */
import type { PlayController } from "./controller.ts";

/** The other keys held during a press. */
export interface Held {
  shift: boolean;
  alt: boolean;
}

type Command = (play: PlayController, held: Held) => void;

/** By action of the settings; each one is done once per press. */
export const COMMANDS: Readonly<Record<string, Command>> = {
  construire: (p) => {
    p.hand.set(null);
    p.screen.hud.toggleBuilds();
  },
  sentier: (p) => p.pathKey ? p.pathKey() : p.hand.set(p.hand.tool?.kind === "path" ? null : { kind: "path" }),
  tourner: (p, held) => p.hand.rotate(held.shift),
  pipette: (p) => p.hand.pipette(),
  etendre: (p) => p.hand.extend(),
  copier: (p) => p.hand.copyConf(false),
  coller: (p) => p.hand.copyConf(true),
  bateau: (p) => p.controls.board(),
  sac: (p) => p.screen.hud.togglePanel(),
  production: (p) => p.screen.hud.toggleFlows(),
  journal: (p) => p.screen.hud.toggleJournal(),
  aide: (p) => p.screen.hud.toggleHelp(),
  // Shift keeps what is in hand in the slot; Alt belongs to the browser
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i): [string, Command] => [`case${i + 1}`, (p, held) => held.alt || p.hand.useSlot(i, held.shift)])),
};
