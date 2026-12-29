/**
 * How each kind of piece stands (`SiteKind.how`), as the layout asks about it. A new way of standing is a line here and its
 * search in place.ts. Pure.
 */
import type { SiteKind } from "../families/researchKinds.ts";

/** `block`: a whole building on its rectangle, what a kind without `how` is. */
export type How = NonNullable<SiteKind["how"]> | "block";
export interface Stand {
  /** What one must be able to walk to: its door, or any side of it. Absent: its house tells (standing.ts), or nothing. */
  touch?: "door" | "side";
  /** The streets go about it. */
  built?: true;
  /** It lies over a way: its tiles stay open. */
  over?: true;
}
const STANDS: Readonly<Record<How, Stand>> = {
  block: { touch: "door", built: true },
  hall: { built: true },
  slim: { built: true },
  field: { touch: "side", built: true },
  thing: { touch: "side" },
  side: { over: true },
};
export const howOf = (k: SiteKind | undefined): How => k?.how ?? "block";
export const standOf = (k: SiteKind | undefined): Stand => STANDS[howOf(k)];
