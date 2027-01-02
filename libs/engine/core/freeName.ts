/** A config name not in `taken`: `base` cleaned, else `base-2`, `base-3`... (`fallback` when nothing is left of it). */
export function freeName(base: string, taken: Iterable<string>, fallback: string): string {
  const set = new Set(taken);
  const clean = base.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 56) || fallback;
  if (!set.has(clean)) return clean;
  for (let i = 2;; i++) if (!set.has(`${clean}-${i}`)) return `${clean}-${i}`;
}
