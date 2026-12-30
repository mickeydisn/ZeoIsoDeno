/**
 * The transport between towns: second towns and links. Off unless the rules say true
 * (the towns and links of a save are then kept, frozen).
 * Walking to villages, trade, the canal and the player's own boat are not part of it.
 */
import type { Rules } from "../types.ts";

export const townTransport = (rules: Rules): boolean => rules.settings.townTransport === true;
