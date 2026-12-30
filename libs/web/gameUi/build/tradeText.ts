/// <reference lib="dom" />
/** The words of trade with the villages (engine: tradeRoutes.ts), shared by the town hall and the trading post. */
import { canTrace } from "@iso-engine/game/trade/routes.ts";
import type { Action, GameState, Rules, Why, WorldView } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { button } from "../kit/pieces.ts";

const SAID: Record<string, string> = {
  in_fog: "Pas encore trouvé",
  trade_no_path: "Pas de chemin",
  trade_no_post: "Pas de comptoir",
  trade_no_worker: "Personne pour partir",
  trade_full_store: "Réserves pleines",
  trade_full_limit: "Limites atteintes",
  trade_no_depot: "Bâtis d’abord une réserve",
  trade_linked: "Relié",
  trade_building: "Chemin en travaux",
  trade_no_way: "Aucun passage trouvé",
};

export function tradeWhy(why: Why): string {
  if (why.code === "trade_no_wants") return `Manque : ${why.vars?.item} (il en faut ${why.vars?.need})`;
  return SAID[why.code] ?? "Impossible pour l’instant";
}

/** Game seconds, short. */
export const duration = (seconds: number): string => {
  const s = Math.round(seconds);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ""}`;
};

/** "Tracer un chemin" for a village, or what stands in its place: "Relié", or why it cannot. */
export function traceControl(s: GameState, rules: Rules, village: string, view: WorldView | undefined, act: (a: Action) => unknown): HTMLElement {
  const no = canTrace(s, rules, village, view);
  if (no) return h("span", { class: no.code === "trade_linked" ? "ok" : "dim" }, no.code === "trade_linked" ? "Relié" : tradeWhy(no));
  return button({ text: "Tracer un chemin", mini: true, data: { trace: village, k: `trace:${village}` }, press: () => act({ type: "traceRoad", id: village }) });
}
