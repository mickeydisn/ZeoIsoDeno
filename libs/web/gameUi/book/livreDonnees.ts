/**
 * Les pages du livre (Journal, « Trouvailles ») : une page par trouvaille (histoire : LORE.md, partie 5).
 * Pour ajouter une page, ajouter une ligne ici. Rien d'autre à toucher : le livre la dessine.
 * Les textes sont ceux de l'histoire ; ils peuvent encore changer.
 */
export interface Trouvaille {
  /** Un nom court, sans espace, jamais changé (il est gardé dans la sauvegarde du livre). */
  id: string;
  /** Le nom montré une fois la chose trouvée. */
  nom: string;
  /** Où la chercher (le milieu du jeu). */
  lieu: string;
  /** La phrase de la page. */
  phrase: string;
}

export const TROUVAILLES: readonly Trouvaille[] = [
  { id: "pierre_gravee", nom: "La pierre gravée", lieu: "Le camp", phrase: "Un casque rond, gravé au métal, avant le métal." },
  { id: "capsule", nom: "Ta capsule", lieu: "La plaine, près du camp", phrase: "Silencieuse. Pour l'instant." },
  { id: "morceau_bran", nom: "Le morceau de Bran", lieu: "Le camp", phrase: "Il s'en sert de cale. Tu préfères ne rien dire." },
  { id: "cercle_noir", nom: "Le cercle noir", lieu: "La plaine, sur le charbon", phrase: "L'herbe ne repousse pas ici. Quelque chose a brûlé fort." },
  { id: "pot_signe", nom: "Le pot au signe", lieu: "La prairie, dans l'argile", phrase: "Très vieux. Le même signe que sur ta manche." },
  { id: "champ_lin", nom: "Le champ de lin droit", lieu: "La prairie", phrase: "Des rangs trop droits. Personne ne plante comme ça ici." },
  { id: "coquille_verte", nom: "La coquille verte", lieu: "La forêt", phrase: "Une capsule sous la mousse. Plus vieille que les arbres." },
  { id: "arbre_encoches", nom: "L'arbre aux encoches", lieu: "La forêt de pins", phrase: "Quelqu'un a compté des jours. Beaucoup de jours." },
  { id: "resine_dure", nom: "La résine dure", lieu: "La forêt de pins", phrase: "Une goutte d'ambre. Dedans, un fil de métal." },
  { id: "clou_ancien", nom: "Le clou ancien", lieu: "La montagne, dans le fer", phrase: "Du fer travaillé. Bien avant le premier fourneau du village." },
  { id: "porte_sans_poignee", nom: "La porte sans poignée", lieu: "La montagne", phrase: "Elle attend un savoir que tu n'as pas encore." },
  { id: "rocher_guet", nom: "Le rocher du guet", lieu: "La montagne, en haut", phrase: "D'ici, on voit Zéo passer. Nuru y dort parfois." },
];
