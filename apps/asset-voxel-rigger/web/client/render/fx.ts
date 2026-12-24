/**
 * Per-frame FX: stick swoosh, jetpack fog, head particles, speed trail.
 *
 * Every effect is rebuilt from the frame index being displayed (stepped,
 * never smoothed) and sampled from the poses of the previous frames, so the
 * live view, the Smooth preview and the exported sprite sheet always match.
 */

// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { blend } from "../../../../../libs/3d/character/pose.ts";
import type { AppearanceConfig, OverlayState, Pose } from "../../../../../libs/3d/character/types.ts";

export interface FxContext {
  world: THREE.Group;
  joints: Record<string, THREE.Group>;
  names: string[];
  stick: THREE.Group;
  fxG: THREE.Group;
  overlays: OverlayState;
  getFrames: () => Pose[];
  getCfg: () => AppearanceConfig;
}

const CUBE = new THREE.BoxGeometry(1, 1, 1);
const A = Math.PI * 2;
const OPACITY = [0.9, 0.65, 0.4, 0.2];

/** Small deterministic PRNG so a frame always produces the same particles. */
function rng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable hash noise in [0,1). */
const hs = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const fr = (x: number) => ((x % 1) + 1) % 1;

export function createFx(ctx: FxContext) {
  const { world, joints, names, stick, fxG, overlays, getFrames, getCfg } = ctx;
  const V3 = THREE.Vector3;
  let cache: { i: number; a: Pose; p: Pose; pp: Pose; v: number } | null = null;
  let version = 0;
  let owned: THREE.Material[] = [];

  function clear() {
    while (fxG.children.length) {
      const c = fxG.children[0] as THREE.Mesh;
      fxG.remove(c);
      if (c.geometry !== CUBE) c.geometry.dispose();
    }
    owned.forEach((m) => m.dispose());
    owned = [];
  }

  function update(index: number) {
    const frames = getFrames();
    const cfg = getCfg();
    if (!frames || !cfg) return;
    const i = Math.max(0, index);
    const a = frames[i];
    const p = frames[(i + 3) % 4];
    const pp = frames[(i + 2) % 4];
    if (!a) return;
    if (
      cache && cache.i === i && cache.a === a && cache.p === p &&
      cache.pp === pp && cache.v === version
    ) return;
    cache = { i, a, p, pp, v: version };
    clear();

    const { jet, head, speed } = cfg.fx;
    const swoosh = overlays.stick && overlays.fx;
    if (!(swoosh || overlays.jet || overlays.head || overlays.speed)) return;

    const saved = names.map((n) =>
      [joints[n].position.clone(), joints[n].quaternion.clone()] as const
    );
    /** Pose the rig at time t in [-2, 0] frames relative to the shown frame. */
    const at = (t: number) => {
      const q = t + 2;
      const g = q >= 1 ? 1 : 0;
      blend(
        joints,
        names,
        frames[(i + 2 + g) % 4],
        frames[(i + 3 + g) % 4],
        q - g,
      );
      world.updateMatrixWorld(true);
    };
    const wp = (n: string) => joints[n].getWorldPosition(new V3());
    const rnd = rng(1234 + i * 17);
    const mats = new Map<string, THREE.MeshBasicMaterial>();
    const mat = (color: string, b: number) => {
      const k = `${color}|${b}`;
      let m = mats.get(k);
      if (!m) {
        m = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: OPACITY[b],
          depthWrite: false,
        });
        mats.set(k, m);
      }
      return m;
    };
    const puff = (
      pos: THREE.Vector3,
      size: number,
      b: number,
      color: string,
    ) => {
      const m = new THREE.Mesh(
        CUBE,
        mat(color, Math.min(3, Math.max(0, b | 0))),
      );
      m.position.copy(pos);
      m.scale.setScalar(Math.max(0.15, size));
      m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      m.userData.fx = 1;
      fxG.add(m);
    };
    const ribbon = (pos: number[], color: string, opacity: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      const mt = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      owned.push(mt);
      const m = new THREE.Mesh(g, mt);
      m.userData.fx = 1;
      fxG.add(m);
    };

    // ── stick swoosh ──
    if (swoosh) {
      const n = 6;
      const tp: THREE.Vector3[] = [];
      const mp: THREE.Vector3[] = [];
      for (let k = 0; k <= n; k++) {
        at(-1 + k / n);
        tp.push(stick.localToWorld(new V3(0, 0, 9.5)));
        mp.push(stick.localToWorld(new V3(0, 0, 4)));
      }
      if (tp[0].distanceTo(tp[n]) >= 3) {
        for (let k = 0; k < n; k++) {
          ribbon(
            [
              ...tp[k].toArray(),
              ...mp[k].toArray(),
              ...tp[k + 1].toArray(),
              ...mp[k].toArray(),
              ...mp[k + 1].toArray(),
              ...tp[k + 1].toArray(),
            ],
            cfg.fx.trail,
            0.12 + (0.7 * (k + 1)) / n,
          );
        }
      }
    }

    // ── jetpack fog: follows the pack's path, denser the faster it moves ──
    if (overlays.jet && cfg.styles?.pack?.visible !== false) {
      const S = 16;
      const nz: THREE.Vector3[][] = [];
      const pk: THREE.Vector3[] = [];
      for (let s = 0; s <= S; s++) {
        at(-2 + (s * 2) / S);
        nz.push([
          joints.pack.localToWorld(new V3(-1.2, -4.4, 0)),
          joints.pack.localToWorld(new V3(1.2, -4.4, 0)),
        ]);
        pk.push(wp("pack"));
      }
      const mv = pk[S].clone().sub(pk[S / 2]);
      const sp = mv.length();
      const dir = sp > 0.01 ? mv.clone().normalize() : null;
      const amt = jet.base + sp * jet.gain;
      for (let s = 0; s <= S; s++) {
        const age = (S - s) / S;
        nz[s].forEach((q, side) => {
          const cnt = Math.max(1, Math.round((amt * (1 - age * 0.5)) / 1.5));
          const sd = side ? 1 : -1;
          for (let c = 0; c < cnt; c++) {
            const pos = q.clone();
            const spread = 0.6 + age * jet.spread;
            pos.x += (rnd() - 0.5) * spread + sd * age * 2;
            pos.z += (rnd() - 0.5) * spread;
            pos.y += -age * jet.reach * (0.6 + 0.4 * rnd());
            if (dir) pos.addScaledVector(dir, -age * 2.5 * Math.min(sp, 3));
            puff(pos, jet.size * (0.7 + age * 2.6), age * 4, jet.color);
          }
        });
      }
    }

    // ── head particles (pattern chosen by head.mode) ──
    if (overlays.head) {
      at(0);
      const c = joints.head.localToWorld(new V3(0, 2.3, 0));
      const hl = (x: number, y: number, z: number) =>
        joints.head.localToWorld(new V3(x, y, z));
      const cc = (x: number, y: number, z: number) =>
        c.clone().add(new V3(x, y, z));
      const { mode, count: n, radius: r, height: h, size: sz, trail } = head;
      const tu = head.turns;
      const u = i / 4;
      for (let k = 0; k < n; k++) {
        for (let g = 0; g <= trail; g++) {
          const uu = u - g / 12;
          const ph = k / n;
          const t = fr(uu * tu + ph);
          const sd = k % 2 ? 1 : -1;
          let q: THREE.Vector3;
          let s = sz;
          let b = g;
          switch (mode) {
            case "dizzy": {
              const an = (ph + uu * tu * 2) * A;
              q = cc(
                Math.cos(an) * r,
                h + 1 + Math.sin(an) * 0.9,
                Math.sin(an) * r * 0.75,
              );
              break;
            }
            case "wiggle": {
              const m = Math.round(uu * 12);
              const an = ph * A + uu * 1.5;
              q = cc(
                Math.cos(an) * r + (hs(k, m) - 0.5) * 2.2,
                h + (hs(k, m + 50) - 0.5) * 2.2,
                Math.sin(an) * r + (hs(k, m + 99) - 0.5) * 2.2,
              );
              break;
            }
            case "eight":
              q = cc(
                Math.sin(A * t) * r,
                h + Math.cos(A * t),
                Math.sin(2 * A * t) * r * 0.5,
              );
              break;
            case "spiral": {
              const an = A * t * 2;
              const rr = r * (0.4 + 0.6 * t);
              q = cc(Math.cos(an) * rr, h - 1 + t * 5, Math.sin(an) * rr);
              break;
            }
            case "rise":
              q = cc(
                (hs(k, 3) - 0.5) * r * 1.2,
                h - 1 + t * 6,
                (hs(k, 4) - 0.5) * r * 1.2,
              );
              break;
            case "sick":
              q = cc(
                Math.sin(t * A * 2 + k) * 1.5 + (hs(k, 1) - 0.5) * 3,
                h + 0.5 + t * 5,
                Math.cos(t * A * 2 + k) * 1.3,
              );
              s = sz * (0.7 + 0.6 * Math.sin(t * 3.14));
              b = g + Math.floor(t * 2);
              break;
            case "poison":
              q = cc(
                (hs(k, 5) - 0.5) * r * 1.6,
                h - 1 + t * 5.5,
                (hs(k, 6) - 0.5) * r * 1.6,
              );
              s = t > 0.9 ? 0.1 : sz * (0.5 + 1.5 * t);
              b = g + Math.floor(t * 2);
              break;
            case "idea": {
              const rr = 2 + fr(uu * 2) * 3.2 - g * 0.7;
              const an = ph * A;
              q = cc(
                Math.cos(an) * 0.8 * rr,
                h + 1.5 + 0.6 * rr,
                Math.sin(an) * 0.8 * rr,
              );
              break;
            }
            case "breath":
              q = hl((hs(k, 7) - 0.5) * 2 * t, 1.2 + t * 1.5, 2.6 + t * 6);
              s = sz * (0.5 + t * 1.6);
              b = g + Math.floor(t * 2);
              break;
            case "sweat":
              q = hl(
                sd * (2.5 + 3 * t),
                3.8 + 2 * t - 9 * t * t,
                (hs(k, 2) - 0.5) * 2,
              );
              s = sz * 0.7;
              break;
            case "anger":
              q = hl(
                sd * 2.7 + (hs(k, 8) - 0.5) * 0.8,
                3 + t * 6,
                -0.5 + Math.sin(t * 10 + k) * 0.7,
              );
              s = sz * (0.6 + t * 1.4);
              b = g + Math.floor(t * 2);
              break;
            case "cry":
              q = hl(
                sd * 1.3 + (hs(k, 9) - 0.5) * 0.5,
                2.4 - t * 5,
                2.5 + t * 1.2,
              );
              s = sz * 0.6;
              break;
            case "rain": {
              const an = hs(k, 11) * A;
              const rr = Math.sqrt(hs(k, 12)) * r;
              q = cc(Math.cos(an) * rr, h + 5 - t * 5.5, Math.sin(an) * rr);
              s = sz * 0.6;
              break;
            }
            case "sparkle": {
              const m = Math.round(uu * 4);
              const an = hs(k, m) * A;
              const el = (hs(k, m + 30) - 0.5) * 2;
              const rr = r * (0.7 + hs(k, m + 60) * 0.5);
              const cs = Math.sqrt(1 - el * el);
              q = cc(
                Math.cos(an) * rr * cs,
                el * rr + h * 0.5,
                Math.sin(an) * rr * cs,
              );
              s = sz * (0.3 + hs(k, m + 90) * 1.3);
              break;
            }
            case "shock": {
              const m = Math.round(uu * 6);
              const an = hs(k, m) * A;
              const el = (hs(k, m + 7) - 0.3) * 2;
              const cs = Math.sqrt(Math.max(0, 1 - el * el));
              q = c.clone().addScaledVector(
                new V3(Math.cos(an) * cs, el, Math.sin(an) * cs),
                r * 0.5 + g * 1.1,
              );
              s = sz * 0.8;
              break;
            }
            case "halo": {
              const an = (ph + uu * 0.25 * tu) * A;
              q = cc(Math.cos(an) * r * 0.7, h + 2.8, Math.sin(an) * r * 0.7);
              break;
            }
            case "love":
              q = cc(
                Math.sin(t * A + ph * A) * 2.2,
                h + t * 5,
                Math.cos(t * A),
              );
              s = sz * (0.8 + 0.4 * Math.sin(t * A * 2));
              b = g + Math.floor(t * 2);
              break;
            case "thought": {
              if (k >= 3) continue;
              q = cc(
                1.8 + k * 1.3,
                h + 1.5 + k * 1.7 + Math.sin(uu * A) * 0.3,
                0,
              );
              s = sz * (0.5 + k * 0.8);
              break;
            }
            default: {
              const an = (ph + uu * tu) * A;
              q = cc(
                Math.cos(an) * r,
                h + Math.sin(an * 2) * 0.8,
                Math.sin(an) * r,
              );
            }
          }
          puff(q, s * (1 - (g / (trail + 1)) * 0.7), b, head.color);
        }
      }
    }

    // ── speed trail: wide fading bands streaming behind the character ──
    if (overlays.speed) {
      const H = Math.min(2, speed.history);
      const S = Math.max(3, Math.floor(speed.segments));
      const jp = speed.joints.filter((n) => joints[n]);
      const pts: THREE.Vector3[][] = [];
      for (let s = 0; s <= S; s++) {
        at((-H * s) / S);
        pts.push(jp.map(wp));
      }
      const dir = new V3(...speed.dir).normalize();
      const lat = new V3().crossVectors(dir, new V3(0, 1, 0));
      if (lat.lengthSq() < 1e-4) lat.set(1, 0, 0);
      lat.normalize();
      const bands = [new V3(0, 1, 0), lat];
      const L = speed.length;
      const tp = (a: number) => (speed.width * (1 - speed.taper * a)) / 2;
      for (let s = 0; s < S; s++) {
        const pos: number[] = [];
        const a0 = s / S;
        const a1 = (s + 1) / S;
        jp.forEach((_, j) =>
          bands.forEach((bd) => {
            const A0 = pts[s][j].clone().addScaledVector(dir, L * a0);
            const B0 = pts[s + 1][j].clone().addScaledVector(dir, L * a1);
            const p1 = A0.clone().addScaledVector(bd, tp(a0));
            const p2 = A0.clone().addScaledVector(bd, -tp(a0));
            const p3 = B0.clone().addScaledVector(bd, tp(a1));
            const p4 = B0.clone().addScaledVector(bd, -tp(a1));
            pos.push(
              ...p1.toArray(),
              ...p2.toArray(),
              ...p3.toArray(),
              ...p2.toArray(),
              ...p4.toArray(),
              ...p3.toArray(),
            );
          })
        );
        ribbon(pos, speed.color, speed.opacity * (1 - (s + 0.5) / S));
      }
    }

    owned.push(...mats.values());
    names.forEach((n, j) => {
      joints[n].position.copy(saved[j][0]);
      joints[n].quaternion.copy(saved[j][1]);
    });
    world.updateMatrixWorld(true);
  }

  return {
    update,
    /** Force a rebuild on the next update (toggles, config, preset change). */
    invalidate() {
      version++;
    },
    clear,
  };
}
