/** The hen and the rabbit, a little bigger than life so they read on a tile. Pure. */
import type { Vec3 } from "../../asset/voxelEnv/types.ts";
import { add, ball, bar, box, flat, type Poly } from "./solid.ts";
import type { BeastGesture } from "./animals.ts";

const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];
const EYE = 0x231815;

export function hen(gesture: BeastGesture, f: number): Poly[] {
  const coat = 0xc25a22, dark = 0x8e3a16, leg = 0xf2b632, lie = gesture === "lie";
  const t = ((f + 0.5) / 6) * Math.PI * 2, z = lie ? 10 : 18 + (gesture === "walk" ? Math.abs(Math.sin(t)) * 1.5 : 0);
  const out: Poly[] = [...ball([-2, 0, z], [14, 11, 11.5], coat)];
  if (!lie) {
    out.push(...both((s) => {
      const swing = gesture === "walk" ? Math.sin(t) * s * 6 : 0, foot: Vec3 = [swing, s * 5, 1.5];
      return [...bar([0, s * 5, z - 7], foot, 2, 1.8, leg, 5), ...bar(foot, add(foot, [6, 0, -0.5]), 1.8, 0.8, leg, 4)];
    }));
  }
  out.push(...both((s) => ball([-4, s * 10, z + 1], [10, 3.5, 7], dark, 0)));
  out.push(...[-5, 0, 5].flatMap((y) => bar([-11, y * 0.5, z + 2], [-20 - Math.abs(y) * 0.2, y, z + 16 - Math.abs(y)], 5, 1.2, dark, 4)));
  const peck = gesture === "eat" ? [0.6, 1, 1, 0.5][f] : 0, bob = gesture === "walk" ? Math.cos(t * 2) * 2 : 0;
  const head: Vec3 = [11 + bob + peck * 7, 0, z + 14 - peck * (z + 5)];
  out.push(...bar([6, 0, z + 2], head, 7, 5, coat), ...ball(head, 6.8, coat));
  out.push(...bar(add(head, [5, 0, -0.5]), add(head, [12, 0, -2 - peck * 3]), 2.6, 0.4, leg, 4));
  out.push(...[-2, 2, 5].flatMap((x) => ball(add(head, [x - 1, 0, 7 - Math.abs(x - 1) * 0.3]), 3, 0xe0302c, 0)));
  out.push(...ball(add(head, [6, 0, -5.5]), [2, 2, 3.4], 0xe0302c, 0));
  out.push(...both((s) => flat(box(add(head, [3.6, s * 5.6, 1.5]), [2.2, 1.8, 2.6], EYE))));
  return out;
}

export function rabbit(gesture: BeastGesture, f: number): Poly[] {
  const coat = 0xbb8d5e, belly = 0xf2e6cf, lie = gesture === "lie";
  const t = (f / 6) * Math.PI * 2, hop = gesture === "walk" ? Math.max(0, Math.sin(t)) * 9 : 0;
  const tilt = gesture === "walk" ? Math.cos(t) * 4 : 0, low = lie ? 4 : 0;
  const out: Poly[] = [...ball([-5, 0, 12 + hop - low], [13, 11, lie ? 9 : 11.5], coat), ...ball([6, 0, 13 + hop + tilt - low * 1.6], [9, 8.5, 9], coat)];
  out.push(...ball([-18, 0, 15 + hop - tilt - low], 5.5, 0xfaf4e8, 0));
  out.push(...both((s) => [
    ...ball([-6, s * 8, 8 + hop - low], [9, 4.5, 7], coat, 0),
    ...bar([-8, s * 8, 3 + hop * 0.5], [4, s * 8, 2.5 + hop * 0.3], 2.8, 2.6, belly, 5),
    ...bar([9, s * 4.5, 10 + hop - low], [12, s * 4.5, 2.5 + hop * 0.6], 2.6, 2.4, belly, 5),
  ]));
  const down = gesture === "eat" ? [6, 9, 10, 8][f] : 0;
  const head: Vec3 = [13 + down * 0.4, 0, 24 + hop + tilt - down - low * 2.6];
  out.push(...ball(head, [8.5, 8, 8], coat), ...ball(add(head, [6.5, 0, -2.5]), [3.4, 4.4, 3.4], belly, 0));
  out.push(...flat(ball(add(head, [9.8, 0, -1.6]), 1.5, 0xd87a72, 0)));
  const back = lie || gesture === "walk" ? 12 : 3;
  out.push(...both((s) => {
    const root = add(head, [-2, s * 3.5, 6]), end = add(root, [-back, s * 3, 19 - back * 0.7]);
    return [...bar(root, end, 3.4, 2.2, coat, 6), ...bar(add(root, [1.6, 0, 2]), add(end, [1.4, 0, -1]), 1.8, 1, 0xe8a89a, 4)];
  }));
  out.push(...both((s) => flat(box(add(head, [4.8, s * 6.6, 1.8]), [2.6, 2, 3], EYE))));
  return out;
}
