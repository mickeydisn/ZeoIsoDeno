/**
 * What the one looked at lights: its whole chain back ("in") and what it opens ("out"), a composed building its pieces
 * ("kin"), the rest dimmed; a filter of the legend puts off what has not its mark. Pure.
 */
import { ancestorsOf } from "@iso-engine/game/research/research.ts";
import { unlockOf } from "@iso-engine/game/rules/lookup.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { groupOf } from "./groups.ts";
import { kindOf, kindOfPiece, type Mark } from "./kinds.ts";
import { homeOf, pieceOf, quarterPieces } from "./pieces.ts";
import { type Cards, quarterBuild } from "./treeLayout.ts";

export const LIGHTS = ["sel", "chain", "in", "out", "kin", "off", "dim"];

/** `at`: the one looked at (under the pointer, else chosen); `chosen`: the one ringed. */
export function lights(rules: Rules, tree: Cards, at: string, chosen: string, only: Mark | null) {
  const u = at ? unlockOf(rules, at) : undefined;
  const back = u ? ancestorsOf(rules, u) : new Set<string>();
  const next = new Set(tree.edges.filter(([from]) => from === at).map(([, to]) => to));
  const group = u ? groupOf(rules, at) : undefined;
  const kin = new Set([...(group?.id === at ? group.members.map((m) => m.id) : []), ...quarterPieces(rules).filter((p) => p.quarter.id === at).map((p) => p.id), ...rules.unlocks.filter((x) => homeOf(rules, x.id)?.quarter.id === at).map((x) => x.id)]);
  const has = (id: string, mark: Mark) => {
    const found = unlockOf(rules, id), piece = found ? undefined : pieceOf(rules, id);
    // a piece with no research is a building of a quarter
    if (found) return mark === "quarter" ? !!groupOf(rules, id) || !!homeOf(rules, id) || !!quarterBuild(rules, found) : kindOf(rules, found) === mark;
    return !!piece && (mark === "quarter" || kindOfPiece(piece.build, piece.kind) === mark);
  };
  return {
    node(id: string): string[] {
      const chain = id === at || back.has(id) || next.has(id) || kin.has(id);
      const out = id === chosen ? ["sel"] : u && chain && id !== at ? ["chain", back.has(id) ? "in" : next.has(id) ? "out" : "kin"] : [];
      if (u && !chain && id !== chosen) out.push("dim");
      if (only && !has(id, only)) out.push("off");
      return out;
    },
    way(from: string, to: string): string {
      if (!u) return "";
      if (from === at) return next.has(to) ? "out" : "dim";
      return (to === at || back.has(to)) && back.has(from) ? "in" : "dim";
    },
  };
}
