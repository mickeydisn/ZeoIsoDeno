/** What the player is told when the monorail refuses (merged into `say`, rules.ts). */
export const MONO_TEXTS: Record<string, string> = {
  mono_closed: "Le monorail n'est pas encore ouvert : il te faut « {need} ».",
  mono_bad_track: "Tu ne peux pas poser la ligne comme ça.",
  mono_train_here: "Un train est là : déplace-le ou retire-le d'abord.",
  mono_station_far: "Trop loin du quartier : {n} cases au plus.",
  mono_station_ground: "Il te faut un sol sec et à peu près plat.",
  mono_station_full: "Ce quartier a déjà toutes ses gares.",
  mono_station_kind: "Une gare va à un entrepôt, une mine, une récolte, une ferme ou un atelier en service.",
  mono_depot_near: "Un dépôt se pose hors des quartiers : à {n} cases au moins.",
  mono_in_depot: "Le train doit être au dépôt.",
  mono_depot_used: "Il y a des trains dans ce dépôt.",
  mono_signal_place: "Un feu se pose sur une ligne plate, hors des gares, sans aiguillage.",
  mono_station_room: "Il faut {n} cases libres devant la gare pour ses deux voies. Tourne-la avec R.",
  mono_in_station: "Pas de feu dans une gare.",
};
