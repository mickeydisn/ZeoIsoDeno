/**
 * Slice-bake + stacked isometric preview renderer.
 */

// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { SHEET, STACK } from "../../../../../libs/3d/character/constants.ts";
import type { BakedSlices, BoxDesc, Pose, StackState } from "../../../../../libs/3d/character/types.ts";

const LV = new THREE.Vector3(-0.4, 0.8, 0.6).normalize();
const bb = new THREE.Box3();

export function createStackState(): StackState {
  return {
    D: STACK.DEFINITION,
    N: STACK.SLICES,
    sc: STACK.SCALE,
    el: STACK.TILT,
    on: false,
    dirty: true,
    prog: 0,
  };
}

interface PrepData {
  bxs: BoxDesc[][];
  y0: number;
  y1: number;
  E: number;
  D: number;
  N: number;
}

function prep(
  world: THREE.Group,
  joints: Record<string, THREE.Group>,
  names: string[],
  frames: Pose[],
  load: (f: Pose) => void,
  state: StackState,
): PrepData {
  const { D, N } = state;
  const meshes: THREE.Mesh[] = [];
  world.traverse((o) => {
    if (
      o instanceof THREE.Mesh &&
      !o.userData.j &&
      !o.userData.fx &&
      o.visible &&
      o.parent?.visible
    ) {
      meshes.push(o);
    }
  });

  const keep = names.map((n) => [
    joints[n].position.clone(),
    joints[n].quaternion.clone(),
  ]);

  let y0 = 1e9;
  let y1 = -1e9;
  let E = 6;

  const bxs = frames.map((f) => {
    load(f);
    world.updateMatrixWorld(true);
    return meshes.map((m) => {
      bb.setFromObject(m);
      const p = (m.geometry as THREE.BoxGeometry).parameters;
      const c = (m.material as THREE.MeshLambertMaterial).color;
      y0 = Math.min(y0, bb.min.y);
      y1 = Math.max(y1, bb.max.y);
      E = Math.max(E, -bb.min.x, bb.max.x, -bb.min.z, bb.max.z);
      return {
        iv: m.matrixWorld.clone().invert().elements.slice(),
        e: m.matrixWorld.elements.slice(),
        hx: p.width / 2,
        hy: p.height / 2,
        hz: p.depth / 2,
        r: m.userData.r ?? 0,
        c: [c.r * 255, c.g * 255, c.b * 255] as [number, number, number],
        x0: bb.min.x,
        x1: bb.max.x,
        y0: bb.min.y,
        y1: bb.max.y,
        z0: bb.min.z,
        z1: bb.max.z,
      };
    });
  });

  names.forEach((n, i) => {
    joints[n].position.copy(keep[i][0] as THREE.Vector3);
    joints[n].quaternion.copy(keep[i][1] as THREE.Quaternion);
  });
  world.updateMatrixWorld(true);

  return { bxs, y0, y1, E: Math.ceil(E) + 1, D, N };
}

export function* bakeJob(data: PrepData): Generator<number, BakedSlices> {
  const { bxs, y0, y1, E, D, N } = data;
  const v = (2 * E) / D;
  const t = (y1 - y0) / N;
  const tt = Math.max(t, v) * 1.01;
  const slices: HTMLCanvasElement[][] = [[], [], [], []];

  for (let f = 0; f < 4; f++) {
    for (let i = 0; i < N; i++) {
      const yc = y0 + (i + 0.5) * t;
      const dp = new Float32Array(D * D).fill(9);
      const cv = document.createElement("canvas");
      cv.width = cv.height = D;
      const cx = cv.getContext("2d")!;
      const im = cx.createImageData(D, D);
      const dd = im.data;

      for (const b of bxs[f]) {
        if (b.y0 > yc || b.y1 < yc) continue;
        const a0 = Math.max(0, Math.floor((b.x0 + E) / v));
        const a1 = Math.min(D - 1, Math.ceil((b.x1 + E) / v));
        const c0 = Math.max(0, Math.floor((b.z0 + E) / v));
        const c1 = Math.min(D - 1, Math.ceil((b.z1 + E) / v));
        const k = b.iv;

        for (let py = c0; py <= c1; py++) {
          const z = -E + (py + 0.5) * v;
          for (let px = a0; px <= a1; px++) {
            const x = -E + (px + 0.5) * v;
            const lx = k[0] * x + k[4] * yc + k[8] * z + k[12];
            const ly = k[1] * x + k[5] * yc + k[9] * z + k[13];
            const lz = k[2] * x + k[6] * yc + k[10] * z + k[14];
            const ax = Math.abs(lx) / b.hx;
            const az = Math.abs(lz) / b.hz;
            const m = Math.max(ax, Math.abs(ly) / b.hy, az);
            const q = py * D + px;
            if (m > 1 || m >= dp[q]) continue;
            if (b.r > 0) {
              const qx = Math.max(Math.abs(lx) - (b.hx - b.r), 0);
              const qy = Math.max(Math.abs(ly) - (b.hy - b.r), 0);
              const qz = Math.max(Math.abs(lz) - (b.hz - b.r), 0);
              if (qx * qx + qy * qy + qz * qz > b.r * b.r) continue;
            }
            dp[q] = m;

            let axis: number;
            let s: number;
            if (b.hy - ly < tt) {
              axis = 1;
              s = 1;
            } else if (b.hy + ly < tt) {
              axis = 1;
              s = -1;
            } else if (ax >= az) {
              axis = 0;
              s = Math.sign(lx);
            } else {
              axis = 2;
              s = Math.sign(lz);
            }
            const n = s *
              (b.e[axis * 4] * LV.x +
                b.e[axis * 4 + 1] * LV.y +
                b.e[axis * 4 + 2] * LV.z);
            const sh = Math.min(1.15, 0.55 + 0.6 * Math.max(0, n));
            const o = q * 4;
            dd[o] = b.c[0] * sh;
            dd[o + 1] = b.c[1] * sh;
            dd[o + 2] = b.c[2] * sh;
            dd[o + 3] = 255;
          }
        }
      }
      cx.putImageData(im, 0, 0);
      slices[f].push(cv);
      yield (f * N + i + 1) / (4 * N);
    }
  }
  return { slices, N, E, ymin: y0, ymax: y1 };
}

