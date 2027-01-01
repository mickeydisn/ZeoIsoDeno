/** « La Fonderie », how a track may be dressed: the colours of its posts, rails and wagons, and its style. Pure. */
export type Style = "classic" | "wood" | "mono";
export interface Look { post?: number; rail?: number; wagon?: number; style?: Style }
export const STYLE_NAMES: Record<Style, string> = { classic: "Classique", wood: "Bois", mono: "Monorail" };
export const PARTS: readonly ["post" | "rail" | "wagon", string][] = [["post", "Poteaux"], ["rail", "Rails"], ["wagon", "Wagons"]];
export const COLOURS: readonly [number, string][] = [
  [0xd8433a, "Rouge"], [0xf08a2c, "Orange"], [0xf5c92f, "Jaune"], [0x3f9f5a, "Vert"], [0x2fb8b0, "Turquoise"],
  [0x3f7fe8, "Bleu"], [0x8a6db0, "Violet"], [0xff7ab6, "Rose"], [0xf2efe6, "Blanc"], [0x34303c, "Noir"],
];
/** The colours a style has when none is chosen. */
export const WOOD = 0xa8713a;
export const railOf = (look?: Look): number => look?.style === "wood" ? 0xc08a4e : look?.style === "mono" ? 0x3fb6cf : 0xe8a92c;
export const postOf = (look?: Look): number => look?.post ?? (look?.style === "wood" ? WOOD : look?.style === "mono" ? 0xd9dee6 : 0x8a6db0);
export const wagonOf = (look?: Look): number | undefined => look?.style === "wood" ? 0x8a4f26 : undefined;
/** What was kept, made sure of; undefined: as drawn. */
export function lookFrom(v: unknown): Look | undefined {
  const bag = v && typeof v === "object" ? v as Record<string, unknown> : {}, look: Look = {};
  for (const [part] of PARTS) {
    const n = bag[part];
    if (Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 0xffffff) look[part] = n as number;
  }
  if (bag.style === "wood" || bag.style === "mono") look.style = bag.style;
  return Object.keys(look).length ? look : undefined;
}
