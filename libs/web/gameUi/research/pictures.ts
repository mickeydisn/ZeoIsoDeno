/** The pictures of a research and of a building, as the window, the building tab and the tech tree app show them. */
import type { BuildDef, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { buildIconUrl } from "../buildIcons.ts";
import { buildPicture } from "../buildPictures.ts";
import { hasPicture, iconUrl } from "../icons.ts";

export const buildUrl = (b: BuildDef): string => b.grows ? buildPicture(b) : buildIconUrl(b);

/** A drawn sign for a research that opens nothing to picture: what its effect is about. */
const sign = (path: string) =>
  "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="#e8c98d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`);
const SIGNS = {
  bag: '<path d="M14 18h20l3 22H11z"/><path d="M18 18v-4a6 6 0 0 1 12 0v4"/>',
  carry: '<path d="M8 16h26v14H8z"/><path d="M34 24h8"/><circle cx="15" cy="36" r="5"/><circle cx="30" cy="36" r="5"/>',
  walk: '<circle cx="27" cy="9" r="4"/><path d="M26 16l-4 12 8 6 2 10M22 28l-6 14M26 18l8 8 6 2M24 19l-9 6"/>',
  brush: '<path d="M30 8l10 10-17 17-10-10z"/><path d="M13 25l-6 16 16-6"/>',
  other: '<circle cx="24" cy="24" r="14"/><path d="M24 14v20M14 24h20"/>',
};

function emblem(u: UnlockDef): string {
  const e = u.effects as Record<string, unknown>;
  if (e.fed) return iconUrl("cooked_meat");
  return sign(SIGNS[e.bag ? "bag" : e.carry ? "carry" : e.walk ? "walk" : e.brush || e.tools ? "brush" : "other"]);
}

/** The picture of a research: what it opens (its first building, else its first ore), else its own, else a sign. */
export function unlockPicture(rules: Rules, u: UnlockDef): string {
  const b = rules.builds.find((x) => x.id === u.effects.builds?.[0]), ore = u.effects.ores?.[0];
  return b ? buildUrl(b) : ore ? iconUrl(ore) : hasPicture(u.id) ? iconUrl(u.id) : emblem(u);
}
