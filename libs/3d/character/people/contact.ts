/** The soft dark spot under the feet of everyone: one draw for the whole herd. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Most spots drawn, and their half width in metres. */
const ROOM = 1500, RADIUS = 0.42;

let shared: { geometry: THREE.BufferGeometry; material: THREE.Material } | undefined;

function parts() {
  if (shared) return shared;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!, fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(0,0,0,0.55)");
  fade.addColorStop(0.5, "rgba(0,0,0,0.3)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const geometry = new THREE.PlaneGeometry(RADIUS * 2, RADIUS * 2).rotateX(-Math.PI / 2).translate(0, 0.03, 0);
  const material = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return shared = { geometry, material };
}

export class Contact {
  private mesh?: THREE.InstancedMesh;
  private count = 0;

  constructor(private group: THREE.Group) {}

  put(matrix: THREE.Matrix4): void {
    if (!this.mesh) {
      const { geometry, material } = parts();
      this.mesh = new THREE.InstancedMesh(geometry, material, ROOM);
      this.mesh.frustumCulled = false;
      this.group.add(this.mesh);
    }
    if (this.count < ROOM) this.mesh.setMatrixAt(this.count++, matrix);
  }

  done(): void {
    if (!this.mesh) return;
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.count = 0;
  }

  clear(): void {
    if (this.mesh) this.group.remove(this.mesh);
    this.mesh = undefined;
  }
}
