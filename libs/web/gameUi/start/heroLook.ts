/** The character the player makes for a new game: name, body and colours. Kept by the page, not by the rules. */
export interface HeroLook {
  name: string;
  species: string;
  suit: string;
  accent: string;
}

export const SUIT_COLORS = ["#e8e8e8", "#3d5a80", "#8a3b2f", "#4f6b3a", "#c9962f", "#6b4a80"];
export const ACCENT_COLORS = ["#e09a35", "#4a9ad1", "#c2463a", "#58a05a", "#f1efea", "#2e2e33"];
export const DEFAULT_LOOK: HeroLook = { name: "Alex", species: "Astronaute", suit: SUIT_COLORS[0], accent: ACCENT_COLORS[0] };
export const NAME_MAX = 16;

/** A name fit to be shown: no control characters, no doubled spaces, never empty. */
export function cleanName(text: string): string {
  const name = text.replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();
  return name || DEFAULT_LOOK.name;
}

export const lookKey = (worldId: string) => `zeoiso-heros-${worldId}`;

export function readLook(store: { getItem(k: string): string | null }, worldId: string): HeroLook {
  try {
    const raw = JSON.parse(store.getItem(lookKey(worldId)) ?? "{}") as Partial<HeroLook>;
    const color = (v: unknown, or: string) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : or;
    return {
      name: cleanName(typeof raw.name === "string" ? raw.name : ""),
      species: typeof raw.species === "string" && raw.species ? raw.species : DEFAULT_LOOK.species,
      suit: color(raw.suit, DEFAULT_LOOK.suit),
      accent: color(raw.accent, DEFAULT_LOOK.accent),
    };
  } catch {
    return { ...DEFAULT_LOOK };
  }
}

export function writeLook(store: { setItem(k: string, v: string): void }, worldId: string, look: HeroLook): void {
  store.setItem(lookKey(worldId), JSON.stringify(look));
}