export function drawStack(
  ctx: CanvasRenderingContext2D,
  fi: number,
  az: number,
  w: number,
  h: number,
  set: BakedSlices,
  state: StackState,
): void {
  const { sc, el } = state;
  const { N, E, ymin, ymax, slices } = set;
  const e = (el * Math.PI) / 180;
  const thPx = (ymax - ymin) * sc * Math.cos(e);
  const size = 2 * E * sc;
  const step = thPx / N;
  const rep = Math.max(1, Math.ceil(step));
  const sl = slices[fi];

  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < rep; j++) {
      ctx.save();
      ctx.translate(w / 2, h / 2 + thPx / 2 - (i + j / rep) * step);
      ctx.scale(1, Math.sin(e));
      ctx.rotate(az);
      ctx.drawImage(sl[i], -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }
}

export function createStackBaker(
  world: THREE.Group,
  joints: Record<string, THREE.Group>,
  names: string[],
  getFrames: () => Pose[],
  load: (f: Pose) => void,
  state: StackState,
) {
  let job: Generator<number, BakedSlices> | null = null;
  let set: BakedSlices | null = null;

  return {
    tick(
      ctx: CanvasRenderingContext2D,
      frameIndex: number,
      az: number,
      w: number,
      h: number,
    ) {
      if (state.dirty) {
        state.dirty = false;
        job = bakeJob(prep(world, joints, names, getFrames(), load, state));
        state.prog = 0;
      }
      const t0 = performance.now();
      while (job && performance.now() - t0 < 10) {
        const r = job.next();
        if (r.done) {
          set = r.value;
          job = null;
        } else {
          state.prog = r.value;
        }
      }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#888";
      ctx.font = "13px sans-serif";
      if (job) {
        ctx.fillText(`Baking slices ${Math.round(state.prog * 100)}%`, 16, 26);
      }
      if (set) drawStack(ctx, frameIndex, az, w, h, set, state);
    },
    cancel() {
      job = null;
    },
    /** Bake synchronously (if needed) and draw a 4-frame × N-azimuth sheet. */
    renderSheet(
      azimuthsDeg: readonly number[],
      tw: number,
      th: number,
    ): HTMLCanvasElement {
      if (state.dirty || !set) {
        state.dirty = false;
        const g = bakeJob(prep(world, joints, names, getFrames(), load, state));
        let r = g.next();
        while (!r.done) r = g.next();
        set = r.value;
        job = null;
      }
      const cv = document.createElement("canvas");
      cv.width = tw * 4;
      cv.height = th * azimuthsDeg.length;
      const cx = cv.getContext("2d")!;
      azimuthsDeg.forEach((a, row) => {
        for (let f = 0; f < 4; f++) {
          cx.save();
          cx.translate(f * tw, row * th);
          cx.beginPath();
          cx.rect(0, 0, tw, th);
          cx.clip();
          cx.translate(0, SHEET.OFFSET_Y);
          drawStack(cx, f, (a * Math.PI) / 180, tw, th, set!, state);
          cx.restore();
        }
      });
      return cv;
    },
  };
}
