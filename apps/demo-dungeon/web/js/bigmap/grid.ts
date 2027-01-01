/** The hexagons of « La Grande Carte » (axial, pointed top; the Heart is 0,0). Pure. */
export type Hex = [number, number];

export const keyOf = ([q, r]: Hex): string => `${q},${r}`;
export const ringOf = ([q, r]: Hex): number => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
const STEPS: readonly Hex[] = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const around = ([q, r]: Hex): Hex[] => STEPS.map(([a, b]) => [q + a, r + b]);
/** Where its middle is, for hexagons of radius 1. */
export const middle = ([q, r]: Hex): [number, number] => [Math.sqrt(3) * (q + r / 2), 1.5 * r];

/** The places to conquer: next to the Heart or to a sector held. */
export function frontier(held: readonly Hex[]): Hex[] {
  const taken = new Set(["0,0", ...held.map(keyOf)]), out = new Map<string, Hex>();
  for (const from of [[0, 0] as Hex, ...held]) for (const h of around(from)) if (!taken.has(keyOf(h))) out.set(keyOf(h), h);
  return [...out.values()];
}
const WINDS = ["est", "nord-est", "nord", "nord-ouest", "ouest", "sud-ouest", "sud", "sud-est"];
/** « nord-est », « nord lointain »: where it is, seen from the Heart. */
export function where(at: Hex): string {
  const [x, y] = middle(at), turn = Math.round(Math.atan2(-y, x) / (Math.PI / 4));
  const far = ringOf(at);
  return WINDS[(turn + 8) % 8] + (far > 2 ? " très lointain" : far === 2 ? " lointain" : "");
}
