/** All that flies and glows, in cubes, what is marked on the ground, and the numbers over the monsters: three meshes, each drawn at once. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { NIGHT, type NightLight } from "./light.ts";

const CUBES = 3400, STAINS = 1300, SIGNS = 260, BITS = 1500;

const CUBE_VERTEX = `
attribute vec4 iAt; attribute vec4 iHue; attribute vec3 iTurn;
varying vec4 vHue; varying vec2 vGround; varying float vDeep; uniform vec4 uFar;
void main() {
  // iTurn: about the vertical, up from the ground, how many times longer that way
  vec3 p = position * iAt.w * vec3(iTurn.z, 1.0, 1.0), n = normal;
  // from behind they fly past the eye: smaller, and nothing right before it
  if (uFar.a > 0.5) p *= 0.6 * smoothstep(1.2, 4.5, -(viewMatrix * vec4(iAt.xyz, 1.0)).z);
  float a = cos(iTurn.y), b = sin(iTurn.y), c = cos(iTurn.x), s = sin(iTurn.x);
  p = vec3(a * p.x - b * p.z, p.y, b * p.x + a * p.z); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
  p += iAt.xyz;
  float shade = n.z > 0.5 ? 1.1 : 0.78 - 0.16 * n.x - 0.06 * n.y;
  vHue = vec4(iHue.rgb * mix(shade, 0.5 + 0.5 * shade + 0.1, iHue.a), iHue.a); vGround = p.xy;
  vec4 v = viewMatrix * vec4(p, 1.0);
  vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const CUBE_FRAGMENT = `
precision highp float;
varying vec4 vHue; varying vec2 vGround; varying float vDeep;
${NIGHT}
void main() { gl_FragColor = vec4(night(vHue.rgb, vGround, vDeep, vHue.a), 1.0); }`;
/** On the ground: a glow (0), a mark that fills (1 round, 2 long), a shade (3), a ring (4). */
const STAIN_VERTEX = `
attribute vec4 iAt; attribute vec4 iSize; attribute vec4 iHue;
varying vec2 vUv; varying vec4 vHue; varying vec4 vSize;
void main() {
  float c = cos(iAt.w), s = sin(iAt.w);
  vec2 q = position.xy * iSize.xy;
  vUv = position.xy; vHue = iHue; vSize = iSize;
  gl_Position = projectionMatrix * viewMatrix * vec4(iAt.xyz + vec3(c * q.x - s * q.y, s * q.x + c * q.y, 0.0), 1.0);
}`;
const STAIN_FRAGMENT = `
precision highp float;
varying vec2 vUv; varying vec4 vHue; varying vec4 vSize;
void main() {
  float d = length(vUv), k = 0.0, solid = 1.0;
  if (vSize.z < 0.5) { k = max(0.0, 1.0 - d); k *= k; solid = 0.0; }
  else if (vSize.z < 1.5) { if (d > 1.0) discard; float e = 0.12 / vSize.x; k = d > 1.0 - max(0.06, e) ? 1.0 : d < vSize.w ? 0.5 : 0.2; }
  else if (vSize.z < 2.5) { vec2 a = abs(vUv); k = a.y > 0.86 || a.x > 0.985 ? 1.0 : vUv.x * 0.5 + 0.5 < vSize.w ? 0.5 : 0.2; }
  else if (vSize.z < 3.5) { if (d > 1.0) discard; k = 1.0; }
  else { float w = vSize.w; k = smoothstep(1.0 - w, 1.0 - w * 0.4, d) * (1.0 - smoothstep(1.0 - w * 0.25, 1.0, d)); solid = 0.25; }
  k *= vHue.a;
  // (its light is added to what is there, its colour laid over it)
  gl_FragColor = vec4(vHue.rgb * k, k * solid);
}`;
const SIGN_VERTEX = `
attribute vec4 aLook; attribute vec3 aTint; uniform vec2 uView;
varying vec2 vLook; varying vec3 vTint;
void main() {
  vLook = aLook.xw; vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  gl_Position.x += aLook.y / uView.x * gl_Position.w; gl_PointSize = aLook.z;
}`;
const SIGN_FRAGMENT = `
precision highp float;
uniform sampler2D uSigns; varying vec2 vLook; varying vec3 vTint;
void main() {
  vec4 c = texture2D(uSigns, vec2((vLook.x + gl_PointCoord.x) / 12.0, gl_PointCoord.y));
  if (c.a * vLook.y < 0.3) discard;
  gl_FragColor = vec4(c.rgb * vTint, 1.0);
}`;
function signs(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!;
  canvas.width = 32 * 12, canvas.height = 32, g.font = "900 28px system-ui, sans-serif", g.textAlign = "center", g.textBaseline = "middle", g.lineJoin = "round";
  [..."0123456789+-"].forEach((c, i) => { g.strokeStyle = "#1a1020", g.lineWidth = 7, g.strokeText(c, i * 32 + 16, 17), g.fillStyle = "#fff", g.fillText(c, i * 32 + 16, 17); });
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false, t.minFilter = THREE.LinearFilter;
  return t;
}

