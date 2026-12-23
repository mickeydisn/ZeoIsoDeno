/**
 * The faceted person, put together piece by piece (head, hair, beard, clothes, load, tool): the look the owner chose.
 * Each piece is apart and takes its colours from a palette, so that another person is a few lines.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { arms, beard, hair, head } from "./body.ts";
import { basket, belt, legs, straps, tunic } from "./dress.ts";
import { PALETTE, type Palette } from "./palette.ts";
import { type Point, Sculpt } from "./solids.ts";
import type { People } from "../load.ts";
import type { Look } from "../outfit.ts";
import { logParts, toolParts } from "../tools.ts";
import { LOG, SACK } from "../merge.ts";
import { moved, patch } from "../material.ts";

/** The crooked stick, in the frame of the tool (the haft runs along +z, the hand at 0). */
function stick(s: Sculpt, c: Palette, joint: string): void {
  const points: [number, number, number][] = [[-0.64, 0, 0.015], [-0.3, 0.012, 0.018], [0, 0, 0.022], [0.22, -0.016, 0.02], [0.4, 0.004, 0.027]];
  s.loft(points.map(([z, x, r]) => ({ at: [x, 0, z] as Point, a: r * 1.35, b: r * 1.35, skin: [[joint, 1]] })), 5, c.stick, { axis: "z" });
}

export function facetPerson(people: People, look: Look, c: Palette = PALETTE): THREE.BufferGeometry {
  const names = people.file.joints, extra = ["@tool", "@log"];
  const s = new Sculpt((n) => extra.includes(n) ? names.length + extra.indexOf(n) : names.indexOf(n));
  for (const piece of [head, beard, hair, arms, tunic, belt, straps, legs, basket]) piece(s, c);
  if (!look.tool) stick(s, c, "@tool");
  const m = s.mesh;
  /** A part of the old kit, in one plain colour a face. */
  const borrow = (g: THREE.BufferGeometry, colour: number, joint: string, kind: number) => {
    const p = g.getAttribute("position"), index = g.index ? Array.from(g.index.array) : [...Array(p.count).keys()];
    for (let i = 0; i < index.length; i += 3) {
      const points = [0, 1, 2].map((k): Point => [p.getX(index[i + k]), p.getY(index[i + k]), p.getZ(index[i + k])]);
      s.face(points, [[[joint, 1]], [[joint, 1]], [[joint, 1]]], colour, kind);
    }
  };
  if (look.tool) for (const t of toolParts(look.tool)) borrow(t.g, t.tile === "wood" ? c.stick : 0x6c6c70, "@tool", 0);
  for (const l of logParts()) borrow(l.g, l.tile === "cut" ? 0xc09a68 : 0x6c5038, "@log", LOG);
  borrow(new THREE.IcosahedronGeometry(0.2, 0).scale(1, 1.1, 0.8).translate(0, 1.25, -0.42), 0xa89068, "spine_03", SACK);
  const out = new THREE.BufferGeometry();
  const set = (name: string, data: number[], size: number) => out.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  set("position", m.position, 3);
  set("normal", m.position.map((_, i) => i % 3 === 2 ? 1 : 0), 3);
  set("color", m.color, 3);
  set("aJoint", m.joint, 4);
  set("aWeight", m.weight, 4);
  set("aKind", m.kind, 1);
  out.setIndex([...Array(m.position.length / 3).keys()]);
  return out;
}

/** Flat planes, matt, no line; a soft fill and a cool rim from the sky so that he reads on the ground. */
export function facetMaterials(poses: THREE.Texture) {
  const uniforms = { uPose: { value: poses } };
  const body = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 1, specular: 0x000000, side: THREE.DoubleSide });
  patch(body, uniforms, (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", moved("position", "hiddenLoad()"));
    shader.fragmentShader = shader.fragmentShader.replace("#include <envmap_fragment>", `#include <envmap_fragment>
      vec3 up = inverseTransformDirection(normal, viewMatrix);
      float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      outgoingLight += diffuseColor.rgb * (vec3(0.14, 0.11, 0.09) + 0.08 * max(up.y, 0.0)) + vec3(0.05, 0.07, 0.11) * rim * max(up.y + 0.4, 0.0);`);
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  patch(depth, uniforms, (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", moved("position", "hiddenLoad()"));
  });
  return { body, depth, line: undefined, glass: undefined };
}
