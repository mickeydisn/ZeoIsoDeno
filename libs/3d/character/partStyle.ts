/**
 * Part styling: visibility, color, size and round edges, per group or per part.
 *
 * A mesh gets the style of its group (see PART_GROUPS) overridden by its own
 * style (key = part id, e.g. "head.3"). A group scales its parts around the
 * joint; a part scales around its own center.
 */

// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { PART_GROUPS } from "./constants.ts";
import type { AppearanceConfig } from "./types.ts";

const GROUP_OF = new Map<string, string>();
PART_GROUPS.forEach(([id, , joints]) =>
  joints.forEach((j) => GROUP_OF.set(j, id))
);

/** Group id of a mesh (by the joint it hangs from). */
export const groupOf = (m: THREE.Mesh): string =>
  GROUP_OF.get(m.parent?.name ?? "") ?? "body";

/** Segments per rounded corner */
const CORNER_SEGMENTS = 3;

/**
 * Box with rounded edges and corners (radius r). Same vertex layout idea as a
 * subdivided BoxGeometry: the grid is dense inside the rounded zone, then each
 * vertex is pushed to distance r from the inner box.
 */
export function roundedBox(
  w: number,
  h: number,
  d: number,
  r: number,
): THREE.BufferGeometry {
  const S = CORNER_SEGMENTS;
  const n = 2 * S + 1; // segments per axis
  const rad = Math.min(r, (Math.min(w, h, d) / 2) * 0.999);
  const half = [w / 2, h / 2, d / 2];
  /** Grid coordinates along one axis: dense near both ends, sparse between. */
  const grid = half.map((hx) => {
    const lo = [];
    const hi = [];
    for (let k = 0; k <= S; k++) {
      const a = (k / S) * (Math.PI / 2);
      lo.push(-(hx - rad) - rad * Math.cos(a));
      hi.push(hx - rad + rad * Math.sin(a));
    }
    return [...lo, ...hi];
  });

  const g = new THREE.BoxGeometry(w, h, d, n, n, n);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const v = new THREE.Vector3();
  const inner = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const c = [v.x, v.y, v.z].map((t, ax) => {
      const idx = Math.round((t / [w, h, d][ax] + 0.5) * n);
      return grid[ax][Math.min(n, Math.max(0, idx))];
    });
    v.set(c[0], c[1], c[2]);
    inner.set(
      Math.max(-(half[0] - rad), Math.min(half[0] - rad, v.x)),
      Math.max(-(half[1] - rad), Math.min(half[1] - rad, v.y)),
      Math.max(-(half[2] - rad), Math.min(half[2] - rad, v.z)),
    );
    const dir = v.sub(inner);
    if (dir.lengthSq() > 1e-12) dir.normalize();
    nor.setXYZ(i, dir.x, dir.y, dir.z);
    pos.setXYZ(
      i,
      inner.x + dir.x * rad,
      inner.y + dir.y * rad,
      inner.z + dir.z * rad,
    );
  }
  // keep what the stack baker reads from a box
  (g as unknown as { parameters: object }).parameters = {
    width: w,
    height: h,
    depth: d,
  };
  return g;
}

/** Apply visibility, size, round edges and color of every part from cfg.styles. */
export function applyStyles(cfg: AppearanceConfig, parts: THREE.Mesh[]): void {
  const styles = cfg.styles ?? {};
  for (const m of parts) {
    const u = m.userData;
    const g = styles[groupOf(m)] ?? {};
    const p = styles[u.part] ?? {};

    u.basePos ??= m.position.toArray();
    u.size ??= (() => {
      const q = (m.geometry as THREE.BoxGeometry).parameters;
      return [q.width, q.height, q.depth];
    })();

    // size: the group scales positions around the joint, the part its own box
    const gs = g.scale ?? 1;
    m.position.set(u.basePos[0] * gs, u.basePos[1] * gs, u.basePos[2] * gs);
    m.scale.setScalar(gs * (p.scale ?? 1));

    m.visible = !u.hidden && g.visible !== false && p.visible !== false;

    // round edges: rebuild the geometry only when the radius changes
    const round = Math.min(
      1,
      Math.max(0, p.round ?? g.round ?? cfg.round ?? 0),
    );
    if (round !== (u.round ?? 0)) {
      const [w, h, d] = u.size as number[];
      u.round = round;
      u.r = (round * Math.min(w, h, d)) / 2;
      m.geometry.dispose();
      m.geometry = round > 0
        ? roundedBox(w, h, d, u.r)
        : new THREE.BoxGeometry(w, h, d);
    }

    const color = cfg.parts[u.part] || p.color || g.color ||
      cfg.palette[u.role];
    if (color) (m.material as THREE.MeshLambertMaterial).color.set(color);
  }
}
