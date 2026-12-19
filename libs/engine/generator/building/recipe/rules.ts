/**
 * Adjacency rules a recipe can switch on, by id (`rules: ["noCornerCorner", ...]`): each one
 * forbids some pairs of sockets, the compiler splits the labels so that the pair has no link.
 * A rule is checked both ways (a, b) and (b, a). See PLAN.md 2.4.
 *
 * "Along" = the two sockets continue a wall (`l` meets `r`) in the same layer.
 */
import type { LayerKind, Rule, Socket } from "./types.ts";

export interface RuleDef {
  /** What the rule forbids, for people. */
  text: string;
  forbid: Rule;
}

const isAlong = (s: Socket) => s.type === "l" || s.type === "r";
/** Two sockets that continue the same wall, in a layer of kind `kind`. */
const alongIn = (kind: LayerKind) => (a: Socket, b: Socket) =>
  a.layer === b.layer && a.kind === kind && isAlong(a) && isAlong(b);

const house = alongIn("house");
const ring = alongIn("ring");
const OUTER = new Set(["corner"]);
const ANY_CORNER = new Set(["corner", "innerCorner"]);
/** House wall tiles that open: the door and the tunnel dock. */
const OPENING = new Set(["door", "dock"]);

export const RULES: Record<string, RuleDef> = {
  noCornerCorner: {
    text: "a house's outer corner never touches another outer corner (no wall 2 tiles long)",
    forbid: (a, b) => house(a, b) && OUTER.has(a.part) && OUTER.has(b.part),
  },
  noCornerCornerAll: {
    text: "no two corners of a house (outer or inner) touch along a wall",
    forbid: (a, b) => house(a, b) && ANY_CORNER.has(a.part) && ANY_CORNER.has(b.part),
  },
  doorNotAtCorner: {
    text: "a house's door (or tunnel dock) wall never touches a corner (outer or inner)",
    forbid: (a, b) => house(a, b) && OPENING.has(a.part) && ANY_CORNER.has(b.part),
  },
  doorNotAtDoor: {
    text: "two door (or tunnel dock) walls of a house are never side by side",
    forbid: (a, b) => house(a, b) && OPENING.has(a.part) && OPENING.has(b.part),
  },
  fenceNoCornerCorner: {
    text: "a fence or yard ring's outer corner never touches another outer corner",
    forbid: (a, b) => ring(a, b) && OUTER.has(a.part) && OUTER.has(b.part),
  },
  gateNotAtCorner: {
    text: "a fence gate never touches a fence corner (outer or inner)",
    forbid: (a, b) => ring(a, b) && a.part === "gate" && ANY_CORNER.has(b.part),
  },
  gateNotAtGate: {
    text: "two fence gates are never side by side",
    forbid: (a, b) => ring(a, b) && a.part === "gate" && b.part === "gate",
  },
};
