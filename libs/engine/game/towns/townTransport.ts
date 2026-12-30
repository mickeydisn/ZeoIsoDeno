/**
 * The transport between towns: second towns and links. Off when the rules do not say true
 * (the code stays; the towns and links of an old save are kept as they are, frozen).
 * Walking to villages, trade, the canal and the player's own boat are not part of it.
 */
import type { Rules } from "../types.ts";

export const townTransport = (rules: Rules): boolean => rules.settings.townTransport === true;
