/**
 * The player's hands at a workshop, in a game that asks for it (`settings.handHelp`, off when absent: the 3D game). The
 * button held on a workshop makes its batch go `times` faster; one that nobody works at runs with the player alone, as
 * with one person. It brings nothing by itself: without its materials, a workshop waits as before.
 */
import { isOff } from "../conf.ts";
import type { BuildDef, GameState, Placed, Rules } from "../types.ts";

/** How many times faster, and the seconds a gesture lasts (the page sends one several times a second). */
export const HAND_HELP = { times: 2, hold: 0.6 };

export const withHandHelp = (rules: Rules): Rules => ({ ...rules, settings: { ...rules.settings, handHelp: HAND_HELP } });

/** Can the hands of the player help here? */
export const takesHands = (rules: Rules, def: BuildDef | undefined, p: Placed): boolean => !!rules.settings.handHelp && p.built && !!def?.workshop && !isOff(p);

/** Are the player's hands at it now? */
export const handsAt = (s: GameState, p: Placed): boolean => p.helped !== undefined && p.helped > s.time;
