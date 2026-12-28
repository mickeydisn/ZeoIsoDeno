/** What differs between two looks at the maps the ways are made from. Pure. */

/** The keys that are in one map and not the other, or whose value differs. */
export function mapChanges<V>(a: ReadonlyMap<string, V>, b: ReadonlyMap<string, V>): string[] {
  if (a === b) return [];
  const out: string[] = [];
  for (const [k, v] of b) if (a.get(k) !== v) out.push(k);
  for (const k of a.keys()) if (!b.has(k)) out.push(k);
  return out;
}
