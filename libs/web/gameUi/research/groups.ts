/**
 * The groups of the tree: a composed building (the big research that opens it) and its pieces. Membership is that of
 * the frames of researchTree.ts, so the window and the tech tree app tell the same groups. Pure.
 */
import type { BuildDef, GameState, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { isCityWide } from "./kinds.ts";
import { pieceOf } from "./pieces.ts";
import { asksOne, boxOf, frameRole, isGroup, layoutTree } from "../researchTree.ts";

export interface Member {
  /** A research, or `head:build` for a piece that needs none. */
  id: string;
  /** The building of a piece with no research. */
  build?: BuildDef;
  role?: ReturnType<typeof frameRole>;
  /** The needed buildings this research opens. */
  opens: string[];
}

export interface Group {
  /** The big research. */
  id: string;
  age: number;
  /** The composed building. */
  build: BuildDef;
  /** Its pieces are a choice, not all asked for. */
  choice: boolean;
  /** One workshop, any of them, is asked before it opens. */
  asksOne: boolean;
  members: Member[];
}

const made = new WeakMap<Rules, Group[]>();

export function researchGroups(rules: Rules): Group[] {
  let out = made.get(rules);
  if (out) return out;
  const tree = layoutTree(rules);
  out = tree.frames.map((f) => {
    const u = rules.unlocks.find((x) => x.id === f.id)!, box = boxOf(rules, u)!;
    // what serves the whole city is in no quarter, whatever the rules list it with
    const city = new Set(rules.unlocks.filter((x) => isCityWide(rules, x)).map((x) => x.id));
    const members = tree.nodes.filter((n) => n.frame === f.id && n.id !== f.id && !city.has(n.id)).map((n): Member => {
      const build = n.build ? rules.builds.find((b) => b.id === n.build) : undefined;
      return { id: n.id, ...(build ? { build } : {}), role: frameRole(rules, n), opens: n.opens ?? [] };
    });
    return { id: u.id, age: f.age, build: box.build, choice: isGroup(u), asksOne: asksOne(u, box), members };
  });
  made.set(rules, out);
  return out;
}

/** The group of a node: the one it heads, else the first it stands in. */
export const groupOf = (rules: Rules, id: string): Group | undefined =>
  researchGroups(rules).find((g) => g.id === id || g.members.some((m) => m.id === id));

/** A piece with no research, by its node id. */
export const plainPiece = (rules: Rules, id: string): { group: Group; build: BuildDef } | undefined => {
  if (!id.includes(":")) return undefined;
  for (const group of researchGroups(rules)) {
    const build = group.members.find((m) => m.id === id)?.build;
    if (build) return { group, build };
  }
  return undefined;
};

/** The age a node stands in: a piece is in its group's. */
export const nodeAge = (rules: Rules, id: string, ageOf: (u: UnlockDef) => number): number | undefined => {
  const u = rules.unlocks.find((x) => x.id === id);
  const piece = u ? undefined : pieceOf(rules, id);
  return u ? ageOf(u) : piece ? ageOf(piece.quarter) : plainPiece(rules, id)?.group.age;
};

export const isOpened = (s: GameState, m: Member): boolean => m.build ? m.build.age <= s.age : s.unlocks.includes(m.id);

/** The pieces still to get for the group to be complete, or (a choice not yet open) those it cannot do without. */
export function stillAsked(s: GameState, g: Group): Member[] {
  const known = s.unlocks.includes(g.id);
  return g.members.filter((m) => !isOpened(s, m) && (!g.choice || known || m.role === "must" || (g.asksOne && m.opens.length > 0)));
}

/** The rule of a group, in a sentence. */
export function groupRule(s: GameState, g: Group): string {
  if (!g.members.length) return "Pas de pièce à part : la recherche ouvre le bâtiment.";
  if (!g.choice) return "Il faut toutes ses pièces.";
  if (s.unlocks.includes(g.id)) return "Chaque recherche du groupe ajoute ses morceaux.";
  return g.asksOne ? "Un seul atelier suffit pour l’ouvrir. Le reste est au choix." : "Pas besoin de tout chercher : les pièces sont au choix.";
}
