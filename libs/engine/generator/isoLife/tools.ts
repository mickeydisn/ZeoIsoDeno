/** What a person holds: each tool from the hand `h`, along the angle `a` (degrees: 0 down, 90 ahead, 180 up). Pure. */
import type { Vec3 } from "../../asset/voxelEnv/types.ts";
import { add, ball, bar, box, flat, pitch, type Poly, scale, shift } from "./solid.ts";

export type ToolKind = "none" | "sledge" | "pick" | "axe" | "hammer" | "hoe" | "ladle" | "scroll" | "hook" | "staff" | "lantern" | "drill";

const WOOD = 0x9a6235, IRON = 0x8f9aab, DARK = 0x4a4f5c;

export function tool(kind: ToolKind, h: Vec3, a: number): Poly[] {
  const r = (a * Math.PI) / 180;
  const d: Vec3 = [Math.sin(r), 0, -Math.cos(r)], p: Vec3 = [Math.cos(r), 0, Math.sin(r)];
  const at = (along: number, across = 0): Vec3 => add(h, add(scale(d, along), scale(p, across)));
  const handle = (from: number, to: number, w = 2) => bar(at(from), at(to), w, w, WOOD, 5);
  switch (kind) {
    case "sledge":
      return [...handle(-7, 30), ...bar(at(30, -9), at(30, 9), 6, 6, IRON, 4)];
    case "pick":
      return [...handle(-7, 30), ...bar(at(29), at(25, 15), 3.6, 0.8, IRON, 4), ...bar(at(29), at(25, -15), 3.6, 0.8, IRON, 4)];
    case "axe":
      return [...handle(-7, 29), ...bar(at(25), at(25, 14), 3, 7.5, IRON, 4, 0.45), ...bar(at(25), at(25, -5), 3.4, 3, DARK, 4)];
    case "hammer":
      return [...handle(-4, 14, 1.8), ...bar(at(14, -6), at(14, 7), 4.2, 4.2, DARK, 4)];
    case "hoe":
      return [...handle(-20, 30), ...bar(at(30), at(33, 13), 3, 6, IRON, 4, 0.4)];
    case "ladle":
      return [...bar(at(0), at(17), 1.4, 1.4, IRON, 4), ...ball(at(20), 5, IRON, 0)];
    case "scroll":
      return [...bar(add(h, [2, -9, 1]), add(h, [2, 9, 1]), 3.8, 3.8, 0xf3e6c0, 6), ...bar(add(h, [2, -10, 1]), add(h, [2, -8, 1]), 4.4, 4.4, 0xc8452f, 6)];
    case "hook":
      return [...handle(-18, 34, 1.6), ...bar(at(34), at(40, 6), 1.6, 1.4, IRON, 4), ...bar(at(40, 6), at(34, 9), 1.4, 0.8, IRON, 4)];
    case "staff":
      return bar([h[0], h[1], 0], [h[0], h[1], h[2] + 26], 2, 2, WOOD, 5);
    case "lantern":
      return [...box(add(h, [0, 0, -8]), [7, 7, 2], DARK), ...flat(box(add(h, [0, 0, -12]), [6, 6, 7], 0xffd35a)), ...box(add(h, [0, 0, -16]), [8, 8, 2], DARK)];
    case "drill":
      return [...shift(box([4, 0, 0], [12, 7, 8], 0xf08a24), h), ...bar(at(8), at(20), 3, 0.6, IRON, 5), ...pitch(box(add(h, [0, 0, -6]), [4, 4, 8], DARK), 0, h)];
    default:
      return [];
  }
}
