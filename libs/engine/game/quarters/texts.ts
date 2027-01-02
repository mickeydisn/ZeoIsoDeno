import type { BonusOn } from "./types.ts";

/** What the choices of the monuments, the stages the researches wait for and the quarter plans say when they refuse. */
export const QUARTER_TEXTS: Record<string, string> = {
  research_stage: "{name} attend l'étape {n} du monument « {build} ».",
  choice_wait: "Finis d'abord le monument « {build} ».",
  choice_done: "Le choix de ce monument est déjà fait.",
  plan_age: "Les plans de quartier viennent à l'âge {n}.",
  plan_empty: "Ce quartier n'a encore aucun bloc à retenir.",
  plan_kind: "Ce plan est fait pour une autre sorte de quartier.",
  home_age: "Il faut habiter un logement {ages} pour travailler ici.",
};

/** What a bonus of a quarter is about, in the player's words: alone, and after a share ("+ 5 % de vitesse"). */
export const BONUS_WORDS: Record<BonusOn, { word: string; of: string }> = {
  speed: { word: "vitesse", of: "de vitesse" },
  yield: { word: "production", of: "de production" },
  carry: { word: "charge", of: "de charge" },
  capacity: { word: "capacité", of: "de capacité" },
  food: { word: "nourriture", of: "de nourriture mangée" },
  walk: { word: "marche", of: "de marche" },
  work: { word: "travail", of: "de travail" },
  research: { word: "recherche", of: "de recherche" },
  harvest: { word: "récolte", of: "de récolte" },
  workshops: { word: "ateliers", of: "aux ateliers" },
};
