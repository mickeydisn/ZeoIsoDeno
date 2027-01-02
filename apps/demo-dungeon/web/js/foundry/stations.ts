/**
 * The stations and tricks of « La Fonderie » as toys over the track: arches, press, rollers, spool, claw, trampoline,
 * chevrons; the kiosks, gates and burners on free tiles. What stands is merged; what moves is its own small mesh.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { centre, ends, UP } from "./shape.ts";
import { Solid } from "./solid.ts";
import { FALL, type Event3, PAINT_HEX, type Piece, type Plant, turnsOver } from "./types.ts";

type Moving = "claw" | "press" | "roller" | "stamp" | "spool" | "mat" | "fire" | "brush" | "hammer";
interface Part { mesh: THREE.Mesh; kind: Moving; key: string; x: number; y: number; z: number; pulse: number; seed: number; of?: Piece }
const rollerHex = (q: Piece): number => {
  const s = q.stock?.[0];
  return parseInt((s === "red" ? PAINT_HEX[1] : s === "blue" ? PAINT_HEX[2] : s === "yellow" ? PAINT_HEX[4] : "#9a94a8").slice(1), 16);
};

/** The moving shapes, about their own middle, x forward. */
function moving(kind: Moving): Solid {
  const b = new Solid();
  if (kind === "claw") {
    b.box(0xb9b3c9, -0.03, -0.03, 0, 0.03, 0.03, 0.3), b.box(0xe8a92c, -0.14, -0.14, -0.06, 0.14, 0.14, 0);
    for (const [x, y] of [[-0.16, 0], [0.16, 0], [0, -0.16], [0, 0.16]]) b.box(0xe8a92c, x - 0.035, y - 0.035, -0.2, x + 0.035, y + 0.035, -0.02);
  } else if (kind === "press") b.box(0xc8743a, -0.22, -0.22, 0, 0.22, 0.22, 0.14), b.box(0xb9b3c9, -0.06, -0.06, 0.14, 0.06, 0.06, 0.34);
  else if (kind === "stamp") {
    b.box(0x5c3f8a, -0.17, -0.17, 0, 0.17, 0.17, 0.09), b.box(0xffe14a, -0.08, -0.08, -0.02, 0.08, 0.08, 0);
    b.round(0xb9b3c9, 0, 0, 0.09, 0.34, 0.06), b.round(0xe2483d, 0, 0, 0.34, 0.42, 0.11);
  } else if (kind === "roller") {
    b.round(0xffffff, 0, 0, 0, 0.34, 0.11, 0.11, 7), b.round(0x555060, 0, 0, 0.34, 0.39, 0.13, 0.13, 7);
    b.box(0xbbbbbb, 0.09, -0.02, 0.02, 0.125, 0.02, 0.32);
  } else if (kind === "brush") {
    b.round(0x8fd0ff, 0, 0, 0, 0.44, 0.09, 0.09, 8), b.round(0x5b4a82, 0, 0, 0.44, 0.5, 0.045);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.box(0xf6f1ff, x * 0.11 - 0.035, y * 0.11 - 0.035, 0.03, x * 0.11 + 0.035, y * 0.11 + 0.035, 0.41);
  } else if (kind === "hammer") {
    b.box(0x8a5a34, -0.15, -0.2, 0, 0.15, 0.2, 0.15), b.box(0xb9b3c9, -0.17, -0.22, 0.04, 0.17, 0.22, 0.09);
    b.box(0xe8a92c, -0.04, -0.04, 0.15, 0.04, 0.04, 0.36);
  } else if (kind === "spool") {
    b.box(0xff6fae, -0.14, -0.15, -0.15, 0.14, 0.15, 0.15);
    for (const x of [-0.19, 0.14]) b.box(0xf3e3c3, x, -0.19, -0.19, x + 0.05, 0.19, 0.19);
  } else if (kind === "mat") b.round(0xe2483d, 0, 0, -0.04, 0.02, 0.38, 0.38, 14), b.round(0xf6f1ff, 0, 0, 0.02, 0.035, 0.27, 0.27, 14), b.round(0x3f7fe8, 0, 0, 0.035, 0.04, 0.09, 0.09, 10);
  else b.round(0xf08a2c, 0, 0, 0, 0.3, 0.14, 0.01, 6, false), b.round(0xffe14a, 0, 0, 0.02, 0.2, 0.08, 0.01, 5, false);
  return b;
}

