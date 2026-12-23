/**
 * The models the 3D game draws by itself, that no rule names: the furniture of the paved streets
 * (apps/game-3d/web/streetSheet.ts) and the rocket on its pad (apps/game-3d/web/network.ts). Pure.
 */
export const STREET = { tree: "arbre_rue", trimmed: "arbre_taille", lamp: "reverbere", bench: "banc_rue" } as const;
export const ROCKET = "fusee";
export const DRAWN_APART: string[] = [...Object.values(STREET), ROCKET];
