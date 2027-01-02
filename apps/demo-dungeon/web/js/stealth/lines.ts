/** The rounds: plain straight lines on the ground, an arrow for the way it goes, a disc where it stops. All of it is faint, but the part before the guard shines. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Lookout } from "./guards.ts";
import { type Keeper, SWEEP, type Watch } from "./watch.ts";

/** Half as wide as a line, tiles; over the ground; from a line to the one beside it; from an arrow to the next. */
const HALF = 0.05, OVER = 0.05, BESIDE = 0.13, EVERY = 4;

/** Tiles of its way before a guard that shine, the last half of them less and less. */
const AHEAD = 7;

// aS: how far along the round it is
const VERTEX = `
attribute float aS;
varying float vS;
void main() { vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAGMENT = `
precision highp float;
uniform vec3 uColor; uniform float uAt; uniform float uLong; uniform float uAhead; uniform float uShine;
varying float vS;
void main() {
  float a = 0.2;
  // the second drawing: only what comes next
  if (uShine > 0.5) {
    a = 0.75 * (1.0 - smoothstep(0.5, 1.0, mod(vS - uAt, uLong) / max(uAhead, 0.001)));
    if (a < 0.02) discard;
  }
  gl_FragColor = vec4(uColor, a);
}`;
type Point = [number, number, number];

/** The line of one guard: all of it faint, and what lies before it bright. */
class Line {
  readonly group = new THREE.Group();
  private g = new THREE.BufferGeometry();
  private uniforms;
  /** How far along the round each corner is. */
  private corners: number[] = [];

  constructor(private k: Keeper, w: Watch, n: number, beside: number) {
    const at: number[] = [], along: number[] = [];
    let s0 = 0;
    const face = (s: (i: number) => number, ...p: Point[]) => {
      for (let i = 1; i < p.length - 1; i++) for (const q of [0, i, i + 1]) at.push(...p[q]), along.push(s0 + s(q));
    };
    const arrow = (s: number, x: number, y: number, z: number, a: number, size: number) =>
      face(() => s, ...[[1, 0], [-0.7, 0.85], [-0.7, -0.85]].map(([u, v]): Point => [x + (Math.cos(a) * u - Math.sin(a) * v) * size, y + (Math.sin(a) * u + Math.cos(a) * v) * size, z]));
    let ahead = AHEAD, whole = 1;
    if (k.round.length > 1) {
      const up = OVER + n * 0.02 + (k.guard?.gait === "fly" ? k.lift : 0), high = (x: number, y: number) => w.ground(x, y) + up;
      let since = EVERY / 2;
      k.round.forEach((from, i) => {
        const to = k.round[(i + 1) % k.round.length], long = Math.hypot(to.x - from.x, to.y - from.y), dx = (to.x - from.x) / long, dy = (to.y - from.y) / long, x0 = from.x + beside, y0 = from.y + beside;
        // flat on each tile, and up or down the side of a step
        const cuts = [-HALF], start = dx ? x0 : y0, way = dx + dy;
        for (let c = way > 0 ? Math.floor(start) + 1 : Math.ceil(start) - 1; (c - start) * way < long + HALF; c += way) if ((c - start) * way > -HALF) cuts.push((c - start) * way);
        cuts.push(long + HALF);
        const p = (s: number, side: number, z: number): Point => [x0 + dx * s - dy * side, y0 + dy * s + dx * side, z];
        this.corners.push(s0);
        let was: number | null = null;
        for (let c = 0; c < cuts.length - 1; c++) {
          const [s, e] = [cuts[c], cuts[c + 1]], m = (s + e) / 2, z = high(x0 + dx * m, y0 + dy * m);
          // (its ends stand over the corner: they are of the corner)
          const a = Math.max(0, s), b = Math.min(long, e);
          face((q) => q === 0 || q === 3 ? a : b, p(s, -HALF, z), p(e, -HALF, z), p(e, HALF, z), p(s, HALF, z));
          if (was !== null && was !== z) face(() => a, p(s, -HALF, was), p(s, HALF, was), p(s, HALF, z), p(s, -HALF, z));
          was = z;
        }
        for (let s = 1; s < long; s++) {
          if (++since < EVERY) continue;
          since = 0;
          const [x, y] = p(s, 0, 0);
          arrow(s, x, y, high(x, y) + 0.008, Math.atan2(dy, dx), 0.2);
        }
        if (from.stop) face(() => 0, ...disc(x0, y0, high(x0, y0) + 0.008, 0.19));
        s0 += long;
      });
      whole = s0;
    } else {
      // on the spot: the ways it looks, the next one bright; a look-out: how far it turns
      const { x, y } = k.round[0], a0 = k.turns[0], turning = k.guard ? "" : (k.sense as Lookout).turning;
      const ways = k.guard ? k.turns : turning === "still" ? [a0] : turning === "spin" ? [0, 1, 2, 3].map((i) => a0 + i * Math.PI / 2) : [a0 - SWEEP, a0 + SWEEP];
      ways.forEach((a, i) => {
        const px = x + Math.cos(a) * 0.72, py = y + Math.sin(a) * 0.72;
        arrow(i, px, py, w.ground(px, py) + OVER, a, 0.17);
      });
      ahead = k.guard ? 1 : 0, whole = ways.length;
    }
    this.g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    this.g.setAttribute("aS", new THREE.Float32BufferAttribute(along, 1));
    this.uniforms = { uColor: { value: new THREE.Color(k.sense.color) }, uAt: { value: 0 }, uLong: { value: whole }, uAhead: { value: ahead } };
    for (const shine of [0, 1]) {
      // (what is drawn at one place twice shows once: nearer only)
      const m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...this.uniforms, uShine: { value: shine } }, transparent: true, side: THREE.DoubleSide, depthFunc: THREE.LessDepth }));
      m.position.z = shine * 0.004, m.renderOrder = shine;
      this.group.add(m);
    }
    this.update();
  }
  /** Where the guard is on it. */
  update(): void {
    const { k, corners, uniforms: { uAt } } = this;
    if (!corners.length) return void (uAt.value = k.turned + 0.5);
    // away from its round, it comes back to where it left it
    if (!k.rail) return;
    const i = (k.at + corners.length - 1) % corners.length, from = k.round[i];
    uAt.value = corners[i] + Math.hypot(k.x - from.x, k.y - from.y);
  }
  dispose(): void {
    this.g.dispose();
    for (const m of this.group.children) ((m as THREE.Mesh).material as THREE.Material).dispose();
  }
}

export class Lines {
  readonly group = new THREE.Group();
  private all: Line[];

  constructor(w: Watch) {
    // two that share a way lie side by side
    const walks = w.keepers.filter((k) => k.round.length > 1);
    this.all = w.keepers.map((k) => new Line(k, w, Math.max(0, walks.indexOf(k)), k.round.length > 1 ? (walks.indexOf(k) - (walks.length - 1) / 2) * BESIDE : 0));
    this.group.add(...this.all.map((l) => l.group));
  }
  update(): void {
    for (const l of this.all) l.update();
  }
  dispose(): void {
    for (const l of this.all) l.dispose();
  }
}
const disc = (x: number, y: number, z: number, r: number) => Array.from({ length: 16 }, (_, i): Point => [x + Math.cos(i / 8 * Math.PI) * r, y + Math.sin(i / 8 * Math.PI) * r, z]);
