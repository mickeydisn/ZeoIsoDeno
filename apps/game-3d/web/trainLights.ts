/** What a train gives off: the pools of light of its lamp and firebox at night, the steam of a start. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { WALL_NIGHT } from "@iso-game/3d/night.ts";

const material = new THREE.ShaderMaterial({
  uniforms: { uNight: WALL_NIGHT },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    varying vec2 vAt;
    void main() {
      vAt = uv * 2.0 - 1.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uNight;
    varying vec2 vAt;
    void main() {
      float k = max(1.0 - length(vAt), 0.0);
      gl_FragColor = vec4(vec3(1.0, 0.6, 0.22) * k * k * 1.3 * uNight, 1.0);
    }`,
});
const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

/** A soft warm pool on the ground round (x, z) of the car, `wide` by `long` in half sizes (as glowPool.ts). */
export function pool(x: number, z: number, wide: number, long: number): THREE.Mesh {
  const m = new THREE.Mesh(disc, material);
  m.position.set(x, -0.02, z);
  m.scale.set(wide, 1, long);
  m.renderOrder = 4;
  return m;
}

const puff = new THREE.IcosahedronGeometry(1, 1);
const steam = new THREE.MeshLambertMaterial({ color: 0xe6e2da, emissive: 0x333333, transparent: true, opacity: 0.5, depthWrite: false });
const LASTS = 2.2;

/**
 * The steam blown at the cylinders when the engine starts: it watches the car move (`body`
 * is drawn each frame) and needs nothing from the view. `at`: the cylinder on the +x side.
 */
export function startSteam(car: THREE.Group, body: THREE.Mesh, at: [number, number, number]): void {
  const clouds = [-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => {
    const m = new THREE.Mesh(puff, steam);
    m.visible = false;
    car.add(m);
    return { m, s, i };
  }));
  let last = car.position.clone(), seen = 0, stopped = true, since = LASTS;
  body.onBeforeRender = () => {
    const now = performance.now() / 1000, dt = now - seen;
    if (dt < 0.01) return;
    const speed = car.position.distanceTo(last) / dt;
    since += dt;
    if (speed < 0.03) stopped = true;
    else if (stopped) (stopped = false, since = 0);
    seen = now;
    last = car.position.clone();
    for (const c of clouds) {
      const age = (since * 1.6 + c.i / 4) % 1;
      c.m.visible = since < LASTS;
      c.m.position.set(c.s * (at[0] + age * 0.4), at[1] + age * 0.22, at[2] - age * 0.25);
      c.m.scale.setScalar((0.04 + age * 0.14) * (1 - since / LASTS * 0.5));
    }
  };
}