export class Sparks {
  readonly group = new THREE.Group();
  private cubes: THREE.InstancedBufferGeometry;
  private stains: THREE.InstancedBufferGeometry;
  private signs = new THREE.BufferGeometry();
  private at: Record<string, Float32Array> = {};
  private own: { attribute: THREE.BufferAttribute; of: "cubes" | "stains" | "signs" }[] = [];
  private n = { cubes: 0, stains: 0, signs: 0 };
  private materials: THREE.ShaderMaterial[];
  readonly view = { value: new THREE.Vector2(1, 1) };
  /** How high the ground is: all is drawn over it. */
  lift: (x: number, y: number) => number = () => 0;
  // the bits that fall: where, how fast, how large, how long, their colour
  private bit = Array.from({ length: 12 }, () => new Float32Array(BITS));
  private turn = 0;
  private color = new THREE.Color();

  constructor(light: NightLight) {
    const uniforms = light as unknown as Record<string, THREE.IUniform>, list = (g: THREE.BufferGeometry, of: "cubes" | "stains" | "signs", name: string, size: number, most: number) => {
      const array = this.at[`${of} ${name}`] = new Float32Array(size * most), attribute = of === "signs" ? new THREE.BufferAttribute(array, size) : new THREE.InstancedBufferAttribute(array, size);
      attribute.setUsage(THREE.DynamicDrawUsage), g.setAttribute(name, attribute), this.own.push({ attribute, of });
    };
    const copy = (from: THREE.BufferGeometry) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(from.index), g.setAttribute("position", from.attributes.position), g.setAttribute("normal", from.attributes.normal); return g; };
    this.cubes = copy(new THREE.BoxGeometry(1, 1, 1)), this.stains = copy(new THREE.PlaneGeometry(2, 2));
    list(this.cubes, "cubes", "iAt", 4, CUBES), list(this.cubes, "cubes", "iHue", 4, CUBES), list(this.cubes, "cubes", "iTurn", 3, CUBES);
    list(this.stains, "stains", "iAt", 4, STAINS), list(this.stains, "stains", "iSize", 4, STAINS), list(this.stains, "stains", "iHue", 4, STAINS);
    list(this.signs, "signs", "position", 3, SIGNS), list(this.signs, "signs", "aLook", 4, SIGNS), list(this.signs, "signs", "aTint", 3, SIGNS);
    this.materials = [
      new THREE.ShaderMaterial({ vertexShader: CUBE_VERTEX, fragmentShader: CUBE_FRAGMENT, uniforms }),
      new THREE.ShaderMaterial({ vertexShader: STAIN_VERTEX, fragmentShader: STAIN_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      new THREE.ShaderMaterial({ vertexShader: SIGN_VERTEX, fragmentShader: SIGN_FRAGMENT, depthTest: false, depthWrite: false, transparent: true, uniforms: { uSigns: { value: signs() }, uView: this.view } }),
    ];
    const all = [new THREE.Mesh(this.cubes, this.materials[0]), new THREE.Mesh(this.stains, this.materials[1]), new THREE.Points(this.signs, this.materials[2])];
    all.forEach((m, i) => (m.frustumCulled = false, m.renderOrder = [0, 1, 6][i])), this.group.add(...all);
  }
  start(): void {
    this.n.cubes = this.n.stains = this.n.signs = 0;
  }
  cube(x: number, y: number, z: number, size: number, hue: THREE.Color, glow: number, turn = 0, up = 0, long = 1): void {
    if (this.n.cubes >= CUBES) return;
    const n = this.n.cubes++, a = this.at["cubes iAt"], h = this.at["cubes iHue"], t = this.at["cubes iTurn"];
    a[n * 4] = x, a[n * 4 + 1] = y, a[n * 4 + 2] = z + this.lift(x, y), a[n * 4 + 3] = size, h[n * 4] = hue.r, h[n * 4 + 1] = hue.g, h[n * 4 + 2] = hue.b, h[n * 4 + 3] = glow, t[n * 3] = turn, t[n * 3 + 1] = up, t[n * 3 + 2] = long;
  }
  /** A bar of cubes' stuff between two points. */
  bar(ax: number, ay: number, az: number, bx: number, by: number, bz: number, thick: number, hue: THREE.Color, glow: number): void {
    const dx = bx - ax, dy = by - ay, dz = bz - az, flat = Math.hypot(dx, dy);
    this.cube((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, thick, hue, glow, Math.atan2(dy, dx), Math.atan2(dz, flat), Math.hypot(flat, dz) / thick);
  }
  stain(shape: number, x: number, y: number, w: number, h: number, look: number, share: number, hue: THREE.Color, alpha: number, z = 0.03): void {
    if (this.n.stains >= STAINS) return;
    const n = this.n.stains++ * 4, a = this.at["stains iAt"], s = this.at["stains iSize"], c = this.at["stains iHue"];
    a[n] = x, a[n + 1] = y, a[n + 2] = z + this.lift(x, y), a[n + 3] = look, s[n] = w, s[n + 1] = h, s[n + 2] = shape, s[n + 3] = share, c[n] = hue.r, c[n + 1] = hue.g, c[n + 2] = hue.b, c[n + 3] = alpha;
  }
  /** `px`: how large on the picture; `sign`: 10 a plus. */
  number(x: number, y: number, z: number, value: number, px: number, hue: THREE.Color, alpha: number, sign = -1): void {
    let v = Math.max(1, Math.round(value)), count = v > 999 ? 4 : v > 99 ? 3 : v > 9 ? 2 : 1;
    const wide = px * 0.55, all = count + (sign >= 0 ? 1 : 0), p = this.at["signs position"], l = this.at["signs aLook"], t = this.at["signs aTint"];
    for (let i = all - 1; i >= 0 && this.n.signs < SIGNS; i--) {
      const n = this.n.signs++, c = count-- > 0 ? v % 10 : sign;
      v = Math.floor(v / 10);
      p[n * 3] = x, p[n * 3 + 1] = y, p[n * 3 + 2] = z + this.lift(x, y), l[n * 4] = c, l[n * 4 + 1] = (i - (all - 1) / 2) * wide * 2, l[n * 4 + 2] = px, l[n * 4 + 3] = alpha, t[n * 3] = hue.r, t[n * 3 + 1] = hue.g, t[n * 3 + 2] = hue.b;
    }
  }
  /** Bits thrown from there. `glow`: 0 stone, 1 fire. */
  throw(count: number, x: number, y: number, z: number, wide: number, fast: number, up: number, size: number, long: number, hue: string | THREE.Color, glow: number): void {
    const b = this.bit, c = this.color.set(hue as string);
    for (let k = 0; k < count; k++) {
      const i = this.turn = (this.turn + 1) % BITS, a = Math.random() * 6.283, r = Math.sqrt(Math.random()), v = fast * (0.4 + Math.random() * 0.8), m = 0.75 + Math.random() * 0.4;
      b[0][i] = x + Math.cos(a) * r * wide, b[1][i] = y + Math.sin(a) * r * wide, b[2][i] = z + Math.random() * 0.3, b[3][i] = Math.cos(a) * v, b[4][i] = Math.sin(a) * v, b[5][i] = up * (0.5 + Math.random() * 0.8);
      b[6][i] = size * (0.6 + Math.random() * 0.8), b[7][i] = b[8][i] = long * (0.6 + Math.random() * 0.6), b[9][i] = c.r * m, b[10][i] = c.g * m, b[11][i] = c.b * m, this.glows[i] = glow;
    }
  }
  private glows = new Float32Array(BITS);
  /** The bits as they are now, then all is handed to the graphics card. */
  end(dt: number): void {
    const [x, y, z, vx, vy, vz, size, left, whole, r, g, b] = this.bit, c = this.color;
    for (let i = 0; i < BITS; i++) {
      if (left[i] <= 0) continue;
      left[i] -= dt, vz[i] -= 13 * dt, x[i] += vx[i] * dt, y[i] += vy[i] * dt, z[i] += vz[i] * dt;
      if (z[i] < size[i] / 2 && vz[i] < 0) z[i] = size[i] / 2, vz[i] *= -0.4, vx[i] *= 0.5, vy[i] *= 0.5;
      c.setRGB(r[i], g[i], b[i]), this.cube(x[i], y[i], z[i], size[i] * Math.min(1, left[i] / whole[i] * 2.5), c, this.glows[i], x[i] * 3 + vx[i]);
    }
    for (const { attribute, of } of this.own) attribute.updateRange.count = this.n[of] * attribute.itemSize, attribute.needsUpdate = this.n[of] > 0;
    this.cubes.instanceCount = this.n.cubes, this.stains.instanceCount = this.n.stains, this.signs.setDrawRange(0, this.n.signs);
  }
  dispose(): void {
    this.cubes.dispose(), this.stains.dispose(), this.signs.dispose();
    (this.materials[2].uniforms.uSigns.value as THREE.Texture).dispose();
    for (const m of this.materials) m.dispose();
  }
}
