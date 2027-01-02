/**
 * What each key of the game does. The list of the keys, their names and the ones the player chose are in ../../games/settings.ts
 * (`ACTIONS`): nothing here names a key. The walking keys are in walkKeys.ts, those of the windows in ../../dock/windows.ts.
 */
import type { PlayController } from "../controller.ts";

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
  sac: (p) => p.screen.hud.togglePanel(),
  ville: (p) => p.screen.hud.keyTab("town"),
  trains: (p) => p.screen.hud.keyTab("mono"),
  terrain: (p) => p.screen.hud.keyTab("ground"),
  production: (p) => p.screen.hud.toggleFlows(),
  journal: (p) => p.screen.hud.toggleJournal("quetes"),
  livre: (p) => p.screen.hud.toggleJournal("trouvailles"),
  aide: (p) => p.screen.hud.toggleHelp(),
  // Shift keeps what is in hand in the slot; Alt belongs to the browser
};
