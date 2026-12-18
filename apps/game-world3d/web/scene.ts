/// <reference lib="dom" />
/** three.js view of a terrain region: one column per sample, one cone per item, one box per building tile. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/controls/OrbitControls.d.ts"
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { MapRegion } from "@iso-engine/generator/map/types.ts";
import { Actors, type Ground } from "./actors.ts";

/** Height of one tile level, in tile widths, and of the whole relief at most (at height 1). */
const LEVEL = 0.35;
const MAX_RELIEF = 30;
/** Wall colours of the buildings, picked by building number. */
const WALLS = [0xe8dcc4, 0xd9c7a7, 0xc9a27e, 0xf2efe6, 0xb88a6a, 0xd6d0c4];

export class Scene3D {
  readonly actors = new Actors();
  private renderer = new THREE.WebGLRenderer({ antialias: true });
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 1, 4000);
  private controls: OrbitControls;
  private ground: THREE.InstancedMesh | null = null;
  private plants: THREE.InstancedMesh | null = null;
  private houses: THREE.InstancedMesh | null = null;
  private box = new THREE.BoxGeometry(1, 1, 1);
  private cone = new THREE.ConeGeometry(0.4, 1.4, 5);

  constructor(private host: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x87b6d9);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x445533, 0.75));
    const sun = new THREE.DirectionalLight(0xffffff, 0.6);
    sun.position.set(1, 2, 0.5);
    this.scene.add(sun);
    this.scene.add(this.actors.group);
    this.camera.position.set(150, 140, 150);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI / 2.1;
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.actors.update(performance.now() / 1000);
      this.renderer.render(this.scene, this.camera);
    });
  }

  set spin(on: boolean) {
    this.controls.autoRotate = on;
  }

  private resize(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** `building`: building number + 1 of each sample (0 = none), from the city; null = no city. */
  show(r: MapRegion, height: number, withItems: boolean, waterLvl: number, building: Uint16Array | null = null): void {
    for (const mesh of [this.ground, this.plants, this.houses]) {
      if (!mesh) continue;
      this.scene.remove(mesh);
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
    const n = r.size * r.size;
    const lvl = r.fields.lvl;
    let min = Infinity, max = -Infinity, items = 0;
    for (let i = 0; i < n; i++) {
      if (lvl[i] < min) min = lvl[i];
      if (lvl[i] > max) max = lvl[i];
      if (r.item[i] >= 0) items++;
    }
    // tall worlds are squeezed, so they stay a landscape and not a wall
    const unit = height * Math.min(LEVEL, MAX_RELIEF / Math.max(1, max - min));
    const top = (i: number) => (Math.round(lvl[i]) - Math.round(min)) * unit + 1;
    const half = r.size / 2;
    const m = new THREE.Matrix4();
    const color = new THREE.Color();

    this.ground = new THREE.InstancedMesh(this.box, new THREE.MeshLambertMaterial(), n);
    for (let i = 0; i < n; i++) {
      const x = (i % r.size) - half, z = Math.floor(i / r.size) - half, h = top(i);
      m.makeScale(1, h, 1).setPosition(x, h / 2, z);
      this.ground.setMatrixAt(i, m);
      this.ground.setColorAt(i, color.setRGB(r.rgb[i * 3] / 255, r.rgb[i * 3 + 1] / 255, r.rgb[i * 3 + 2] / 255));
    }
    this.scene.add(this.ground);

    // buildings: 2 to 4 tiles high, one colour per building
    this.houses = null;
    const built = building ? building.reduce((a, b) => a + (b ? 1 : 0), 0) : 0;
    if (building && built) {
      this.houses = new THREE.InstancedMesh(this.box, new THREE.MeshLambertMaterial(), built);
      let k = 0;
      for (let i = 0; i < n; i++) {
        const b = building[i];
        if (!b) continue;
        const h = 2 + ((b * 7) % 3), base = top(i);
        m.makeScale(1, h, 1).setPosition((i % r.size) - half, base + h / 2, Math.floor(i / r.size) - half);
        this.houses.setMatrixAt(k, m);
        this.houses.setColorAt(k++, color.setHex(WALLS[b % WALLS.length]));
      }
      this.scene.add(this.houses);
    }

    // characters walk on dry land (peak type 1 is a river) outside the buildings, and appear away from the edges
    const ground: Ground = {
      size: r.size,
      top: Float32Array.from({ length: n }, (_, i) => top(i)),
      lvl: Int32Array.from({ length: n }, (_, i) => Math.round(lvl[i])),
      dry: Uint8Array.from({ length: n }, (_, i) => +(Math.floor(r.fields.fLvl[i]) >= waterLvl && r.peakType[i] !== 1 && !building?.[i])),
      spawn: [],
    };
    const margin = Math.floor(r.size / 8);
    for (let z = margin; z < r.size - margin; z++) {
      for (let x = margin; x < r.size - margin; x++) {
        if (ground.dry[z * r.size + x]) ground.spawn.push(z * r.size + x);
      }
    }
    this.actors.place(ground);

    this.plants = null;
    if (!withItems || !items || r.step > 2) return;
    this.plants = new THREE.InstancedMesh(this.cone, new THREE.MeshLambertMaterial({ color: 0x2f6b34 }), items);
    let k = 0;
    for (let i = 0; i < n; i++) {
      if (r.item[i] < 0) continue;
      m.makeTranslation((i % r.size) - half, top(i) + 0.7, Math.floor(i / r.size) - half);
      this.plants.setMatrixAt(k++, m);
    }
    this.scene.add(this.plants);
  }
}
