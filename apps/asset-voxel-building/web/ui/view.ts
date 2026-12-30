/// <reference lib="dom" />
/**
 * One building in 3D as the game draws it: the same mesh (placeable), the same wall materials (wallFx),
 * the moving parts, fires and smoke, an orbit camera, the game's camera and a night.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/controls/OrbitControls.d.ts"
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { BuildingMesh } from "@iso-game/3d/buildings.ts";
import { footprintSize, placeable } from "@iso-game/3d/placeable.ts";
import { addWallTexture } from "@iso-game/3d/wallFx.ts";
import { WALL_NIGHT } from "@iso-game/3d/night.ts";
import { TOP_FOV, TOP_PITCH } from "@iso-game/3d/topview.ts";
import { isoFaces } from "@iso-engine/generator/voxelBuilding/placeable/iso/sheet.ts";
import { MovingParts } from "../../../../libs/3d/movingParts.ts";
import { byId } from "../../../../libs/web/dom.ts";

function geometry(m: Pick<BuildingMesh, "positions" | "normals" | "colors" | "fx" | "index">): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(m.fx, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return g;
}

/** The faces of the iso sheet of `id`, flat, with the dark lines where they meet. */
function cartoon(id: string): THREE.Mesh {
  const at: number[] = [], colors: number[] = [];
  for (const f of isoFaces(id)) {
    for (let i = 2; i < f.pts.length; i++) {
      // map frame (z up) -> page (y up): a mirror, so the triangle turns the other way
      for (const p of [f.pts[0], f.pts[i], f.pts[i - 1]]) at.push(p[0], p[2], p[1]), colors.push(...f.color);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, FLAT);
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 35), EDGE));
  return mesh;
}
const FLAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), EDGE = new THREE.LineBasicMaterial({ color: 0x3a2c30 });

export class BuildingView {
  /** Shown with the look of Iso game 2. */
  private iso = false;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
  private controls: OrbitControls;
  private sun = new THREE.DirectionalLight(0xffe0b4, 3.3);
  private sky = new THREE.HemisphereLight(0xa9c8f2, 0x6b5638, 0.75);
  private material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x0a0a0a });
  private mesh: THREE.Mesh | null = null;
  private moving: MovingParts;
  private fill = byId<HTMLInputElement>("fill");
  private working = byId<HTMLInputElement>("working");
  private night = byId<HTMLInputElement>("night");
  private id = "";

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(devicePixelRatio || 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    addWallTexture(this.material);
    const movingMaterial = this.material.clone();
    addWallTexture(movingMaterial, true);
    this.moving = new MovingParts(movingMaterial);
    this.sun.position.set(-5, 9, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    this.sun.shadow.bias = -0.002;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.MeshPhongMaterial({ color: 0x7d9455 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    this.scene.add(this.sun, this.sky, ground, this.moving.group);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    new ResizeObserver(() => {
      const box = canvas.parentElement!;
      this.renderer.setSize(box.clientWidth, box.clientHeight, false);
      this.camera.aspect = box.clientWidth / box.clientHeight;
      this.camera.updateProjectionMatrix();
    }).observe(canvas.parentElement!);
    this.fill.addEventListener("input", () => this.build());
    this.night.addEventListener("change", () => this.light());
    byId("turnLeft").addEventListener("click", () => this.turn(-1));
    byId("turnRight").addEventListener("click", () => this.turn(1));
    byId("gameCam").addEventListener("click", () => this.frame(true));
    this.light();
    const loop = (t: number) => {
      this.moving.setWorking(() => this.working.checked);
      this.moving.update(t / 1000, { x: 0, z: 0 });
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** Shows the building `id`, the camera set back on it. */
  show(id: string, iso = false): void {
    this.id = id, this.iso = iso;
    this.build();
    this.frame(false);
  }

  /** Back to day: the flat look has no night. */
  day(): void {
    if (this.night.checked) this.night.checked = false, this.light();
  }

  /** The mesh again (another building, another stock level, an edit). */
  build(): void {
    if (this.mesh) this.scene.remove(this.mesh), this.mesh.geometry.dispose();
    this.moving.add(1, new THREE.Vector3(), [], []);
    if (this.iso) {
      this.mesh = cartoon(this.id);
      this.mesh.castShadow = true;
      return void this.scene.add(this.mesh);
    }
    const b = placeable(this.id, { x: 0, y: 0, r: 0, seed: 1, fill: Math.round(+this.fill.value * 100), split: true });
    this.mesh = new THREE.Mesh(geometry(b), this.material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);
    const parts = (b.moving ?? []).map((q) => ({ ...q, geometry: geometry(q) }));
    this.moving.add(1, new THREE.Vector3(), parts, []);
  }

  private frame(game: boolean): void {
    const { w, h } = footprintSize(this.id), side = Math.max(w, h, 1);
    const mid = new THREE.Vector3((Math.max(w, 1) - 1) / 2, 0.4, (Math.max(h, 1) - 1) / 2);
    this.camera.fov = game ? TOP_FOV : 35;
    this.camera.updateProjectionMatrix();
    const pitch = THREE.MathUtils.degToRad(game ? TOP_PITCH : 32), d = (side + 2) * (game ? 2.6 : 1.8);
    const yaw = game ? 0 : Math.PI / 4;
    this.controls.target.copy(mid);
    this.camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d).add(mid);
  }

  private turn(way: number): void {
    const t = this.controls.target;
    this.camera.position.sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), way * Math.PI / 2).add(t);
  }

  private light(): void {
    const night = this.night.checked;
    WALL_NIGHT.value = night ? 1 : 0;
    this.sun.intensity = night ? 0.5 : 3.3, this.sun.color.set(night ? 0x8fa6ff : 0xffe0b4);
    this.sky.intensity = night ? 0.35 : 0.75;
    this.renderer.toneMappingExposure = night ? 0.9 : 0.72;
    this.renderer.setClearColor(night ? 0x131a2e : 0xbcd3df);
  }
}
