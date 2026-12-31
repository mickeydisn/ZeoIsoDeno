/// <reference lib="dom" />
/** The words of trade with the outposts, shared by their window, the trading post, the map and the town. */
import type { Why } from "@iso-engine/game/types.ts";
import { button } from "../kit/pieces.ts";

/** The sizes of an outpost, from 1. */
export const SIZES = ["Petit", "Moyen", "Grand"];

const SAID: Record<string, string> = {
  in_fog: "Pas encore trouvé",
  trade_closed: "Route fermée",
  trade_no_path: "Pas de chemin",
  trade_no_post: "Pas de comptoir",
  trade_no_worker: "Personne pour partir",
  trade_no_deal: "Aucun échange allumé",
  trade_full_store: "Réserves pleines",
  trade_full_limit: "Limites atteintes",
  trade_no_depot: "Bâtis d’abord une réserve",
  trade_linked: "Relié",
  trade_building: "Chemin en travaux",
  trade_no_way: "Aucun passage trouvé",
  trade_grown: "Taille maximale",
  bag_full: "Sac plein",
};

export function tradeWhy(why: Why): string {
  const v = why.vars ?? {};
  if (why.code === "trade_no_wants") return `Manque : ${v.item} (il en faut ${v.need})`;
  if (why.code === "not_enough") return `Il manque ${Number(v.need) - Number(v.have)} ${String(v.item).toLowerCase()}`;
  if (why.code === "trade_small") return `Avant-poste « ${SIZES[Number(v.n) - 1]} » requis`;
  if (why.code === "trade_grow_age") return `À partir de l’âge ${v.n}`;
  if (why.code === "village_wait") return `Ils préparent : ${v.n} s`;
  return SAID[why.code] ?? "Impossible pour l’instant";
}

/** Game seconds, short. */
export const duration = (seconds: number): string => {
  const s = Math.round(seconds);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ""}`;
};

/** Asks the page for the window of an outpost, the camera on it. */
export const outpostButton = (id: string): HTMLButtonElement =>
  button({ text: "Voir l’avant-poste", mini: true, data: { outpost: id, k: `outpost:${id}` }, press: () => globalThis.dispatchEvent(new CustomEvent("zeoiso-outpost", { detail: id })) });
