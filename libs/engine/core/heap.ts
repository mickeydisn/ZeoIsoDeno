/** A binary heap: the item no other is `less` than comes first. */
export class Heap<T> {
  private readonly list: T[] = [];
  constructor(private readonly less: (a: T, b: T) => boolean) {}
  get size(): number {
    return this.list.length;
  }
  peek(): T | undefined {
    return this.list[0];
  }
  push(v: T): void {
    const a = this.list;
    let i = a.push(v) - 1;
    for (let up; i > 0 && this.less(v, a[up = (i - 1) >> 1]); i = up) a[i] = a[up];
    a[i] = v;
  }
  pop(): T | undefined {
    const a = this.list, top = a[0], last = a.pop();
    if (a.length) {
      let i = 0;
      for (let k = 1; k < a.length; k = 2 * i + 1) {
        if (k + 1 < a.length && this.less(a[k + 1], a[k])) k++;
        if (!this.less(a[k], last!)) break;
        a[i] = a[k], i = k;
      }
      a[i] = last!;
    }
    return top;
  }
}
