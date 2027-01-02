/**
 * « La Fonderie », what is lost off a track: a burst of splinters and fire where a parcel breaks, a crate tumbling where
 * it runs off an open end. Small cubes that fly and are gone within a second.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

const HEX = [0xffe14a, 0xff8a1e, 0xe2483d, 0xc79a62, 0xffffff];
const LIFE = 0.9, PULL = 9, MOST = 120;
interface Bit { mesh: THREE.Mesh; v: THREE.Vector3; left: number; size: number }

export class Booms {
  readonly group = new THREE.Group();
  private bits: Bit[] = [];
  private cube = new THREE.BoxGeometry(1, 1, 1);
  private materials = HEX.map((color) => new THREE.MeshBasicMaterial({ color }));
  private put(hex: number, x: number, y: number, z: number, size: number, v: THREE.Vector3, left = LIFE): void {
    if (this.bits.length >= MOST) return;
    const mesh = new THREE.Mesh(this.cube, this.materials[hex]);
    mesh.position.set(x, y, z), mesh.scale.setScalar(size), this.group.add(mesh);
    this.bits.push({ mesh, v, left, size });
  }
  /** It breaks: splinters all round, and a flash. */
  burst(x: number, y: number, z: number): void {
    this.put(0, x, y, z + 0.2, 0.55, new THREE.Vector3(), 0.16);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, far = 0.9 + (i % 4) * 0.45;
      this.put(i % HEX.length, x, y, z + 0.2, 0.09 + (i % 3) * 0.035, new THREE.Vector3(Math.cos(a) * far, Math.sin(a) * far, 1.6 + (i % 5) * 0.5));
    }
  }
  /** It runs off the end: on as it went, and down. */
  fall(x: number, y: number, z: number, dx: number, dy: number): void {
    this.put(3, x, y, z + 0.2, 0.3, new THREE.Vector3(dx * 1.6, dy * 1.6, 1.2));
  }
  draw(dt: number): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      if ((b.left -= dt) <= 0) {
        this.group.remove(b.mesh), this.bits.splice(i, 1);
        continue;
      }
      b.v.z -= PULL * dt * (b.v.lengthSq() ? 1 : 0);
      b.mesh.position.addScaledVector(b.v, dt), b.mesh.rotation.x += dt * 7, b.mesh.rotation.y += dt * 5;
      b.mesh.scale.setScalar(b.size * Math.min(1, b.left * 3));
    }
  }
  close(): void {
    this.cube.dispose();
    for (const m of this.materials) m.dispose();
  }
}