export class Stations {
  readonly group = new THREE.Group();
  private parts: Part[] = [];
  private shapes = new Map<Moving, THREE.BufferGeometry>();
  private materials = new Map<number, THREE.MeshBasicMaterial>();

  private material(hex: number): THREE.MeshBasicMaterial {
    let m = this.materials.get(hex);
    if (!m) this.materials.set(hex, m = new THREE.MeshBasicMaterial({ color: hex, vertexColors: true, side: THREE.DoubleSide }));
    return m;
  }
  private part(kind: Moving, key: string, x: number, y: number, z: number, angle = 0, hex = 0xffffff): void {
    let g = this.shapes.get(kind);
    if (!g) this.shapes.set(kind, g = moving(kind).geometry());
    const mesh = new THREE.Mesh(g, this.material(hex));
    mesh.position.set(x, y, z), mesh.rotation.z = angle, this.group.add(mesh);
    this.parts.push({ mesh, kind, key, x, y, z, pulse: 0, seed: this.parts.length * 1.7 });
  }
  /** All of it anew: the static shapes go into `frame`; the stalls that are not `asked` for stand back. */
  laid(p: Plant, frame: Solid, asked?: ReadonlySet<number>): void {
    this.group.clear(), this.parts = [];
    for (const t of p.tracks) {
      t.path.forEach((q, k) => {
        if (q.make === "belt" || turnsOver(q.make) || q.make === "hill" || q.make in FALL) return;
        const [a, c, b] = ends(p, t, k), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len, [x, y, z] = c, key = `${t.id}:${k}`, angle = Math.atan2(dy, dx);
        const box = (hex: number, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number) => frame.turned(hex, x, y, dx, dy, u0, u1, v0, v1, z + z0, z + z1);
        const arch = (post: number, beam: number) => {
          for (const v of [-0.43, 0.34]) box(post, -0.09, 0.09, v, v + 0.09, -0.16, 0.78), box(0x4a3f66, -0.14, 0.14, v - 0.03, v + 0.12, -0.18, -0.08);
          box(beam, -0.16, 0.16, -0.45, 0.45, 0.74, 0.86);
        };
        if (q.make === "wash") {
          arch(0x3f7fe8, 0x3f7fe8);
          // (foam and drops on the beam)
          for (const [v, r] of [[-0.24, 0.07], [0, 0.1], [0.23, 0.08]]) frame.round(0xf6f1ff, x - dy * v, y + dx * v, z + 0.86, z + 0.86 + r, r, r * 0.5, 7);
          for (const v of [-0.36, 0.36]) box(0x8fd0ff, -0.04, 0.04, v - 0.04, v + 0.04, 0.86, 0.97);
          for (const v of [-0.32, 0.32]) this.part("brush", key, x - dy * v, y + dx * v, z + 0.03, angle);
        } else if (q.make === "join") {
          arch(0x8a5a34, 0xc8743a), this.part("hammer", key, x, y, z + 0.5, angle);
          box(0x5b4a82, -0.08, 0.08, -0.08, 0.08, 0.86, 0.98);
          // (a chute on each side, for the thing to be tied on)
          for (const v of [-1, 1]) {
            const pt = (u: number, out: number, h: number): [number, number, number] => [x + dx * u - dy * out * v, y + dy * u + dx * out * v, z + h];
            frame.quad(0xe8a92c, pt(-0.17, 0.72, 0.34), pt(0.17, 0.72, 0.34), pt(0.13, 0.28, 0.12), pt(-0.13, 0.28, 0.12));
            for (const u of [-0.19, 0.15]) frame.quad(0x8a5a34, pt(u, 0.72, 0.34), pt(u + 0.04, 0.72, 0.34), pt(u + 0.04, 0.72, 0.43), pt(u, 0.72, 0.43));
            box(0x4a3f66, -0.04, 0.04, v * 0.64 - 0.04, v * 0.64 + 0.04, -0.1, 0.29);
          }
        } else if (q.make === "unwrap") arch(0x8a6db0, 0xe8a92c), this.part("claw", key, x, y, z + 0.6, angle);
        else if (q.make === "pack") arch(0xc8743a, 0x5b4a82), box(0xe8a92c, -0.1, 0.1, -0.1, 0.1, 0.86, 0.98), this.part("press", key, x, y, z + 0.52, angle);
        else if (q.make === "stamp") arch(0x5b4a82, 0xc8743a), this.part("stamp", key, x, y, z + 0.48, angle);
        else if (q.make === "paint") {
          arch(0xb9b3c9, 0x5b4a82);
          for (const v of [-0.33, 0.33]) {
            this.part("roller", key, x - dy * v, y + dx * v, z + 0.02, 0, rollerHex(q));
            this.parts[this.parts.length - 1].of = q;
          }
        } else if (q.make === "ribbon") {
          arch(0xe88ab8, 0xf3e3c3), this.part("spool", key, x, y, z + 1.06, angle);
          box(0x5b4a82, -0.05, 0.05, -0.28, -0.22, 0.86, 1.1), box(0x5b4a82, -0.05, 0.05, 0.22, 0.28, 0.86, 1.1), box(0xff6fae, -0.02, 0.02, 0.24, 0.3, 0.2, 0.86);
        } else if (q.make === "launch") {
          for (const u of [-0.3, -0.04, 0.22]) {
            frame.quad(0xffe14a, at(u, -0.2), at(u + 0.08, -0.2), at(u + 0.22, 0), at(u + 0.14, 0));
            frame.quad(0xffe14a, at(u, 0.2), at(u + 0.08, 0.2), at(u + 0.22, 0), at(u + 0.14, 0), 0.9);
          }
          for (const v of [-0.43, 0.31]) {
            box(0x5b4a82, -0.38, 0.38, v, v + 0.12, -0.08, 0.12);
            for (const u of [-0.3, -0.06, 0.18]) box(0xe2483d, u, u + 0.12, v - 0.02, v + 0.14, -0.06, 0.18);
          }
        } else if (q.make === "brake") {
          for (const v of [-0.14, 0.06]) box(0xe2483d, -0.42, 0.42, v, v + 0.08, -0.02, 0.05);
          for (const v of [-0.43, 0.33]) for (const u of [-0.36, -0.05, 0.26]) box(0xf3e3c3, u, u + 0.1, v, v + 0.1, -0.08, 0.14);
        } else if (q.make === "jump") {
          for (const [u, v] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) box(0x4a3f66, u - 0.04, u + 0.04, v - 0.04, v + 0.04, q.h > p.grid.level[q.cell] ? -0.3 : -UP, 0.03);
          this.part("mat", key, x, y, z + 0.06);
        }
        function at(u: number, v: number): [number, number, number] { return [x + dx * u - dy * v, y + dy * u + dx * v, z + 0.012]; }
      });
    }
    p.machines.forEach((m, i) => (frame.tone = asked && !asked.has(i) ? 0.45 : 1, this.machine(p, m, frame)));
    frame.tone = 1;
  }
  private machine(p: Plant, m: Plant["machines"][number], frame: Solid): void {
    const own = m.target === "kiosk" || m.target === "gate", cell = m.cells[0];
    const [x, y, z] = centre(p, cell, p.grid.level[cell]), g = z - UP, key = `m${p.machines.indexOf(m)}`;
    if (!own) {
      if (m.kind === "burner") {
        const top = Math.max(m.top, g + 1);
        frame.box(0x4a3f66, x - 0.15, y - 0.15, top - 0.2, x + 0.15, y + 0.15, top + 0.12), this.part("fire", key, x, y, top + 0.12);
      }
      return;
    }
    if (m.kind === "burner") {
      frame.box(0x6b6478, x - 0.38, y - 0.38, g, x + 0.38, y + 0.38, g + 0.46), frame.box(0x2a2230, x - 0.2, y - 0.395, g + 0.06, x + 0.2, y - 0.38, g + 0.28);
      frame.box(0x2a2230, x - 0.395, y - 0.2, g + 0.06, x - 0.38, y + 0.2, g + 0.28), frame.box(0xf08a2c, x - 0.14, y - 0.4, g + 0.08, x + 0.14, y - 0.39, g + 0.17);
      frame.round(0xc8743a, x + 0.14, y + 0.14, g + 0.46, g + 0.92, 0.12, 0.1), this.part("fire", key, x + 0.14, y + 0.14, g + 0.92);
      return;
    }
    // (a gate of the town: two towers and a beam, green where things come in, gold where they leave)
    if (m.target === "gate") {
      const way = m.kind === "goal" ? 0xffc94a : 0x46b457;
      for (const u of [-0.46, 0.3]) frame.box(0x6b6478, x + u, y + 0.24, g, x + u + 0.16, y + 0.4, g + 1.25), frame.box(way, x + u - 0.03, y + 0.21, g + 1.25, x + u + 0.19, y + 0.43, g + 1.4);
      frame.box(way, x - 0.46, y + 0.27, g + 0.98, x + 0.46, y + 0.37, g + 1.18), frame.box(0xb0703f, x - 0.26, y - 0.26, g, x + 0.26, y + 0.2, g + 0.2);
      return;
    }
    // a stall: counter, four posts, a striped roof in the colour of what it hands out
    const item = p.ports.find((o) => p.machines[o.m] === m && o.out)?.gives?.item ?? "";
    const hex = item === "@water" ? 0x6fd0ff : item === "@red" ? 0xe2483d : item === "@blue" ? 0x3f7fe8 : item === "@yellow" ? 0xf5c92f : item === "@ink" ? 0x6b52b0 : item === "@ribbon" ? 0xff6fae : m.kind === "depot" ? 0x46b457 : 0xf08a2c;
    frame.box(0xb0703f, x - 0.34, y - 0.34, g, x + 0.34, y + 0.34, g + 0.24);
    for (const u of [-0.34, 0.27]) for (const v of [-0.34, 0.27]) frame.box(0x4a3f66, x + u, y + v, g + 0.24, x + u + 0.07, y + v + 0.07, g + 0.72);
    for (let i = 0; i < 5; i++) frame.box(i % 2 ? 0xf6f1ff : hex, x - 0.42 + i * 0.168, y - 0.42, g + 0.72, x - 0.252 + i * 0.168, y + 0.42, g + 0.84);
    frame.box(hex, x - 0.22, y - 0.22, g + 0.84, x + 0.22, y + 0.22, g + 0.95);
  }
  /** What happened moves its station. */
  event(e: Event3): void {
    if (e.track === undefined || e.piece === undefined) return;
    const key = `${e.track}:${e.piece}`;
    for (const part of this.parts) if (part.key === key) part.pulse = 0.6;
  }
  draw(dt: number, time: number): void {
    for (const part of this.parts) {
      part.pulse = Math.max(0, part.pulse - dt);
      const m = part.mesh, beat = part.pulse ? Math.sin((1 - part.pulse / 0.6) * Math.PI) : 0;
      if (part.kind === "claw") m.position.z = part.z - beat * 0.22 + Math.sin(time * 2 + part.seed) * 0.02;
      else if (part.kind === "brush") m.rotation.z += dt * (part.pulse ? 16 : 2);
      else if (part.kind === "press" || part.kind === "stamp" || part.kind === "hammer") m.position.z = part.z - beat * 0.2 + Math.sin(time * 2 + part.seed) * 0.02;
      else if (part.kind === "roller") m.rotation.z += dt * (part.pulse ? 14 : 1.5), m.material = this.material(rollerHex(part.of!));
      else if (part.kind === "spool") m.rotation.x += dt * (part.pulse ? 12 : 1);
      else if (part.kind === "mat") m.position.z = part.z - Math.sin(part.pulse * 22) * part.pulse * 0.2;
      else m.scale.set(1, 1, 1 + 0.25 * Math.sin(time * 11 + part.seed) + beat * 0.8), m.rotation.z += dt * 3;
    }
  }
  close(): void {
    for (const g of this.shapes.values()) g.dispose();
    for (const m of this.materials.values()) m.dispose();
  }
}
