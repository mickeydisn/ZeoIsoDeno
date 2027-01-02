/**
 * The town on the screen: the mesh of the engine, ground and all, that rises in the beats of the game as in « Mes belles arènes »
 * (scene.ts) and is seen through before the hero; the lamps.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Packed } from "../pack.ts";
import { VERTEX } from "../scene.ts";
import { type Lamp, Lights, NIGHT, type NightLight } from "./light.ts";
import type { Night } from "./night.ts";
import { SAYS } from "./table.ts";
import type { Cells, Ground } from "./ground.ts";

/** Before the hero on the screen what stands is seen through; the hero in the view, and whether that is done. */
const THROUGH = `
uniform vec4 uEye;
void through(vec3 view, float high) {
  if (uEye.w < 0.5 || high < 0.12 || view.z < uEye.z + 0.35) return;
  float way = uFar.a > 0.5 ? smoothstep(min(2.5, -0.45 * uEye.z), min(3.6, -0.65 * uEye.z), -view.z) : 1.0;
  float r = uFar.a > 0.5 ? length((view.xy * uEye.z / view.z - uEye.xy) / vec2(1.3, 1.4)) : length((view.xy - uEye.xy) / vec2(2.1, 2.3));
  vec2 c = mod(floor(gl_FragCoord.xy), 2.0);
  float grain = (c.x * 2.0 + c.y * 3.0 - c.x * c.y * 4.0 + 0.5) / 4.0;
  if (max(0.13, smoothstep(0.65, 1.0, r)) * way < grain) discard;
}`;
const BUILT = `
precision highp float;
varying vec3 vColor; varying vec3 vView; varying float vUp; varying float vHigh; varying float vCut; varying vec2 vGround;
${NIGHT}${THROUGH}
void main() {
  if (vCut > 0.0) discard;
  through(vView, vUp);
  // a pale warm pane has a light behind it
  float glow = step(0.2, vUp) * step(0.8, vColor.r) * step(0.58, vColor.g) * step(vColor.g, 0.9) * step(0.24, vColor.r - vColor.b);
  vec3 c = night(vColor, vGround, -vView.z, glow);
  // what is high catches the moon
  c += vColor * vec3(0.05, 0.08, 0.16) * smoothstep(1.0, 6.0, vHigh) * (1.0 - glow);
  gl_FragColor = vec4(c, 1.0);
}`;
export class TownView {
  readonly group = new THREE.Group();
  readonly eye = { value: new THREE.Vector4() };
  /** Seconds since the mesh was last made: what is new in it rises. */
  readonly time = { value: 0 };
  private lights = new Lights();
  private built: THREE.ShaderMaterial;
  private mesh: THREE.Mesh | null = null;
  /** How high what stands is, by tile. */
  private tops = new Map<number, number>();
  /** The middle of the town and how wide it is, tiles; its lowest ground. */
  readonly middle = { x: 0, y: 0 };
  span = 20;
  lowest = 0;
  private lamps: Lamp[] = [];
  private stale = 0;

  constructor(light: NightLight, private ground: Ground) {
    light.uLight.value = this.lights.map;
    const shared = { ...light as unknown as Record<string, THREE.IUniform>, uEye: this.eye };
    this.built = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: BUILT, uniforms: { ...shared, uTime: this.time }, side: THREE.DoubleSide });
  }

  /** The mesh of the engine, anew: what is new in it rises from now. */
  set(p: Packed): void {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p.position, 3)), g.setAttribute("aColor", new THREE.BufferAttribute(p.color, 4, true));
    g.setAttribute("aTile", new THREE.BufferAttribute(p.tile, 4)), g.setIndex(new THREE.BufferAttribute(p.index, 1));
    if (this.mesh) this.group.remove(this.mesh), this.mesh.geometry.dispose();
    this.mesh = new THREE.Mesh(g, this.built), this.mesh.frustumCulled = false, this.group.add(this.mesh);
    this.time.value = 0, this.tops.clear(), this.lowest = 0;
    for (let i = 0; i < p.position.length; i += 3) {
      const x = p.position[i], y = p.position[i + 1], z = p.position[i + 2], at = this.ground.tile(x - 0.01, y - 0.01);
      if (z > (this.tops.get(at) ?? -99)) this.tops.set(at, z);
    }
    for (const l of this.ground.level) this.lowest = Math.min(this.lowest, l * 0.32);
    // (the town is what the fence holds: the ground goes much farther)
    let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    for (const r of this.ground.runs) x0 = Math.min(x0, r.ax), x1 = Math.max(x1, r.bx), y0 = Math.min(y0, r.ay), y1 = Math.max(y1, r.by);
    this.middle.x = (x0 + x1) / 2, this.middle.y = (y0 + y1) / 2, this.span = Math.max(x1 - x0, y1 - y0) + 6;
  }
  /** How high it stands on these tiles, over the ground at (x, y). */
  tallOf(cells: Cells, x: number, y: number): number {
    const base = this.ground.height(x, y);
    let top = base + 1;
    for (let i = 0; i < cells.length; i += 2) top = Math.max(top, this.tops.get(this.ground.tile(cells[i], cells[i + 1])) ?? 0);
    return top - base;
  }

  /** `dt`: seconds of the night; the lamps of what stands, and of the ways in. */
  update(night: Night, dt: number, now: number): void {
    this.time.value += dt;
    const { lamps } = this;
    let n = 0, glows = false;
    const lamp = (x: number, y: number, r: number, color: string, on: number) => {
      const l = lamps[n] ??= { x: 0, y: 0, r: 0, color: new THREE.Color(), on: -1 };
      if (l.x !== x || l.y !== y || l.r !== r || Math.abs(l.on - on) > 0.04) l.x = x, l.y = y, l.r = r, l.on = on, l.color.set(color), glows = true;
      n++;
    };
    lamp(night.heart.x, night.heart.y, 7.5, "#ffc468", 0.75);
    for (const b of night.blocks) lamp(b.x, b.y, 3.5 + Math.max(b.w, b.d), SAYS[b.power].color, b.down ? 0.1 : 0.55 * Math.min(1, b.since));
    for (const g of night.ground.gates) {
      const warns = night.waves.warns && night.waves.gate === g.side && night.passing < 0;
      lamp(g.x, g.y, warns ? 10 : 8, warns ? "#ff2a1a" : "#ffc070", warns ? 0.65 + 0.35 * Math.abs(Math.sin(now * 5)) : 0.9);
    }
    for (let i = 0; i < night.ground.runs.length; i += 4) {
      const r = night.ground.runs[i];
      lamp((r.ax + r.bx) / 2, (r.ay + r.by) / 2, 2.8, "#ff9a3c", 0.6);
    }
    if (lamps.length > n) lamps.length = n, glows = true;
    // (the map of the lights is drawn anew only while one changes, one picture in three)
    if (glows && this.stale++ % 3 === 0) this.lights.draw(lamps);
  }
  dispose(): void {
    this.mesh?.geometry.dispose(), this.built.dispose(), this.lights.dispose();
  }
}
