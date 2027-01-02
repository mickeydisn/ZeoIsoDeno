/** The smoke and the chips of what is built, with the very drawings of the game (growEffect/draw.ts): one point each. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { drawShape, puffAt, SMOKE } from "@iso-engine/generator/building/growEffect/mod.ts";
import type { Puff } from "./sites.ts";

/** Px at zoom 1 of the game for one tile unit across the screen: half a tile is 32 px wide there. */
const PX = 32 * Math.SQRT2;
/** A cloud on the sheet: px of its cell, its size in it; how many ages of it, how many ways it is turned. */
const CELL = 128, SIZE = 38, AGES = 8, TURNS = 2;
const MOST = 3000;

/** The clouds, drawn once: a row for each tint and way, whole on the left, in pieces on the right. */
function sheet(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!;
  canvas.width = CELL * AGES, canvas.height = CELL * SMOKE.length * TURNS;
  SMOKE.forEach(({ base }, tint) => {
    for (let turn = 0; turn < TURNS; turn++) for (let age = 0; age < AGES; age++) {
      drawShape(g, { kind: "shape", id: "", look: "dust", x: 0, y: 0, up: 0, alpha: 1, size: SIZE, color: base, dx: turn + 0.5, dy: age / (AGES - 1) }, (age + 0.5) * CELL, (tint * TURNS + turn + 0.5) * CELL, 1);
    }
  });
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false, t.premultiplyAlpha = true;
  return t;
}

const VERTEX = `
attribute vec4 aLook; attribute vec3 aTint;
varying vec4 vLook; varying vec3 vTint;
void main() {
  vLook = aLook; vTint = aTint;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aLook.z;
}`;
// aLook: the column and the row of the cloud (row under 0: a chip, turned by the column), px across, alpha
const FRAGMENT = `
precision highp float;
uniform sampler2D uSheet;
varying vec4 vLook; varying vec3 vTint;
void main() {
  if (vLook.y < 0.0) {
    vec2 p = gl_PointCoord - 0.5;
    float c = cos(vLook.x), s = sin(vLook.x);
    p = abs(vec2(c * p.x + s * p.y, c * p.y - s * p.x));
    if (p.x > 0.4 || p.y > 0.24) discard;
    vec3 rgb = p.x > 0.33 || p.y > 0.17 ? vec3(0.2, 0.12, 0.06) : vTint;
    gl_FragColor = vec4(rgb, 1.0) * vLook.w;
  } else gl_FragColor = texture2D(uSheet, (vLook.xy + gl_PointCoord) / vec2(${AGES}.0, ${SMOKE.length * TURNS}.0)) * vLook.w;
  if (gl_FragColor.a < 0.01) discard;
}`;

export class Clouds {
  readonly points: THREE.Points;
  private at = new Float32Array(MOST * 3);
  private looks = new Float32Array(MOST * 4);
  private tints = new Float32Array(MOST * 3);
  private material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uSheet: { value: null } }, transparent: true, premultipliedAlpha: true, depthWrite: false });
  private color = new THREE.Color();

  /** `out`: toward the eye; `up`: up the screen. */
  constructor(private out: THREE.Vector3, private up: THREE.Vector3) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.at, 3));
    g.setAttribute("aLook", new THREE.BufferAttribute(this.looks, 4));
    g.setAttribute("aTint", new THREE.BufferAttribute(this.tints, 3));
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false, this.points.renderOrder = 5, this.points.visible = false;
  }

  /** The clouds there are at `time`; `zoom`: px drawn for one unit. How many. */
  draw(puffs: readonly Puff[], time: number, zoom: number): number {
    const { at, looks, tints, out, up, points } = this, seen = [];
    for (const [i, p] of puffs.entries()) {
      const s = puffAt(p, i, time);
      if (s && seen.length < MOST) seen.push({ s, z: p.z, far: s.x + s.y - (s.near ?? 0) });
    }
    // the farthest first
    seen.sort((a, b) => b.far - a.far);
    seen.forEach(({ s, z }, n) => {
      // before what it hides, as the game orders them
      const near = 0.9 + 0.6 * (1.1 + (s.near ?? 0)), high = s.up / PX, chip = s.look === "chip";
      at.set([s.x + out.x * near + up.x * high, s.y + out.y * near + up.y * high, z + out.z * near + up.z * high], n * 3);
      const tint = Math.max(0, SMOKE.findIndex((k) => k.base === s.color)), k = zoom / PX;
      looks.set(chip ? [s.dx ?? 0, -1, s.size * 1.6 * k, s.alpha] : [Math.round((s.dy ?? 0) * (AGES - 1)), tint * TURNS + ((s.dx ?? 0) % 2 < 1 ? 0 : 1), s.size * CELL / SIZE * k, s.alpha], n * 4);
      if (chip) this.color.set(s.color), tints.set([this.color.r, this.color.g, this.color.b], n * 3);
    });
    points.visible = seen.length > 0;
    if (!seen.length) return 0;
    this.material.uniforms.uSheet.value ??= sheet();
    points.geometry.setDrawRange(0, seen.length);
    for (const name of ["position", "aLook", "aTint"]) (points.geometry.attributes[name] as THREE.BufferAttribute).needsUpdate = true;
    return seen.length;
  }
}
