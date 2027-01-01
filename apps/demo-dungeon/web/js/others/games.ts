/** The games apart, in the order of their cards. Pure data. */
import { HORDE } from "../horde/about.ts";
import { METRO } from "../metro/about.ts";
import type { SideAbout } from "./types.ts";

export const SIDES: readonly SideAbout[] = [HORDE, METRO];
