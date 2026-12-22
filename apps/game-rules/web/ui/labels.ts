/** Les mots de la page, en français simple. */
import type { SectionId } from "../types.ts";

export interface SectionInfo {
  id: SectionId;
  label: string;
  icon: string;
  /** Une phrase pour dire à quoi ça sert. */
  hint: string;
  /** La clé du tableau dans le JSON, s'il y en a un. */
  key?: string;
  /** "form" : tableau + fiche ; "json" : une zone de texte JSON ; "special" : une vue à part. */
  mode: "form" | "json" | "special";
}

export const SECTIONS: SectionInfo[] = [
  { id: "items", label: "Objets", icon: "🪵", hint: "Tout ce que le joueur peut porter : bois, pierre, corde...", key: "items", mode: "form" },
  { id: "recipes", label: "Recettes", icon: "🧪", hint: "Ce qu'on fabrique, avec quoi, et en combien de temps.", key: "recipes", mode: "form" },
  { id: "builds", label: "Bâtiments", icon: "🏠", hint: "Ce qu'on peut poser : coût, rôle, débit.", key: "builds", mode: "form" },
  { id: "unlocks", label: "Recherches", icon: "💡", hint: "Les idées à chercher pendant qu'on construit.", key: "unlocks", mode: "form" },
  { id: "settings", label: "Réglages", icon: "⚙️", hint: "Les chiffres du jeu : sac, portée, vitesse...", mode: "form" },
  { id: "chain", label: "Chaîne de production", icon: "🔗", hint: "Qui fabrique quoi, et combien il en faut.", mode: "special" },
  { id: "harvest", label: "Cueillette", icon: "🌳", hint: "Ce que donne chaque arbre, rocher ou plante.", key: "harvest", mode: "json" },
  { id: "objectives", label: "Objectifs", icon: "🎯", hint: "Les 3 lignes d'objectifs du joueur.", key: "objectives", mode: "json" },
  { id: "ages", label: "Âges", icon: "⏳", hint: "Les grandes étapes du jeu.", key: "ages", mode: "json" },
  { id: "texts", label: "Textes", icon: "💬", hint: "Les phrases que le joueur lit.", key: "texts", mode: "json" },
  { id: "all", label: "Tout le fichier (JSON)", icon: "📄", hint: "Le fichier entier, pour les experts.", mode: "json" },
];

export const sectionOf = (id: SectionId) => SECTIONS.find((s) => s.id === id)!;

export const ROLES: [string, string][] = [
  ["table", "Établi (on y fabrique)"],
  ["fire", "Feu (attire les habitants)"],
  ["home", "Hutte (loge des habitants)"],
  ["depot", "Réserve (on y dépose)"],
  ["post", "Poste (un habitant y travaille)"],
  ["totem", "Totem (change d'âge)"],
  ["decor", "Décor (attrait)"],
  ["house", "Maison (âge 2)"],
  ["other", "Autre"],
];
export const roleLabel = (r: string) => ROLES.find((x) => x[0] === r)?.[1].split(" (")[0] ?? r;

/** Un nombre avec une virgule : 3,0 */
export const fr = (n: number, digits = 1) => n.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Un nombre simple : 12 ou 12,5 */
export const num = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export const SETTINGS: { key: string; label: string; unit: string; help: string; min: number; max: number; step: number }[] = [
  { key: "bagSize", label: "Cases du sac", unit: "cases", help: "Combien de piles le joueur porte.", min: 1, max: 100, step: 1 },
  { key: "harvestReach", label: "Portée de cueillette", unit: "cases", help: "À quelle distance on prend une plante.", min: 0.5, max: 20, step: 0.1 },
  { key: "placeReach", label: "Portée de pose", unit: "cases", help: "À quelle distance on pose un bâtiment.", min: 1, max: 40, step: 0.5 },
  { key: "tableReach", label: "Portée de l'établi", unit: "cases", help: "À quelle distance on fabrique.", min: 0.5, max: 20, step: 0.5 },
  { key: "workReach", label: "Portée de travail", unit: "cases", help: "À quelle distance on construit.", min: 0.5, max: 20, step: 0.5 },
  { key: "gestureSeconds", label: "Durée d'un geste", unit: "secondes", help: "Un coup de hache, un coup de main.", min: 0.1, max: 10, step: 0.1 },
  { key: "citizenSpeed", label: "Vitesse des habitants", unit: "cases par seconde", help: "Plus c'est grand, plus ils marchent vite.", min: 0.1, max: 20, step: 0.1 },
  { key: "carry", label: "Charge d'un porteur", unit: "pièces", help: "Ce qu'un habitant porte en un voyage.", min: 1, max: 100, step: 1 },
  { key: "dropSeconds", label: "Temps pour déposer", unit: "secondes", help: "Le temps passé à la réserve.", min: 0, max: 30, step: 0.5 },
  { key: "arrivalFirst", label: "Premier habitant", unit: "secondes", help: "Il arrive après ce temps, quand un feu et un lit existent.", min: 0, max: 3600, step: 1 },
  { key: "appealCap", label: "Effet maximal de l'attrait", unit: "part", help: "Ce que le décor peut retirer au plus au temps entre deux arrivées (0,3 = 30 %).", min: 0, max: 0.3, step: 0.05 },
  { key: "arrivalEvery", label: "Habitants suivants", unit: "secondes", help: "Le temps entre deux arrivées.", min: 1, max: 3600, step: 1 },
  { key: "arrivalDistance", label: "Distance d'arrivée", unit: "cases", help: "D'où ils arrivent, au plus loin.", min: 1, max: 200, step: 1 },
  { key: "windowSeconds", label: "Fenêtre des statistiques", unit: "secondes", help: "La « dernière minute » des chiffres.", min: 5, max: 3600, step: 5 },
  { key: "upgradeBack", label: "Rendu à l'amélioration", unit: "part", help: "Part de l'ancien coût rendue.", min: 0, max: 1, step: 0.05 },
  { key: "fuelCap", label: "Réserve de combustible", unit: "pièces", help: "Ce qu'un générateur garde.", min: 1, max: 1000, step: 1 },
  { key: "beltPerMin", label: "Débit d'un tapis", unit: "par minute", help: "Pièces transportées par minute.", min: 1, max: 10000, step: 10 },
  { key: "beltPower", label: "Courant d'un tapis", unit: "unités", help: "Ce qu'un tapis demande au réseau.", min: 0, max: 100, step: 1 },
  { key: "trailSteps", label: "Passages pour un sentier", unit: "passages", help: "Vide : l'herbe ne s'use pas.", min: 1, max: 100000, step: 1 },
];
