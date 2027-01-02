/** A hex colour as the faces take it, lit by `k`. A leaf: the cut shapes read it without the dungeon scene. Pure. */
export const tone = (hex: string, k: number): [number, number, number] => [1, 3, 5].map((i) => Math.min(1, (parseInt(hex.slice(i, i + 2), 16) / 255) * k)) as [number, number, number];
