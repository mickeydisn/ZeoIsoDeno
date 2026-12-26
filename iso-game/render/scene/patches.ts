/**
 * Where the land's picture is mended round the sprites drawn over it (spritePass.ts): what stands before a sprite is
 * drawn again inside the sprite's own rectangle only. Drawn whole, it would cover its neighbours, which are not. Pure.
 */

/** Whole px of the canvas; `r` and `b` are outside. */
export interface Patch {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** The parts of `of` inside `patches`, none over another: a soft edge drawn twice would darken. */
export function inside(of: Patch, patches: readonly Patch[]): Patch[] {
  const cut = patches.map((p) => ({ l: Math.max(p.l, of.l), t: Math.max(p.t, of.t), r: Math.min(p.r, of.r), b: Math.min(p.b, of.b) })).filter((p) => p.r > p.l && p.b > p.t);
  if (cut.length < 2) return cut;
  const xs = [...new Set(cut.flatMap((p) => [p.l, p.r]))].sort((a, b) => a - b), out: Patch[] = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const l = xs[i], r = xs[i + 1];
    let last: Patch | null = null;
    for (const p of cut.filter((p) => p.l <= l && p.r >= r).sort((a, b) => a.t - b.t)) {
      if (last && p.t <= last.b) last.b = Math.max(last.b, p.b);
      else out.push(last = { l, t: p.t, r, b: p.b });
    }
  }
  return out;
}
