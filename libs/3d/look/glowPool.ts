/**
 * The painted pools of light on the ground around the working places at night: one soft
 * warm disc each, added to what is under it. Cheap: one instanced mesh, no real light.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/**
 * For a disc of light on the ground: its vertices are drawn `lift` units nearer along the ray of the eye,
 * so at the same place on the screen, but in front of the ground that rises a little through it
 * (without this the glow stops along a curved edge, where the land stands higher than the lamp). `mvPosition`: the vertex seen from the camera.
 */
export const overGround = (lift: number): string => /* glsl */ `
  mvPosition.xyz *= 1.0 - min(0.5, ${lift.toFixed(1)} / length(mvPosition.xyz));
  gl_Position = projectionMatrix * mvPosition;`;

export class GlowPools {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null;
  private u = { uNight: { value: 0 } };
  private material = new THREE.ShaderMaterial({
    uniforms: this.u,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = uv * 2.0 - 1.0;
        vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        ${overGround(1)}
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      varying vec2 vAt;
      void main() {
        float k = max(1.0 - length(vAt), 0.0);
        gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * k * k * 0.7 * uNight, 1.0);
      }`,
  });

  /** The discs, instead of the ones before: each at (x, y, z), `size` its radius. */
  set(spots: { x: number; y: number; z: number; size: number }[]): void {
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.dispose();
      this.mesh = null;
    }
    if (!spots.length) return;
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.material, spots.length), m = new THREE.Matrix4();
    spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeScale(s.size, 1, s.size).setPosition(s.x, s.y, s.z)));
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    this.mesh = mesh;
    this.group.add(mesh);
  }

  /** 0 day (nothing drawn), 1 night. */
  update(night: number): void {
    this.u.uNight.value = night;
    this.group.visible = night > 0.01;
  }
}
