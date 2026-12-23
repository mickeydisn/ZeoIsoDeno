/** The kinds of the path tool: which are open, their French name, and where a belt starts and ends. Pure. */
import type { GameState, PathKind, Point, Rules } from "@iso-engine/game/types.ts";

const ORDER: PathKind[] = ["earth", "planks", "gravel", "stone", "flagstone", "asphalt", "rail", "erail", "strap", "belt"];
export const KIND_NAME: Record<PathKind, string> = { earth: "Sentier", planks: "Planches", gravel: "Gravier", stone: "Pavés", flagstone: "Dalles", asphalt: "Asphalte", rail: "Rails", erail: "Rails électriques", strap: "Courroie", belt: "Tapis roulant" };

export function openKinds(rules: Rules, age: number, unlocks: readonly string[]): PathKind[] {
  return ORDER.filter((k) => {
    const d = rules.settings.pathKinds[k];
    return !!d && age >= (d.age ?? 0) && (!d.needs || unlocks.includes(d.needs));
  });
}

/** "Départ : Mine → Arrivée : Entrepôt" for a belt being drawn (it carries from the start to the end). */
export function beltEnds(rules: Rules, s: GameState, start: Point, end: Point): string {
  const name = (at: Point) => {
    const p = s.placed.find((x) => x.cells.some((c) => c.x === at.x && c.y === at.y) || x.cells.some((c) => Math.abs(c.x - at.x) + Math.abs(c.y - at.y) === 1));
    return p ? rules.builds.find((b) => b.id === p.build)?.name ?? p.build : "rien";
  };
  return `Départ : ${name(start)} → Arrivée : ${name(end)}`;
}
