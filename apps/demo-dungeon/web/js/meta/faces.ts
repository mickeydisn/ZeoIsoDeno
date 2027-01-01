/** The face of each of the nine games, the same everywhere (menus and « Documentation »): name, short name, sign (styles/glyphs.css), colour. Pure data. */
export type FaceId = "dungeon" | "mission" | "fire" | "haul" | "feast" | "arena" | "city" | "foundry" | "horde" | "metro" | "bigmap" | "rempart" | "foyers";
export interface Face { name: string; short: string; glyph: string; color: string }
const face = (name: string, short: string, glyph: string, color: string): Face => ({ name, short, glyph, color });
export const FACES: Record<FaceId, Face> = {
  dungeon: face("Donjon", "Donjon", "dungeon", "#b49cff"), mission: face("Mission", "Mission", "mission", "#58d98a"), fire: face("Panique incendie", "Incendie", "fire", "#ff8a4a"),
  haul: face("Livraison chrono", "Livraison", "haul", "#6fb2ff"), feast: face("La grande fête", "Fête", "feast", "#ff7fbf"),
  arena: face("La Grande Arène", "Arène", "arena", "#ffc94a"), city: face("Les Mauvais Coups", "Mauvais coups", "mask", "#ff6f8e"),
  foundry: face("La Fonderie", "Fonderie", "hammer", "#d9a96a"), horde: face("Sept âges, une nuit", "Sept âges", "skull", "#b8e05a"),
  metro: face("Dernier métro", "Métro", "fast", "#7de8ff"),
  bigmap: face("La Grande Carte", "Carte", "flag", "#ffd36a"), rempart: face("Le Rempart", "Rempart", "shield", "#ff6a5d"),
  foyers: face("Les Foyers", "Foyers", "flame", "#8fe3b0"),
};
