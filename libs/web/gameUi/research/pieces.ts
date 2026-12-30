/**
 * What is grown in a quarter, and where it is told in the tree. A research that opens a piece, or that opens the thing a
 * piece is (the build it works as), stands under that quarter in the piece's place; a piece no research tells has its
 * own small tile there. All of it is read from the kinds of the composed buildings (`grows.kinds`), nothing by id. Pure.
 */
import { isCourtTarget } from "@iso-engine/game/growing/types.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import { ageOf } from "@iso-engine/game/research/research.ts";
import type { BuildDef, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { isCityWide } from "./kinds.ts";
import { type PanelId, panelOf } from "./panels.ts";

/** The composed building a research opens. */
export const quarterBuild = (rules: Rules, u: UnlockDef) => u.effects.builds?.map((id) => rules.builds.find((b) => b.id === id)).find((b) => b?.grows);

/** Does a research open a monument: the building that ends an age. */
export const isMonument = (rules: Rules, u: UnlockDef) => !!u.effects.builds?.some((id) => rules.builds.find((b) => b.id === id)?.ageUp);

export interface Piece {
  /** `quarter+kind`: no research has a "+". */
  id: string;
  /** The research that opens the quarter. */
  quarter: UnlockDef;
  build: BuildDef;
  kind: GrowKind;
}

/** Where a research that is a piece stands. */
export interface Home {
  quarter: UnlockDef;
  build: BuildDef;
  /** The thing the research stands for in the quarter: its own build, placed alone when it is not hidden. */
  alone?: BuildDef;
}

/** The same piece from one quarter to another: the same name and the same work (when it does one). */
export const sameKind = (k: GrowKind): string => `${k.gives?.work?.build ?? ""}:${k.name.toLowerCase()}`;

/** The plain court and the ornaments of the workers: every quarter has its own, from its own kit. */
export const isYard = (k: GrowKind): boolean => !k.gives && (isCourtTarget(k.target) || k.target === "worker");

/** Is a build the very thing a piece is: what it works as, or, for a store, the store of the same name. */
export const isThing = (k: GrowKind, b: BuildDef): boolean =>
  k.gives?.work ? k.gives.work.build === b.id : !!k.gives?.capacity && b.role === "depot" && !b.grows && b.name.toLowerCase() === k.name.toLowerCase();

interface Grown {
  pieces: Piece[];
  homes: Map<string, Home>;
}

const made = new WeakMap<Rules, Grown>();

/** Quarter by quarter, the lowest age first; a later quarter tells only what is new in it. The free widenings of ways are no pieces to find. */
function grown(rules: Rules): Grown {
  let out = made.get(rules);
  if (out) return out;
  const pieces: Piece[] = [], homes = new Map<string, Home>(), seen = new Set<string>();
  const quarters = rules.unlocks.filter((u) => quarterBuild(rules, u)).sort((a, b) => ageOf(rules, a) - ageOf(rules, b));
  // a quarter stays where it is, a monument with the monuments
  const can = (u: UnlockDef) => !quarterBuild(rules, u) && !isMonument(rules, u);
  for (const quarter of quarters) {
    const build = quarterBuild(rules, quarter)!, kinds = build.grows!.kinds.filter((k) => !isYard(k) && !k.way);
    // the court and the ornaments first, right after the quarter's own tile
    for (const kind of build.grows!.kinds.filter((k) => isYard(k) && !k.unlock)) pieces.push({ id: `${quarter.id}+${kind.id}`, quarter, build, kind });
    for (const kind of kinds) {
      const gate = kind.unlock ? rules.unlocks.find((u) => u.id === kind.unlock) : undefined;
      if (gate) {
        if (can(gate) && !homes.has(gate.id)) homes.set(gate.id, { quarter, build });
        continue;
      }
      if (seen.has(sameKind(kind))) continue;
      let alone: BuildDef | undefined;
      const stands = rules.unlocks.find((u) =>
        can(u) && !homes.has(u.id) && ageOf(rules, u) === ageOf(rules, quarter) && !!(alone = rules.builds.find((b) => u.effects.builds?.includes(b.id) && isThing(kind, b)))
      );
      if (stands) homes.set(stands.id, { quarter, build, alone });
      else pieces.push({ id: `${quarter.id}+${kind.id}`, quarter, build, kind });
    }
    // two alike in one quarter are two pieces of it
    for (const kind of kinds) seen.add(sameKind(kind));
  }
  made.set(rules, out = { pieces, homes });
  return out;
}

/** The pieces that have a tile of their own. */
export const quarterPieces = (rules: Rules): Piece[] => grown(rules).pieces;
export const pieceOf = (rules: Rules, id: string): Piece | undefined => grown(rules).pieces.find((p) => p.id === id);
/** The quarter a research is a piece of. */
export const homeOf = (rules: Rules, id: string): Home | undefined => grown(rules).homes.get(id);

/** The piece a research stands for, when all it opens or stands for in its quarter has one name. */
export function researchPiece(rules: Rules, id: string): { build: BuildDef; kind: GrowKind } | undefined {
  const home = homeOf(rules, id);
  if (!home) return undefined;
  // a pole placed alone is the research's own thing, shown by its name and picture, not a piece of the quarter
  const opened = rules.unlocks.find((x) => x.id === id)?.effects.builds ?? [];
  if (rules.builds.some((b) => opened.includes(b.id) && b.pole && !b.hidden)) return undefined;
  const own = home.build.grows!.kinds.filter((k) => k.unlock === id);
  const kinds = own.length || !home.alone ? own : home.build.grows!.kinds.filter((k) => isThing(k, home.alone!));
  return new Set(kinds.map((k) => k.name)).size === 1 ? { build: home.build, kind: kinds[0] } : undefined;
}

/** The panel a research stands in: the knowledge one when it serves the whole city, its quarter's when it is a piece. */
export const placeOf = (rules: Rules, u: UnlockDef): PanelId => isCityWide(rules, u) ? "school" : panelOf(rules, homeOf(rules, u.id)?.quarter ?? u);
