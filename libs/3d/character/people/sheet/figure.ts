/** The geometry of the painted man for what he holds, and his materials: the paint carries the light. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Sheet } from "./files.ts";
import { moved, patch } from "../material.ts";
import { type Tool, toolParts, logParts } from "../tools.ts";
import { LOG, SACK } from "../merge.ts";

interface Lists {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  joint: number[];
  weight: number[];
  kind: number[];
  index: number[];
}

/** A part of the old kit in one plain colour, on one joint (`paint` 0: no texture). */
function borrow(out: Lists, g: THREE.BufferGeometry, colour: number, joint: number, kind: number): void {
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), first = out.position.length / 3;
  const c = new THREE.Color(colour);
  for (let i = 0; i < p.count; i++) {
    out.position.push(p.getX(i), p.getY(i), p.getZ(i));
    out.normal.push(n.getX(i), n.getY(i), n.getZ(i));
    out.uv.push(-1, -1);
    out.color.push(c.r, c.g, c.b);
    out.joint.push(joint, 0, 0, 0);
    out.weight.push(1, 0, 0, 0);
    out.kind.push(kind);
  }
  const index = g.index ? Array.from(g.index.array) : [...Array(p.count).keys()];
  for (const i of index) out.index.push(first + i);
}

/** `far`: the lighter mesh, for those seen from afar. */
export function sheetPerson({ file, bin }: Sheet, tool?: Tool, far = false): THREE.BufferGeometry {
  const read = <T>(type: new (b: ArrayBuffer, at: number, n: number) => T, key: keyof typeof file.mesh) => new type(bin, ...file.mesh[key]);
  const position = read(Int16Array, "position"), normal = read(Int8Array, "normal"), uv = read(Uint16Array, "uv");
  const joint = read(Uint8Array, "joint"), weight = read(Uint8Array, "weight"), index = read(Uint16Array, "index");
  const out: Lists = { position: [], normal: [], uv: [], color: [], joint: [], weight: [], kind: [], index: [] };
  const seen = new Map<number, number>();
  // closed fists round a tool, open hands without
  const wanted = ["body", tool ? "fists" : "hands", ...(tool === "axe" ? ["axe"] : [])] as const;
  for (const piece of wanted) {
    const [from, count] = file.ranges[far ? `${piece}_far` : piece];
    for (let k = from; k < from + count; k++) {
      const v = index[k];
      let at = seen.get(v);
      if (at === undefined) {
        seen.set(v, at = out.position.length / 3);
        for (let c = 0; c < 3; c++) out.position.push(position[v * 3 + c] / 8192), out.normal.push(normal[v * 3 + c] / 127);
        out.uv.push(uv[v * 2] / 65535, uv[v * 2 + 1] / 65535);
        out.color.push(1, 1, 1);
        for (let c = 0; c < 4; c++) out.joint.push(joint[v * 4 + c]), out.weight.push(weight[v * 4 + c] / 255);
        out.kind.push(0);
      }
      out.index.push(at);
    }
  }
  const held = file.names.indexOf("@tool"), load = file.names.length;
  if (tool && tool !== "axe") for (const t of toolParts(tool)) borrow(out, t.g, t.tile === "wood" ? 0x7a5634 : 0x6c6c70, held, 0);
  for (const l of logParts()) borrow(out, l.g, l.tile === "cut" ? 0xc09a68 : 0x6c5038, load, LOG);
  const spine = file.joints.spine_03;
  borrow(out, new THREE.IcosahedronGeometry(0.2, 0).scale(1, 1.1, 0.8).translate(0, spine[1], -0.42), 0xa89068, file.names.indexOf("spine_03"), SACK);
  const g = new THREE.BufferGeometry();
  const set = (name: string, data: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  set("position", out.position, 3);
  set("normal", out.normal, 3);
  set("uv", out.uv, 2);
  set("color", out.color, 3);
  set("aJoint", out.joint, 4);
  set("aWeight", out.weight, 4);
  set("aKind", out.kind, 1);
  g.setIndex(out.index);
  return g;
}

/** How the paint goes through the game's light, set by measure (essai/heroTone.ts): medians in the game as painted. */
export const PAINT = {
  /** The paint before the lamps: paint ^ gamma * tone, channel by channel. */
  gamma: [1.05, 0.88, 0.92],
  tone: [1.02, 0.82, 0.73],
  /** The strong light of noon is held down above about this. */
  knee: 4,
};

/** Soft diffuse on the paint, a small cool rim from the sky, no dark line. */
export function sheetMaterials(poses: THREE.Texture, sheet: Sheet) {
  const tune = { uGamma: { value: new THREE.Vector3(...PAINT.gamma) }, uTone: { value: new THREE.Vector3(...PAINT.tone) }, uKnee: { value: PAINT.knee } };
  const uniforms = { uPose: { value: poses }, ...tune };
  const body = new THREE.MeshPhongMaterial({ map: sheet.paint, vertexColors: true, shininess: 1, specular: 0x000000, side: THREE.DoubleSide });
  body.userData.tune = tune;
  patch(body, uniforms, (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", moved("position", "hiddenLoad()"));
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "uniform vec3 uGamma, uTone;\nuniform float uKnee;\n#include <common>")
      // the borrowed parts have no paint: their plain colour alone (the film light turns screen colours to light itself)
      .replace("#include <map_fragment>", "if (vUv.x >= 0.0) diffuseColor.rgb *= pow(texture2D(map, vUv).rgb, uGamma) * uTone;")
      // the paint already has its shapes: the scene's light turns less round them
      .replace("#include <normal_fragment_maps>", "normal = normalize(mix(normal, normalize(vViewPosition), 0.35));")
      .replace("#include <envmap_fragment>", `#include <envmap_fragment>
        vec3 up = inverseTransformDirection(normal, viewMatrix);
        float rim = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight += diffuseColor.rgb * (vec3(0.11, 0.1, 0.09) + 0.05 * max(up.y, 0.0)) + vec3(0.06, 0.09, 0.14) * rim * max(up.y + 0.4, 0.0);
        outgoingLight /= 1.0 + dot(outgoingLight / max(diffuseColor.rgb, vec3(0.003)), vec3(0.3, 0.55, 0.15)) / uKnee;`);
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  patch(depth, uniforms, (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", moved("position", "hiddenLoad()"));
  });
  return { body, depth, line: undefined, glass: undefined };
}
