/// <reference lib="dom" />
/**
 * Effects of the "Effets" section, each one on or off with its options:
 * - sun shadows (shadow map, its box follows the view),
 * - colour grading (a post shader: saturation, contrast, warmth, vignette), with FXAA,
 * - ambient occlusion is baked in the ground's colours by `ChunkWorld` (`ao`), not here.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/postprocessing/EffectComposer.d.ts"
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/postprocessing/RenderPass.d.ts"
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/postprocessing/ShaderPass.d.ts"
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/shaders/FXAAShader.d.ts"
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import type { Daylight } from "../../../libs/3d-web/look/daylight.ts";
import { LIGHT } from "../../../libs/3d-web/look/light.ts";

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    saturation: { value: 1.2 },
    contrast: { value: 1.1 },
    warmth: { value: 0.3 },
    // split toning of the hour: dark tones, light tones (0.5 grey: unchanged), and the blue of the night
    shade: { value: new THREE.Color(0.5, 0.5, 0.5) },
    lit: { value: new THREE.Color(0.5, 0.5, 0.5) },
    moon: { value: 0 },
    vignette: { value: 0.4 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float saturation, contrast, warmth, vignette, moon;
    uniform vec3 shade, lit;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, saturation);
      col = (col - 0.5) * contrast + 0.5;
      col *= vec3(1.0 + warmth * 0.1, 1.0 + warmth * 0.02, 1.0 - warmth * 0.1);
      float tone = dot(col, vec3(0.299, 0.587, 0.114));
      // the night turns all to slate blue but the light of the fires
      float glow = smoothstep(0.14, 0.34, col.r - col.b) * smoothstep(0.3, 0.55, tone);
      col = mix(col, vec3(tone) * vec3(0.66, 0.88, 1.45), moon * (1.0 - glow));
      col *= 2.0 * mix(shade, lit, smoothstep(0.12, 0.5, tone));
      vec2 d = vUv - 0.5;
      col *= 1.0 - vignette * dot(d, d) * 1.6;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export interface ShadowOptions {
  /** Shadow map side, in pixels. */
  quality: number;
  /** Sun height over the horizon and its direction, in degrees. */
  height: number;
  turn: number;
}

export interface GradeOptions {
  saturation: number;
  contrast: number;
  warmth: number;
  vignette: number;
}

export class Effects {
  private composer: EffectComposer;
  private grade: ShaderPass;
  private fxaa: ShaderPass;
  private gradeOn = false;
  private shadowOn = false;
  private frame = 1;
  /** Towards the sun. */
  readonly sunDir = new THREE.Vector3();
  /** The hour's strength of the sun and of the sky against the golden afternoon (1). */
  private dayK = { sun: 1, sky: 1 };
  /** The warmth of the grading set by the page, before the night cools it. */
  private warmth0 = 0.3;

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private sun: THREE.DirectionalLight,
    private sky: THREE.HemisphereLight,
  ) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.shadow.bias = -0.0004;
    scene.add(sun.target);
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.grade = new ShaderPass(GradeShader);
    this.fxaa = new ShaderPass(FXAAShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(this.fxaa);
    this.setShadowOptions({ quality: 2048, height: 40, turn: 135 });
  }

  // ---------- shadows ----------

  get shadows(): boolean {
    return this.shadowOn;
  }

  set shadows(on: boolean) {
    this.shadowOn = on;
    this.sun.castShadow = on;
    // a shadow only takes away the sun's light: the sun gets stronger and the sky weaker, so it shows
    this.sun.intensity = (on ? LIGHT.sunOn : LIGHT.sunOff) * this.dayK.sun;
    this.sky.intensity = (on ? LIGHT.skyOn : LIGHT.skyOff) * this.dayK.sky;
  }

  /** The light of the hour: colours, strengths and the direction of the sun (or the moon). */
  setDaylight(d: Daylight): void {
    this.dayK.sun = d.sunK;
    this.dayK.sky = d.skyK;
    this.sun.color.copy(d.sun);
    this.sky.color.copy(d.sky);
    this.sky.groundColor.copy(d.ground);
    this.sunDir.copy(d.dir);
    this.shadows = this.shadowOn; // sets the strengths again
    // the hour cools or warms the page's own grading
    const u = this.grade.uniforms as { warmth: { value: number }; moon: { value: number }; shade: { value: THREE.Color }; lit: { value: THREE.Color } };
    u.warmth.value = this.warmth0 * (1 - d.night) + d.warm;
    u.moon.value = 0.8 * d.night;
    u.shade.value.copy(d.shade);
    u.lit.value.copy(d.lit);
  }

  setShadowOptions(o: ShadowOptions): void {
    const h = THREE.MathUtils.degToRad(o.height), t = THREE.MathUtils.degToRad(o.turn);
    this.sunDir.set(Math.cos(h) * Math.cos(t), Math.sin(h), Math.cos(h) * Math.sin(t));
    if (this.sun.shadow.mapSize.x !== o.quality) {
      this.sun.shadow.mapSize.set(o.quality, o.quality);
      // a new map of the new size is made at the next shadow render
      const shadow = this.sun.shadow as unknown as { map: THREE.WebGLRenderTarget | null };
      shadow.map?.dispose();
      shadow.map = null;
    }
  }

  /**
   * Each frame: the sun shines from its direction on the view's target, and its
   * shadow box covers what the camera sees around it (wider when it is higher).
   */
  follow(target: THREE.Vector3, reach: number): void {
    const half = Math.max(30, reach);
    // about two texels: more would take the shadow of what is low, the people first
    this.sun.shadow.normalBias = (half * 4) / this.sun.shadow.mapSize.x;
    this.sun.target.position.copy(target);
    this.sun.position.copy(target).addScaledVector(this.sunDir, half * 3);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -half;
    cam.right = cam.top = half;
    cam.near = 1;
    cam.far = half * 6;
    cam.updateProjectionMatrix();
  }

  // ---------- grading ----------

  set grading(on: boolean) {
    this.gradeOn = on;
  }

  setGrade(o: GradeOptions): void {
    const u = this.grade.uniforms;
    u.saturation.value = o.saturation;
    u.contrast.value = o.contrast;
    u.warmth.value = o.warmth;
    this.warmth0 = o.warmth;
    u.vignette.value = o.vignette;
  }

  resize(w: number, h: number): void {
    const pr = this.renderer.getPixelRatio();
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.fxaa.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
  }

  render(): void {
    // the sun stands still and the wind is soft: its shadows are drawn every other frame
    this.renderer.shadowMap.autoUpdate = false;
    this.frame = (this.frame + 1) % 2;
    if (this.frame === 0) this.renderer.shadowMap.needsUpdate = true;
    if (this.gradeOn) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
