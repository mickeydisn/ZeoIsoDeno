/// <reference lib="dom" />
/**
 * Voxel Environment meshes in three.js: `envGeometry` (EnvMesh -> BufferGeometry,
 * for any app that shows the models in 3D, e.g. Voxel Environment) and
 * `EnvOrbitView` (a canvas with an orbit camera over one tile, the Voxel
 * Environment app's 3D view).
 *
 * The engine's frame is z-up (x, y on the ground, in tiles); three.js is
 * y-up: model (x, y, z) -> three (x, z, -y).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/controls/OrbitControls.d.ts"
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { EnvLight, EnvMesh } from "@iso-engine/asset/voxelEnv/types.ts";
import { DEFAULT_LIGHT } from "@iso-engine/asset/voxelEnv/render.ts";

/** Model frame (z-up) -> three.js frame (y-up), in place. */
function toYUp(src: Float32Array): Float32Array {
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) out[i] = src[i], out[i + 1] = src[i + 2], out[i + 2] = -src[i + 1];
  return out;
}

/** A three.js geometry of the mesh (flat faces, colour per vertex). */
export function envGeometry(mesh: EnvMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(toYUp(mesh.positions), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(toYUp(mesh.normals), 3));
  g.setAttribute("color", new THREE.BufferAttribute(mesh.colors, 3));
  g.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  g.computeBoundingSphere();
  return g;
}

/** The engine's light as three.js lights (same sky, ground and sun, the sun in the NE view's frame). */
export function envLights(light: EnvLight = DEFAULT_LIGHT): THREE.Light[] {
  const c = (v: number[]) => new THREE.Color(v[0], v[1], v[2]);
  const hemi = new THREE.HemisphereLight(c(light.sky), c(light.ground), light.skyIntensity);
  const sun = new THREE.DirectionalLight(c(light.sun), light.sunIntensity);
  sun.position.set(light.sunDir[0], light.sunDir[2], -light.sunDir[1]);
  return [hemi, sun];
}

/** A canvas showing one mesh on its tile, with an orbit camera; draws only when something changes. */
export class EnvOrbitView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private object: THREE.Mesh | null = null;
  private material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private resize: ResizeObserver;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(globalThis.devicePixelRatio || 1);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    // From the NE view's side: the game's camera looks along (1, 1, -0.82) in the model frame.
    this.camera.position.set(-2.4, 2.2, 2.4);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0.5, 0);
    this.controls.addEventListener("change", () => this.draw());
    for (const l of envLights()) this.scene.add(l);
    // The tile: a 1 x 1 square, its centre under the model's origin.
    const tile = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
      new THREE.LineBasicMaterial({ color: 0x5a7fd0 }),
    );
    this.scene.add(tile);
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas);
    this.fit();
  }

  private fit() {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  /**
   * Shows `mesh` (replaces the previous one); aims at its middle height.
   * `frame`: aim at the middle of the mesh and move the camera back to see all of it (a whole
   * building, wider than a tile); the camera keeps its direction.
   */
  setMesh(mesh: EnvMesh, frame = false) {
    if (this.object) {
      this.scene.remove(this.object);
      this.object.geometry.dispose();
    }
    this.object = new THREE.Mesh(envGeometry(mesh), this.material);
    this.scene.add(this.object);
    let top = 0;
    for (let i = 2; i < mesh.positions.length; i += 3) top = Math.max(top, mesh.positions[i]);
    if (frame && mesh.positions.length) {
      // Bounds in the model frame (x, y on the ground, z up), then the three.js frame (x, z, -y).
      const lo = [Infinity, Infinity, 0], hi = [-Infinity, -Infinity, top];
      for (let i = 0; i < mesh.positions.length; i += 3) {
        for (let k = 0; k < 2; k++) {
          lo[k] = Math.min(lo[k], mesh.positions[i + k]);
          hi[k] = Math.max(hi[k], mesh.positions[i + k]);
        }
      }
      const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, cz = top / 2;
      const radius = Math.max(0.8, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], top) / 2);
      const dir = this.camera.position.clone().sub(this.controls.target).normalize();
      this.controls.target.set(cx, cz, -cy);
      this.camera.position.copy(this.controls.target).addScaledVector(dir, (radius * 1.05) / Math.sin((this.camera.fov * Math.PI) / 360) / Math.min(1, this.camera.aspect));
      this.camera.far = Math.max(50, radius * 24);
      this.camera.updateProjectionMatrix();
    } else {
      this.controls.target.set(0, Math.max(0.2, top / 2), 0);
    }
    this.controls.update();
    this.draw();
  }

  draw() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.resize.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
