/**
 * A small builder of flat-shaded voxel things for « La Fonderie »: boxes, turned boxes and round ones, as one geometry with
 * colours (top lightest, two side tones). Used by the tracks, the stations and the parcels. No drawing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export type P3 = [number, number, number];

export class Solid {
  at: number[] = [];
  color: number[] = [];
  uv: number[] = [];
  /** Darkens all that is added from now on. */
  tone = 1;
  /** Brings it nearer to white, 0 to 1. */
  light = 0;
  get empty(): boolean { return !this.at.length; }
  /** Four corners in turn; `shade` darkens the colour. */
  quad(hex: number, a: P3, b: P3, c: P3, d: P3, shade = 1): void {
    shade *= this.tone;
    const lift = (v: number) => v + (1 - v) * this.light;
    this.at.push(...a, ...b, ...c, ...a, ...c, ...d);
    const r = lift((hex >> 16 & 255) / 255 * shade), g = lift((hex >> 8 & 255) / 255 * shade), bl = lift((hex & 255) / 255 * shade);
    for (let i = 0; i < 6; i++) this.color.push(r, g, bl);
  }
  /** A box turned so that `u` runs along (dx, dy) and `v` to its left, about (x, y). */
  turned(hex: number, x: number, y: number, dx: number, dy: number, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number): void {
    const c = (u: number, v: number, z: number): P3 => [x + dx * u - dy * v, y + dy * u + dx * v, z];
    this.quad(hex, c(u0, v0, z1), c(u1, v0, z1), c(u1, v1, z1), c(u0, v1, z1));
    this.quad(hex, c(u0, v0, z0), c(u0, v1, z0), c(u0, v1, z1), c(u0, v0, z1), 0.62);
    this.quad(hex, c(u0, v0, z0), c(u1, v0, z0), c(u1, v0, z1), c(u0, v0, z1), 0.8);
    this.quad(hex, c(u1, v0, z0), c(u1, v1, z0), c(u1, v1, z1), c(u1, v0, z1), 0.7);
    this.quad(hex, c(u0, v1, z0), c(u1, v1, z0), c(u1, v1, z1), c(u0, v1, z1), 0.86);
  }
  /** A square bar from a to b, whatever its slope. */
  beam(hex: number, a: P3, b: P3, r: number): void {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, f = Math.hypot(d[0], d[1]);
    // (u level and across it; an upright one: along x)
    const u: P3 = f < 1e-4 ? [r, 0, 0] : [-d[1] / f * r, d[0] / f * r, 0];
    const v: P3 = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l];
    const at = (p: P3, i: number, j: number): P3 => [p[0] + u[0] * i + v[0] * j, p[1] + u[1] * i + v[1] * j, p[2] + u[2] * i + v[2] * j];
    for (const [i, j, m, n, shade] of [[-1, 1, 1, 1, 1], [1, 1, 1, -1, 0.8], [1, -1, -1, -1, 0.62], [-1, -1, -1, 1, 0.72]] as const) this.quad(hex, at(a, i, j), at(b, i, j), at(b, m, n), at(a, m, n), shade);
  }
  box(hex: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    this.turned(hex, 0, 0, 1, 0, x0, x1, y0, y1, z0, z1);
  }
  /** An upright round of `n` sides, of radius r0 at its foot and r1 at its top. */
  round(hex: number, x: number, y: number, z0: number, z1: number, r0: number, r1 = r0, n = 8, lid = true): void {
    const c = (i: number, r: number, z: number): P3 => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r, z];
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2;
      this.quad(hex, c(i, r0, z0), c(i + 1, r0, z0), c(i + 1, r1, z1), c(i, r1, z1), 0.74 + 0.12 * (Math.sin(a) - Math.cos(a)) * 0.7);
      if (lid) this.quad(hex, [x, y, z1], c(i, r1, z1), c(i + 1, r1, z1), [x, y, z1]);
    }
  }
  /** What was added, as a geometry; the lists stay. */
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.color, 3));
    if (this.uv.length) g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}
