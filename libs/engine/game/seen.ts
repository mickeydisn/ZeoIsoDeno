/**
 * Which keys of a big record differ from the last look: the paths and the earth are copied at each change, never changed
 * in place (clone.ts), and in a big city they are tens of thousands. Pure.
 */

/**
 * The entries of a record as two lists, in its order, kept from one look to the next: a copy with some changes keeps the
 * order, so most keys are compared where they stand.
 */
export class Seen<V> {
  private of?: object;
  keys: string[] = [];
  private values: V[] = [];

  /** The keys added, gone or changed since the last look; all of them the first time. */
  changes(record: Readonly<Record<string, V>> | undefined): string[] {
    if (record === this.of) return [];
    this.of = record;
    const keys = record ? Object.keys(record) : [], values = keys.map((k) => record![k]), out: string[] = [];
    const was = this.keys, had = this.values;
    let i = 0;
    for (; i < keys.length && i < was.length && keys[i] === was[i]; i++) if (values[i] !== had[i]) out.push(keys[i]);
    // past the first key that moved (one taken off, or new ones at the end): looked up
    if (i < was.length || i < keys.length) {
      const old = new Map<string, V>();
      for (let j = i; j < was.length; j++) old.set(was[j], had[j]);
      for (let j = i; j < keys.length; j++) {
        if (old.get(keys[j]) !== values[j]) out.push(keys[j]);
        old.delete(keys[j]);
      }
      for (const k of old.keys()) out.push(k);
    }
    this.keys = keys, this.values = values;
    return out;
  }
}
