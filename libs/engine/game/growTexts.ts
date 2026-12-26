/** What the growing buildings say when they refuse (rules.ts, `say`); the rules may say it otherwise. */
export const GROW_TEXTS: Record<string, string> = {
  not_a_home: "Ce n'est pas un logement.",
  nobody_here: "Personne de ce genre n'habite ici.",
  grow_cut_none: "Il n'y en a pas à enlever.",
  grow_cut_yards: "La cour porte {n} {kinds} : enlève d'abord {first}.",
  grow_cut_working: "Il faut d'autres parties autour de {n} ateliers : enlève d'abord {first}.",
  grow_cut_ratio: "Il faut cette partie pour {n} {kinds} : enlève d'abord {first}.",
  grow_cut_order: "La suite de la commande en a besoin : change-la d'abord.",
  grow_cut_beds: "{n} habitants pour {beds} lits : fais d'abord partir des habitants.",
  grow_cut_goods: "Pas de place ailleurs pour {n} {item} : on attend.",
  grow_cut_refund: "Pas de place pour ce qui est rendu ({n} {item}) : on attend.",
  grow_cut_shape: "Le bâtiment ne tient pas sans cette partie : enlève d'abord une autre.",
};
