/// <reference lib="dom" />
/** A person or an animal of the 3D game, with the game's own loaders (libs/3d/character) and gestures. Drag to turn. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/controls/OrbitControls.d.ts"
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Beasts, type Kind, loadKind } from "../../../../../libs/3d/character/animals/beast.ts";
import { type Clip, CLIPS as BEAST_CLIPS, PERIOD } from "../../../../../libs/3d/character/animals/motion.ts";
import { Herd } from "../../../../../libs/3d/character/people/herd.ts";
import { loadKit } from "../../../../../libs/3d/character/people/kit.ts";
import type { Look } from "../../../../../libs/3d/character/people/outfit.ts";
import { type ClipName, CLIPS } from "../../../../../libs/3d/character/people/poser.ts";
import { h } from "../../../../../libs/web/dom.ts";

const ANIMALS = "./animals";
/** The age whose clothes are shown (the 3D game's crowds wear these too). */
const AGE = 6;

export class SolidView {
  readonly el = h("div", { class: "fig-solid" });
  private renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60);
  private controls = new OrbitControls(this.camera, this.renderer.domElement);
  private herd = new Herd();
  private beasts = new Map<string, Beasts>();
  private put: ((seconds: number) => void) | null = null;

  constructor() {
    const sun = new THREE.DirectionalLight(0xffe6c4, 0.95), ground = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshPhongMaterial({ color: 0x64784a }));
    sun.position.set(-3, 5, 3);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    this.scene.add(sun, new THREE.HemisphereLight(0xcfe0ff, 0x6b5638, 0.6), ground, this.herd.group);
    this.controls.target.set(0, 0.85, 0);
    this.camera.position.set(2.4, 2, 3.8);
    this.el.append(this.renderer.domElement);
    new ResizeObserver(() => {
      const w = this.el.clientWidth, high = this.el.clientHeight;
      if (!w || !high) return;
      this.renderer.setSize(w, high, false);
      this.camera.aspect = w / high;
      this.camera.updateProjectionMatrix();
    }).observe(this.el);
  }

  /** Loads a figure ("miner_male", "cow") and gives its gestures and how to show one. */
  async open(kind: "people" | "animals", name: string): Promise<{ gestures: string[]; play: (gesture: string, variant: number) => void }> {
    if (kind === "animals") {
      let beast = this.beasts.get(name);
      if (!beast) {
        const made: Kind = await loadKind(ANIMALS, name);
        this.beasts.set(name, beast = new Beasts(made, 1));
        this.scene.add(beast.group);
      }
      const shown = beast;
      this.aim(shown.kind.file.height / 2);
      return {
        gestures: [...BEAST_CLIPS],
        play: (g) => this.put = (t) => shown.put(0, 0, 0, 0, 1, g as Clip, t / (g === "calm" || g === "graze" ? PERIOD[g] : g === "run" ? 0.5 : 1)),
      };
    }
    const kit = await loadKit(), [trade, sex] = name.split("_"), stand = new THREE.Matrix4();
    this.aim(0.92);
    return {
      gestures: Object.keys(CLIPS),
      play: (g, v) => {
        const look = { sex, trade, age: AGE, v } as Look, clip = g as ClipName, { seconds } = kit.of(look).clips[clip];
        this.put = (t) => this.herd.put({ look, lod: 0, clip, cycle: t / seconds }, stand);
      },
    };
  }

  private aim(y: number): void {
    this.controls.target.y = y;
    this.camera.position.set(2.6, y + 1.2, 4.1);
  }

  /** One picture, `seconds` into the gesture. */
  draw(seconds: number): void {
    this.put?.(seconds);
    // what was not put is not drawn: only the figure shown stays
    this.herd.done();
    for (const b of this.beasts.values()) b.done();
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  stop(): void {
    this.put = null;
  }
}
