/** What the parts of the page share: the open document and what is computed from it. */
import type { ChainResult } from "../../../../libs/engine/game/work/chain.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";
import type { Doc, SectionId, ServerState } from "../types.ts";

export interface Ctx {
  /** The JSON of the file. The parts change it in place, field by field: an unknown field stays. */
  doc: Doc;
  /** What this age may use: itself and the ages it depends on, merged. */
  usable: Doc;
  /** Every age merged (raw, no defaults): the generic editor reads the shape of the data from it. */
  game: Doc;
  /** The names of the rules files. */
  phases: string[];
  /** The whole game read by checkRules (with defaults): for names and computations. */
  rules: Rules;
  chain: ChainResult;
  server: ServerState;
  /** The document changed: everything is checked again and the lists redrawn (not the open form). */
  changed(): void;
  /** Same, and the form is redrawn too (a row added or removed, a role changed). */
  rerender(): void;
  go(section: SectionId, index?: number): void;
}

/** The name of an item, for sentences. */
export const itemName = (ctx: Ctx, id: string): string => ctx.rules.items.find((i) => i.id === id)?.name ?? id;

/** The sources of an item, for display: every hand harvest as one line (the best one). */
export function shownSources(sources: import("../../../../libs/engine/game/work/chain.ts").Source[]) {
  const hands = sources.filter((s) => s.kind === "hand");
  const rest = sources.filter((s) => s.kind !== "hand");
  if (!hands.length) return rest;
  const best = hands.reduce((a, s) => (s.perMin > a.perMin ? s : a));
  return [{ ...best, label: "By hand" }, ...rest];
}
