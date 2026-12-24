/** Ce que les morceaux de la page se partagent : le document en cours et les calculs qui en viennent. */
import type { ChainResult } from "../../../../libs/engine/game/chain.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";
import type { Doc, SectionId, ServerState } from "../types.ts";

export interface Ctx {
  /** Le JSON du fichier. Les morceaux le modifient en place, champ par champ : un champ inconnu reste. */
  doc: Doc;
  /** Ce que cet âge a le droit d'utiliser : lui et les âges dont il dépend, mis ensemble. */
  usable: Doc;
  /** Tout le jeu lu par checkRules (avec les valeurs par défaut) : sert aux noms et aux calculs. */
  rules: Rules;
  chain: ChainResult;
  server: ServerState;
  /** Le document vient de changer : tout est recontrôlé et les listes sont redessinées (pas la fiche ouverte). */
  changed(): void;
  /** Idem, et la fiche est aussi redessinée (une ligne ajoutée ou retirée, un rôle changé). */
  rerender(): void;
  go(section: SectionId, index?: number): void;
}

/** Le nom d'un objet, pour les phrases. */
export const itemName = (ctx: Ctx, id: string): string => ctx.rules.items.find((i) => i.id === id)?.name ?? id;

/** Les sources d'un objet, pour l'affichage : toutes les cueillettes à la main en une seule ligne (la meilleure). */
export function shownSources(sources: import("../../../../libs/engine/game/chain.ts").Source[]) {
  const hands = sources.filter((s) => s.kind === "hand");
  const rest = sources.filter((s) => s.kind !== "hand");
  if (!hands.length) return rest;
  const best = hands.reduce((a, s) => (s.perMin > a.perMin ? s : a));
  return [{ ...best, label: "À la main" }, ...rest];
}
