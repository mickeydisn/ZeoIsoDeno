/** Fixed-size set of small integers (face ids), 32 per word. */
export class BitSet {
  readonly words: Uint32Array;

  constructor(readonly size: number, words?: Uint32Array) {
    this.words = words ?? new Uint32Array((size + 31) >>> 5);
  }

  static of(size: number, ids: Iterable<number>): BitSet {
    const b = new BitSet(size);
    for (const id of ids) b.add(id);
    return b;
  }

  clone(): BitSet {
    return new BitSet(this.size, this.words.slice());
  }

  has(id: number): boolean {
    return (this.words[id >>> 5] & (1 << (id & 31))) !== 0;
  }

  add(id: number): this {
    this.words[id >>> 5] |= 1 << (id & 31);
    return this;
  }

  /** In place: this = this ∪ other. */
  or(other: BitSet): this {
    const w = this.words, o = other.words;
    for (let i = 0; i < w.length; i++) w[i] |= o[i];
    return this;
  }

  /** In place: this = this ∩ other. */
  and(other: BitSet): this {
    const w = this.words, o = other.words;
    for (let i = 0; i < w.length; i++) w[i] &= o[i];
    return this;
  }

  /** Removes the ids of `other`. */
  andNot(other: BitSet): this {
    for (let i = 0; i < this.words.length; i++) this.words[i] &= ~other.words[i];
    return this;
  }

  intersects(other: BitSet): boolean {
    const w = this.words, o = other.words;
    for (let i = 0; i < w.length; i++) if (w[i] & o[i]) return true;
    return false;
  }

  equals(other: BitSet): boolean {
    const w = this.words, o = other.words;
    for (let i = 0; i < w.length; i++) if (w[i] !== o[i]) return false;
    return true;
  }

  isEmpty(): boolean {
    for (const x of this.words) if (x) return false;
    return true;
  }

  count(): number {
    let n = 0;
    for (let x of this.words) {
      x = x - ((x >>> 1) & 0x55555555);
      x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
      n += (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
    }
    return n;
  }

  /** Lowest id, or -1 when empty. */
  first(): number {
    for (let i = 0; i < this.words.length; i++) {
      const x = this.words[i];
      if (x) return (i << 5) + (31 - Math.clz32(x & -x));
    }
    return -1;
  }

  /** Ids in ascending order. */
  *[Symbol.iterator](): IterableIterator<number> {
    for (let i = 0; i < this.words.length; i++) {
      let x = this.words[i];
      while (x) {
        const low = x & -x;
        yield (i << 5) + (31 - Math.clz32(low));
        x ^= low;
      }
    }
  }
}
