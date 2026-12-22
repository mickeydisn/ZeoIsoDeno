/** One person in one geometry: every piece worn and held, its joint, its tile and its colour in the vertices. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { People } from "./load.ts";
import { tileOf, type Tile } from "./atlas.ts";
import { type Body, dress } from "./clothes.ts";
import { logParts, toolParts } from "./tools.ts";
import { backParts, hatParts } from "./hats.ts";
import { type Look, outfit } from "./outfit.ts";
import { beard, heavy, offFace } from "./hair.ts";
import { faceShell } from "./face.ts";
import { bareArms, bareHead, straight, type Rest } from "./cover.ts";

/** Kind of a vertex (shader): 0 body, 2 log, 3 sack; + NO_LINE: no dark outline around it. */
export const LOG = 2, SACK = 3, NO_LINE = 8;

interface Added {
  g: THREE.BufferGeometry;
  tile: Tile;
  tint?: number;
  /** The joint it follows whole; none: the weights of the geometry. */
  joint?: number;
  kind?: number;
}

function join(list: Added[]): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [];
  const joints: number[] = [], weights: number[] = [], tile: number[] = [], kind: number[] = [], index: number[] = [];
  const tint = new THREE.Color();
  for (const a of list) {
    const first = position.length / 3, p = a.g.getAttribute("position"), n = a.g.getAttribute("normal"), t = a.g.getAttribute("uv");
    const light = a.g.getAttribute("color"), own = a.g.getAttribute("skinIndex"), share = a.g.getAttribute("skinWeight");
    const [cell, base] = tileOf(a.tile);
    tint.setHex(a.tint ?? 0xffffff).multiply(new THREE.Color(base));
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(t.getX(i), t.getY(i));
      const k = light ? light.getX(i) : 1;
      color.push(tint.r * k, tint.g * k, tint.b * k);
      if (a.joint === undefined) {
        joints.push(own.getX(i), own.getY(i), own.getZ(i), own.getW(i));
        // the file's weights are bytes: three r128 reads them raw
        weights.push(share.getX(i) / 255, share.getY(i) / 255, share.getZ(i) / 255, share.getW(i) / 255);
      } else {
        joints.push(a.joint, 0, 0, 0);
        weights.push(1, 0, 0, 0);
      }
      tile.push(cell);
      kind.push(a.kind ?? 0);
    }
    const from = a.g.index ? Array.from(a.g.index.array) : Array.from({ length: p.count }, (_, i) => i);
    for (const i of from) index.push(i + first);
  }
  const out = new THREE.BufferGeometry();
  const set = (name: string, data: number[], size: number) => out.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  set("position", position, 3);
  set("normal", normal, 3);
  set("uv", uv, 2);
  set("color", color, 3);
  set("aJoint", joints, 4);
  set("aWeight", weights, 4);
  set("aTile", tile, 1);
  set("aKind", kind, 1);
  out.setIndex(index);
  return out;
}

/** The geometry of `look` at detail `lod` (0 close, 1 near, 2 far), in the rest pose. */
export function buildPerson(people: People, look: Look, lod: number): THREE.BufferGeometry {
  const { sex } = look, wear = outfit(look), names = people.file.joints, file = people.file.sexes[sex]!;
  const part = (piece: string) => people.geometry(sex, piece, lod);
  const list: Added[] = [], cloud: Float32Array[] = [];
  const rest: Rest = (n) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(file.joints[names.indexOf(n)].inverse).invert());
  const sleeves = wear.worn.some(([piece]) => piece === "sleeves");
  const scarf = wear.hat?.[0] === "scarf";
  for (const [piece, tile, tint] of wear.worn) {
    // under a hat or a headscarf no bun sticks out
    if (wear.hat && piece === "hair_buns") continue;
    const source = part(piece);
    const g = piece === "hair_long" ? offFace(source, part("eyes")) : piece === "brows" ? heavy(source)
      : piece === "arms" ? bareArms(source, rest, sleeves) : piece === "head" ? bareHead(source, rest, sex === "male")
      : piece === "tunic" && sex === "female" ? straight(source, rest) : source;
    list.push({ g, tile, tint, kind: /hair|brows|eyes|apron|skirt|dress/.test(piece) ? NO_LINE : 0 });
    if (/tunic|skirt|trousers|apron|dress/.test(piece)) cloud.push(g.getAttribute("position").array as Float32Array);
  }
  if (wear.beard !== undefined) list.push({ g: beard(part("head"), part("eyes")), tile: "hair", tint: wear.beard });
  const chest = rest("spine_03");
  if (scarf) list.push({ g: part("hood"), tile: "cloth", tint: wear.hat![1] });
  else if (wear.hat) {
    const head = part("head"), eyes = part("eyes");
    head.computeBoundingBox();
    eyes.computeBoundingBox();
    const at = eyes.boundingBox!.getCenter(new THREE.Vector3());
    for (const p of hatParts(wear.hat[0] as "cap", new THREE.Vector3(at.x, head.boundingBox!.max.y, at.z - 0.085))) list.push({ ...p, tint: wear.hat[1], joint: names.indexOf("Head") });
  }
  if (wear.back) for (const p of backParts(wear.back[0], chest)) list.push({ ...p, tint: wear.back[1], joint: names.indexOf("spine_03") });
  if (people.painted("face_bearded") && wear.beard !== undefined) list.push({ g: faceShell(part("head"), part("eyes")), tile: "face", kind: NO_LINE });
  // what is tied, held and carried: only seen from near enough
  if (lod < 2) {
    const body: Body = { pieces: [], cloud, rest };
    dress(body, wear.ties);
    for (const p of body.pieces) list.push({ g: p.g, tile: p.tile, joint: names.indexOf(p.joint), kind: NO_LINE });
  }
  if (wear.tool) for (const p of toolParts(wear.tool)) list.push({ ...p, joint: names.length });
  for (const p of logParts()) list.push({ ...p, joint: names.length + 1, kind: LOG });
  // the sack on the back, for the other loads (tinted by what is in it)
  const sack = new THREE.SphereGeometry(0.2, 9, 7).scale(1, 1.15, 0.8).translate(chest.x, chest.y - 0.06, chest.z - 0.24);
  list.push({ g: sack, tile: "trousers", joint: names.indexOf("spine_03"), kind: SACK });
  return join(list);
}
