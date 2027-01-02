/** The coarse pictures of the soft things. */

/** Px the shadows of the sun are looked for in, at most. */
const CAST = 300_000;

/** A picture coarser than the scene, for what is soft. Its px keep their place on the land: laid from the corner of the screen, they would fall elsewhere at each step and the edges would flicker. */
export interface Grid {
  w: number;
  h: number;
  /** Px of the scene it covers, and those before the first one of the scene. */
  span: [number, number];
  lead: [number, number];
}
/** One px of it for `k` x `k` of the scene. `view`: where the origin of the land is on the scene. */
export function grid({ scene }: { scene: { width: number; height: number } }, view: number[], k: number): Grid {
  const lead = (v: number) => ((-Math.round(v)) % k + k) % k, x = lead(view[0]), y = lead(view[1]), w = Math.ceil((scene.width + k) / k), h = Math.ceil((scene.height + k) / k);
  return { w, h, span: [w * k, h * k], lead: [x, y] };
}
/** On a big canvas one px in 3 or 4 is enough for the shadows of the sun: they are soft, and dear when much land is seen. */
export function coarse(scene: { width: number; height: number }): number {
  let k = 2;
  while (scene.width * scene.height / (k * k) > CAST) k++;
  return k;
}
