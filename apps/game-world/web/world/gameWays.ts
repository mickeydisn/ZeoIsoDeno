/** The paths, rails, bridges and belts of a game, one way by tile. Pure. */
import { PATH } from "../../../../libs/web/gameUi/map/followPlates.ts";
import type { Way } from "./model.ts";
import type { GameState } from "@iso-engine/game/types.ts";

const NAMES: Record<string, string> = { earth: "Dirt path", planks: "Plank path", gravel: "Gravel road", stone: "Stone road", flagstone: "Flagstone road", asphalt: "Asphalt road", rail: "Rail", strap: "Strap rail", belt: "Belt" };
const way = (type: string, color: string): Way => ({ type, color });

export function gameWays(s: Pick<GameState, "paths" | "bridges" | "belts">, townPaths: GameState["paths"] = {}): Map<string, Way> {
  const out = new Map<string, Way>();
  for (const [key, kind] of Object.entries({ ...townPaths, ...s.paths })) {
    const k = String(kind === true ? "planks" : kind);
    if (s.bridges?.[key]) out.set(key, way(k.endsWith("rail") ? "Rail bridge" : "Bridge", "#a8713d"));
    else out.set(key, way(NAMES[k] ?? k, PATH[k] ?? (k === "planks" ? "#c9975c" : "#f0d7a0")));
  }
  for (const b of s.belts ?? []) for (const key of [...b.tiles]) out.set(key, way("Belt", PATH.belt));
  return out;
}
