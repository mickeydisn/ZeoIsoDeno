/** The way to one goal from every tile of the ground: spread once for all the monsters, only when something changed. Pure. */
/** Half the width a monster takes when it walks: it passes beside a fence. */
export const BODY = 0.28;
/** Tiles of the ground along a side, its middle at 0. */
export const SIDE = 128, HALF_SIDE = SIDE / 2;
export const FAR = 1e8;
const queue = new Int32Array(SIDE * SIDE), waits = new Uint8Array(SIDE * SIDE);

export class Field {
  /** Ten for each tile of way to the goal; FAR: there is none. */
  readonly way = new Int32Array(SIDE * SIDE).fill(FAR);
  /** The tiles of the goal, both ends within. */
  private x0 = 0;
  private y0 = 0;
  private x1 = 0;
  private y1 = 0;

  /** `walls`: the sides a fence runs along (walk.ts); `inside`: 1 within it. */
  constructor(private solid: Uint8Array, private level: Int16Array, private walls: Uint8Array, private inside: Uint8Array, private climb: number) {}
  /** One gets from the tile `a` to the tile `b` beside it: nothing there, no step too high, no fence between. */
  walks(a: number, b: number): boolean {
    const d = b - a, bit = d === 1 ? 1 : d === -1 ? 4 : d > 0 ? 2 : 8;
    return !this.solid[b] && Math.abs(this.level[a] - this.level[b]) <= this.climb && !(this.walls[a] & bit) && !(this.walls[b] & (bit > 2 ? bit >> 2 : bit << 2));
  }
  /** The same by a step of (dx, dy), across a corner too: by its two other tiles, from both ends. */
  private goes(i: number, dx: number, dy: number): boolean {
    const to = i + dy * SIDE + dx;
    if (!dx || !dy) return this.walks(i, to);
    return this.walks(i, i + dx) && this.walks(i, i + dy * SIDE) && this.walks(i + dx, to) && this.walks(i + dy * SIDE, to);
  }

  /** Anew from the tile `at`, or from all of a rectangle that begins there and ends at the tile `to`. */
  spread(at: number, to = at): void {
    const { way } = this, size = way.length;
    this.x0 = at % SIDE, this.y0 = (at - this.x0) / SIDE, this.x1 = to % SIDE, this.y1 = (to - this.x1) / SIDE;
    way.fill(FAR);
    let head = 0, left = 0;
    for (let y = this.y0; y <= this.y1; y++) for (let x = this.x0; x <= this.x1; x++) way[y * SIDE + x] = 0, queue[left++] = y * SIDE + x;
    while (left) {
      const i = queue[head], cx = i % SIDE, cy = (i - cx) / SIDE, cost = way[i];
      head = (head + 1) % size, left--, waits[i] = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= SIDE || ny >= SIDE) continue;
        const to = ny * SIDE + nx, next = cost + (dx && dy ? 14 : 10);
        if (way[to] <= next || !this.goes(i, dx, dy)) continue;
        way[to] = next;
        if (!waits[to]) waits[to] = 1, queue[(head + left) % size] = to, left++;
      }
    }
  }
  /** Whether the first tiles of the straight way (dx, dy) from (x, y) are open, for a body too. */
  private sees(x: number, y: number, dx: number, dy: number): boolean {
    const long = Math.hypot(dx, dy) || 1, ux = dx / long, uy = dy / long;
    for (let d = 0.4; d < Math.min(3, long); d += 0.4) for (let side = -BODY; side <= BODY; side += 2 * BODY) {
      const i = (Math.floor(y + uy * d + ux * side) + HALF_SIDE) * SIDE + Math.floor(x + ux * d - uy * side) + HALF_SIDE;
      // (what is there is the goal itself)
      if (!this.way[i]) return true;
      if (this.solid[i] || this.walls[i]) return false;
    }
    return true;
  }
  /** Where one at (x, y) goes, 1 long, in `out`: straight to (tx, ty) where nothing is between, else to the next tile. False: no way. */
  lead(x: number, y: number, tx: number, ty: number, out: Float32Array): boolean {
    const cx = Math.floor(x) + HALF_SIDE, cy = Math.floor(y) + HALF_SIDE, { way } = this;
    let gx = tx - x, gy = ty - y, any = true;
    if (cx >= 0 && cy >= 0 && cx < SIDE && cy < SIDE) {
      const ax = Math.max(0, this.x0 - cx, cx - this.x1), ay = Math.max(0, this.y0 - cy, cy - this.y1), i = cy * SIDE + cx;
      any = way[i] < FAR;
      // (outside the fence one never cuts straight: it is in the way)
      if (!this.inside[i] || way[i] > 10 * Math.max(ax, ay) + 4 * Math.min(ax, ay) + 1 || !this.sees(x, y, gx, gy)) {
        let best = way[i];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= SIDE || ny >= SIDE || (!dx && !dy) || !this.goes(i, dx, dy)) continue;
          const v = way[ny * SIDE + nx];
          if (v < best) best = v, gx = nx - HALF_SIDE + 0.5 - x, gy = ny - HALF_SIDE + 0.5 - y;
        }
      }
    }
    const d = Math.hypot(gx, gy) || 1;
    out[0] = gx / d, out[1] = gy / d;
    return any;
  }
}
