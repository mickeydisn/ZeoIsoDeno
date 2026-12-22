/// <reference lib="dom" />
/** The fire and smoke of the launch: soft round sprites turned to the camera, the long flame and its light on the ground. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

const VERTEX = /* glsl */ `
attribute float aSize, aAlpha, aWarm;
uniform float uHalf;
varying float vAlpha, vWarm;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * projectionMatrix[1][1] * uHalf / max(1.0, -mv.z);
  vAlpha = aAlpha;
  vWarm = aWarm;
}
`;

const FRAGMENT = /* glsl */ `
varying float vAlpha, vWarm;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a = vAlpha * smoothstep(0.5, 0.08, length(q));
  if (a < 0.01) discard;
  // lit from above, warm near the flame
  vec3 grey = vec3(0.78, 0.76, 0.74) + (0.5 - gl_PointCoord.y) * 0.22;
  gl_FragColor = vec4(mix(grey, vec3(1.0, 0.62, 0.28), vWarm), a);
}
`;

/** `n` sprites whose place, size, opacity and warmth are set each frame. */
export class Sprites {
  readonly points: THREE.Points;
  private u = { uHalf: { value: 360 } };
  private attr: Record<"position" | "aSize" | "aAlpha" | "aWarm", THREE.BufferAttribute>;

  constructor(n: number) {
    const make = (size: number) => new THREE.BufferAttribute(new Float32Array(n * size), size);
    this.attr = { position: make(3), aSize: make(1), aAlpha: make(1), aWarm: make(1) };
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(this.attr)) g.setAttribute(name, a);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
  }

  put(i: number, x: number, y: number, z: number, size: number, alpha: number, warm: number): void {
    this.attr.position.setXYZ(i, x, y, z);
    this.attr.aSize.setX(i, size);
    this.attr.aAlpha.setX(i, alpha);
    this.attr.aWarm.setX(i, warm);
  }

  /** After the `put`s; `half`: half the picture's height in pixels. */
  done(half: number): void {
    this.u.uHalf.value = half;
    for (const a of Object.values(this.attr)) a.needsUpdate = true;
  }
}

/** A long flame under (0, 0, 0): a pale core in an orange one. */
export function flameGroup(): THREE.Group {
  const out = new THREE.Group();
  for (const [r, h, color, opacity] of [[0.7, 6, 0xff7a1f, 0.7], [0.36, 3.6, 0xfff0b0, 0.95]]) {
    out.add(new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 14, 1, true).rotateX(Math.PI).translate(0, -h / 2, 0),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }),
    ));
  }
  return out;
}

/** The glow the flame throws on the ground: a soft disc, added over it. */
export function groundGlow(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uPower; varying vec2 vUv; void main() { float a = max(0.0, 1.0 - length(vUv - 0.5) * 2.0); gl_FragColor = vec4(vec3(1.0, 0.55, 0.2) * a * a * uPower, 1.0); }",
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
}
