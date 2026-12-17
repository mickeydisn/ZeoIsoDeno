/**
 * Builds the voxel astronaut hierarchy.
 * The character itself is never rotated — only the camera moves.
 */

import * as THREE from "three";
import { ROLE_COLORS, MARK } from "../constants.ts";
import type { Vec3 } from "../types.ts";

export interface CharacterRig {
  world: THREE.Group;
  joints: Record<string, THREE.Group>;
  marks: THREE.Mesh[];
  stick: THREE.Group;
  flame: THREE.Group;
  parts: THREE.Mesh[];
  jointNames: string[];
}

function box(
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color }),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function joint(
  name: string,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  joints: Record<string, THREE.Group>,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  g.userData.base = [x, y, z] as Vec3;
  parent.add(g);
  joints[name] = g;
  return g;
}

export function buildCharacter(scene: THREE.Scene): CharacterRig {
  const joints: Record<string, THREE.Group> = {};
  const marks: THREE.Mesh[] = [];
  const parts: THREE.Mesh[] = [];
  const C = ROLE_COLORS;

  const world = new THREE.Group();
  scene.add(world);

  const hips = joint("hips", world, 0, 6, 0, joints);
  box(5.4, 2, 3.2, C.grey, 0, 0.2, 0, hips);

  const waist = joint("waist", hips, 0, 1, 0, joints);
  box(5.4, 1.6, 3.2, C.grey, 0, 0.8, 0, waist);

  const chest = joint("chest", waist, 0, 1.6, 0, joints);
  box(5.4, 0.6, 3.2, C.grey, 0, 0.3, 0, chest);
  box(6, 2.6, 3.4, C.orange, 0, 1.9, 0, chest);

  const pack = joint("pack", chest, 0, 3, -2.6, joints);
  box(4.8, 4.6, 1.8, C.pack, 0, -2, 0, pack);
  box(3.4, 3, 0.3, C.greyL, 0, -1.8, -1, pack);

  const neck = joint("neck", chest, 0, 3.2, 0, joints);
  box(2, 0.7, 2, C.skin, 0, 0.1, 0, neck);

  const head = joint("head", neck, 0, 0.2, 0, joints);
  box(4.8, 4.6, 4.8, C.skin, 0, 2.3, 0, head);
  box(5.2, 1.2, 5.2, C.hair, 0, 4.7, -0.2, head);
  box(0.7, 2, 3.2, C.hair, -2.5, 3.4, -0.4, head);
  box(0.7, 2, 3.2, C.hair, 2.5, 3.4, -0.4, head);
  box(0.7, 0.9, 0.3, C.eye, -1.1, 2.6, 2.45, head);
  box(0.7, 0.9, 0.3, C.eye, 1.1, 2.6, 2.45, head);
  box(1.6, 0.35, 0.3, C.mouth, 0, 1.2, 2.45, head);

  const hairF = joint("hairF", head, 0, 4.9, 2.4, joints);
  box(5.2, 1.5, 1, C.hair, 0, -0.6, 0, hairF);

  const hairB = joint("hairB", head, 0, 4.4, -2, joints);
  box(5.2, 3.6, 1.4, C.hair, 0, -1.8, 0, hairB);

  for (const s of [-1, 1] as const) {
    const L = s < 0 ? "L" : "R";

    const clav = joint(`clav${L}`, chest, s * 2.2, 2.3, 0, joints);
    const sh = joint(`sh${L}`, clav, s * 1.6, 0, 0, joints);
    box(1.9, 3, 1.9, C.orange, s * 0.1, -1.4, 0, sh);
    box(2.9, 0.35, 2.9, C.orange, s * 0.25, 0.05, 0, sh);
    box(2.6, 0.8, 2.6, C.greyL, s * 0.25, 0.6, 0, sh);
    box(1.2, 0.4, 2.2, C.dark, s * 0.25, 1.1, 0, sh);
    box(2.1, 0.5, 2.1, C.grey, s * 0.1, -2.7, 0, sh);

    const el = joint(`el${L}`, sh, 0, -3, 0, joints);
    box(1.8, 1.6, 1.8, C.grey, 0, -0.8, 0, el);
    box(1.9, 1.1, 0.5, C.dark, 0, -0.2, -1.05, el);
    box(2.1, 0.4, 2.1, C.greyL, 0, -1.35, 0, el);

    const wr = joint(`wr${L}`, el, 0, -1.6, 0, joints);
    box(2, 1.7, 2, C.dark, 0, -0.85, 0, wr);
    box(0.7, 0.9, 0.9, C.dark, -s * 1.3, -0.6, 0.5, wr);
    box(2.1, 0.35, 0.6, C.trim, 0, -1.2, 1.2, wr);

    const hp = joint(`hp${L}`, hips, s * 1.5, 0, 0, joints);
    box(2.5, 3, 2.7, C.grey, 0, -1.5, 0, hp);

    const kn = joint(`kn${L}`, hp, 0, -3, 0, joints);
    box(2.4, 1.6, 2.6, C.grey, 0, -0.8, 0, kn);

    const an = joint(`an${L}`, kn, 0, -1.6, 0, joints);
    box(2.6, 1.6, 2.2, C.dark, 0, -0.6, -0.3, an);

    const toe = joint(`toe${L}`, an, 0, -0.6, 0.8, joints);
    box(2.6, 1.6, 1.4, C.dark, 0, 0, 0.7, toe);
  }

  // Stick prop (parented to right wrist)
  const stick = new THREE.Group();
  stick.name = "stick";
  joints.wrR.add(stick);
  stick.position.set(0, -0.85, 0);
  stick.visible = false;
  box(0.7, 0.7, 12, C.wood, 0, 0, 3, stick);
  box(0.95, 0.95, 2.2, C.dark, 0, 0, -0.4, stick);
  box(0.9, 0.9, 0.5, C.greyL, 0, 0, 9.2, stick);

  // Jetpack plume
  const flame = new THREE.Group();
  joints.pack.add(flame);
  flame.visible = false;
  for (const x of [-1.2, 1.2]) {
    const core = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 3.2, 6),
      new THREE.MeshBasicMaterial({
        color: 0xfff6dc,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    );
    core.rotation.x = Math.PI;
    core.position.set(x, -5.9, 0);
    core.userData.fx = 1;
    flame.add(core);

    for (
      const puff of [
        { y: -6.7, dx: 0, dz: 0, size: [1.05, 1.2, 1.05], opacity: 0.14 },
        {
          y: -7.7,
          dx: -0.25,
          dz: 0.1,
          size: [1.35, 1.15, 1.2],
          opacity: 0.13,
        },
        { y: -8.5, dx: 0.3, dz: -0.1, size: [1.4, 1.25, 1.3], opacity: 0.12 },
        { y: -9.25, dx: 0, dz: 0, size: [1.65, 1.35, 1.5], opacity: 0.1 },
      ]
    ) {
      const cloud = new THREE.Mesh(
        new THREE.SphereGeometry(1, 10, 8),
        new THREE.MeshBasicMaterial({
          color: 0xfff6dc,
          transparent: true,
          opacity: puff.opacity,
          depthWrite: false,
        }),
      );
      cloud.position.set(x + puff.dx, puff.y, puff.dz);
      cloud.scale.set(...puff.size);
      cloud.userData.fx = 1;
      cloud.userData.cloudBaseScale = puff.size;
      cloud.userData.cloudBaseOpacity = puff.opacity;
      flame.add(cloud);
    }
  }

  // Selection marks
  const jointNames = Object.keys(joints);
  for (const n of jointNames) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(MARK.RADIUS, 12, 10),
      new THREE.MeshBasicMaterial({
        color: MARK.COLOR,
        depthTest: false,
        transparent: true,
        opacity: MARK.OPACITY,
      }),
    );
    m.renderOrder = 999;
    m.userData.j = n;
    joints[n].add(m);
    marks.push(m);
  }

  // Tag mesh parts for the appearance editor
  const counts: Record<string, number> = {};
  world.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData.j || o.userData.fx) return;
    const n = o.parent?.name || "root";
    counts[n] = counts[n] || 0;
    o.userData.part = `${n}.${counts[n]++}`;
    const hex = (o.material as THREE.MeshLambertMaterial).color.getHex();
    o.userData.role =
      Object.keys(ROLE_COLORS).find((k) => ROLE_COLORS[k] === hex) || "other";
    parts.push(o);
  });

  return { world, joints, marks, stick, flame, parts, jointNames };
}
