/** The pictures of a research and of a building, as the window, the building tab and the tech tree app show them. */
import type { BuildDef, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { buildIconUrl } from "../buildIcons.ts";
import { buildPicture, growKindPicture, worldPicture } from "../buildPictures.ts";
import { hasPicture, iconUrl } from "../../itemIcons.ts";
import { monoSlices } from "@iso-engine/registry/monoLabels.ts";
import type { PanelId } from "./panels.ts";
import { isYard, type Piece, researchPiece } from "./pieces.ts";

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

const PANEL_SIGNS: Record<PanelId, string> = {
  harvest: '<path d="M12 40l18-24"/><path d="M24 10c8-4 14 0 16 8l-10 2z"/>',
  food: '<path d="M24 16c-6-5-15-2-15 9s8 17 15 14c7 3 15-3 15-14s-9-14-15-9z"/><path d="M24 16c0-5 2-8 6-9"/>',
  work: '<path d="M10 40l18-18"/><path d="M22 10l8-4 12 12-4 8-5-5-5 3-6-6 3-5z"/>',
  store: '<path d="M9 15h30v25H9z"/><path d="M9 15l5-7h20l5 7M19 24h10"/>',
  home: '<path d="M7 24L24 9l17 15"/><path d="M12 22v18h24V22"/>',
  school: '<path d="M24 13c-5-4-11-4-17-2v27c6-2 12-2 17 2 5-4 11-4 17-2V11c-6-2-12-2-17 2zv27"/>',
  town: '<path d="M12 42V8M12 10h24l-6 8 6 8H12"/>',
};

/** The sign of a panel of the tree. */
export const panelPicture = (panel: PanelId): string => sign(PANEL_SIGNS[panel]);

/** What a research that opens no building is about, already painted for an item or a tool. */
export const ABOUT: Readonly<Record<string, string>> = {
  grands_gestes: "ui_hand", jardins: "rake", paysagistes: "shovel", grand_sac: "ui_bag", besace: "leather", gros_porteurs: "cloth",
  outils_cuivre: "bronze_hammer", batisseurs: "hammer", essieux_acier: "wheel", boussole: "compass", seconde_ville: "chart",
  engrenages: "gear", telegraphe: "dispatch",
};
const row = (...labels: string[]) => labels.map((label, x) => ({ label, x, y: 0 }));
/** The same, drawn as it is in the world: the labels of its sheets. */
export const IN_WORLD: Readonly<Record<string, readonly { label: string; x: number; y: number; up?: number }[]>> = {
  route_pavee: row("path_stone_5", "path_stone_5", "path_stone_5"), pont_pierre: row("bridge_stone_end", "bridge_stone_deck", "bridge_stone_end"),
  charrette: row("veh_charrette"), tapis: row("belt_straight_0", "belt_straight_0", "belt_straight_0"),
  monorail: monoSlices("locomotives", "locomotive_cap_00").map(({ label, slice }) => ({ label, x: 0, y: 0, up: slice })),
};

function emblem(u: UnlockDef): string {
  const e = u.effects as Record<string, unknown>, item = ABOUT[u.id] ?? (e.fed as { item?: string } | undefined)?.item;
  if (item && hasPicture(item)) return iconUrl(item);
  const seen = IN_WORLD[u.id] && worldPicture(IN_WORLD[u.id]);
  if (seen) return seen;
  return sign(SIGNS[e.bag ? "bag" : e.carry ? "carry" : e.walk ? "walk" : e.brush || e.tools ? "brush" : "other"]);
}

/** The picture of a research: what it opens (its first building, else its first ore), else its own, its piece, a sign. */
export function unlockPicture(rules: Rules, u: UnlockDef): string {
  // what stands for a piece of a quarter shows that piece, from the quarter's kit
  const piece = researchPiece(rules, u.id), kit = piece && growKindPicture(piece.build, piece.kind.target);
  if (kit) return kit;
  const b = rules.builds.find((x) => x.id === u.effects.builds?.[0]), ore = u.effects.ores?.[0];
  if (b || ore || hasPicture(u.id)) return b ? buildUrl(b) : ore ? iconUrl(ore) : iconUrl(u.id);
  return emblem(u);
}

/** The pictures of a quarter's first three pieces that give something (not its court): what it is grown from, told in the tree. */
export const quarterPictures = (b: BuildDef): string[] => {
  const urls = b.grows!.kinds.filter((k) => !isYard(k) && k.gives).slice(0, 3).map((k) => growKindPicture(b, k.target));
  return [...new Set(urls.filter((u): u is string => !!u))];
};

const HOUSE = sign(PANEL_SIGNS.home);

/** The building a piece works as. */
export const pieceBuild = (rules: Rules, p: Piece): BuildDef | undefined => rules.builds.find((b) => b.id === p.kind.gives?.work?.build);

/** The piece's own tiles of the kit; with none, the building it works as, else a plain house sign. */
export const piecePicture = (rules: Rules, p: Piece): string => {
  const kit = growKindPicture(p.build, p.kind.target);
  if (kit) return kit;
  const b = pieceBuild(rules, p), url = b && buildUrl(b);
  return url && url !== iconUrl("ui_build") ? url : HOUSE;
};
