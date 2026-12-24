/** One person in one geometry: every piece worn and held, its joint, its tile and its colour in the vertices. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { People } from "./load.ts";
import type { Sex } from "./format.ts";
import { tileOf, type Tile } from "./atlas.ts";
import { type Body, dress } from "./clothes.ts";
import { basketParts, logParts, toolParts } from "./tools.ts";
import { type Look, outfit } from "./outfit.ts";
import { beard, heavy, offFace } from "./hair.ts";
import { faceShell } from "./face.ts";
import { straight } from "./woman.ts";
import { bakeHollows } from "./hollow.ts";
import { reshape } from "./body.ts";
import { GEAR } from "./gear.ts";
import { type Flesh, flesh } from "./garb.ts";
import { GARMENTS } from "./garments.ts";
import { survivorSuit } from "./survivorSuit.ts";
import { around, helmet, inside } from "./survivorHelmet.ts";
import { GLASS } from "./survivorGlass.ts";
import { calm, open, stubble, tousled } from "./survivorHead.ts";

/**
 * Kind of a vertex (shader): 0 body, 2 log, 3 sack; + NO_LINE: no dark outline around it; + PLAIN: tied or held, so
 * without the soft fill and rim the body has.
 */
export const LOG = 2, SACK = 3, NO_LINE = 8, PLAIN = 16;

/** How far the front of her chest comes, piece by piece: the clothes fall straight and no skin shows through them. */
const FLAT: Record<string, number> = { tunic: 0.115, head: 0.09, torso: 0.08, bandeau: 0.105, vest: 0.13, yoke: 0.122, shirt: 0.118, bib: 0.145 };

interface Added {
  g: THREE.BufferGeometry;
  tile: Tile;
  tint?: number;
  /** The joint it follows whole; none: the weights of the geometry. */
  joint?: number;
  kind?: number;
  glow?: number;
}

/** Weights of a hanging cloth: its top on `joint`, its foot on `loose`, shared in between (bytes, as the file's). */
function hang(g: THREE.BufferGeometry, joint: number, loose: number): void {
  const p = g.getAttribute("position"), box = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute);
  const joints: number[] = [], weights: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const down = (box.max.y - p.getY(i)) / (box.max.y - box.min.y), share = THREE.MathUtils.smoothstep(down, 0.1, 0.8);
    joints.push(joint, loose, 0, 0);
    weights.push(255 * (1 - share), 255 * share, 0, 0);
  }
  g.setAttribute("skinIndex", new THREE.Float32BufferAttribute(joints, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
}

function join(list: Added[]): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [];
  const joints: number[] = [], weights: number[] = [], tile: number[] = [], kind: number[] = [], index: number[] = [];
  const tint = new THREE.Color();
  for (const a of list) {
    const first = position.length / 3, p = a.g.getAttribute("position"), n = a.g.getAttribute("normal"), t = a.g.getAttribute("uv");
    const light = a.g.getAttribute("color"), own = a.g.getAttribute("skinIndex"), share = a.g.getAttribute("skinWeight");
    const [cell, base] = tileOf(a.tile);
    tint.setHex(a.tint ?? 0xffffff).multiply(new THREE.Color(base)).multiplyScalar(a.glow ?? 1);
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(t.getX(i), t.getY(i));
      const k = light ? light.getX(i) : 1;
      // a suit's shade is warm (three values a vertex), the others' grey
      const [g, b] = light?.itemSize === 3 ? [light.getY(i), light.getZ(i)] : [k, k];
      color.push(tint.r * k, tint.g * g, tint.b * b);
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

/** Keeps only the triangles of an arm that reach beyond `x` (rest pose, arms out): the rest is inside the sleeve. */
function below(g: THREE.BufferGeometry, x: number): void {
  const p = g.getAttribute("position"), index = Array.from(g.index!.array);
  g.setIndex(index.filter((_, i) => [0, 1, 2].some((k) => Math.abs(p.getX(index[i - i % 3 + k])) > x)));
}

/** The geometry of `look` at detail `lod` (0 close, 1 near, 2 far), in the rest pose. */
export function buildPerson(people: People, look: Look, lod: number): THREE.BufferGeometry {
  const wear = outfit(people.parts, look), sex = wear.posed.split(" ")[0] as Sex, names = people.file.joints, file = people.file.sexes[sex]!;
  const at = names.map((_, j) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(file.joints[j].inverse).invert()));
  const part = (piece: string) => reshape(people.geometry(sex, piece, lod), names, at, wear.shape);
  const list: Added[] = [], cloud: Float32Array[] = [];
  const rest = (n: string) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(file.joints[names.indexOf(n)].inverse).invert());
  const sleeved = wear.sewn.some(([n]) => n === "shirt" || n === "coat");
  // the survivor's suit is cut from the body and replaces the bare arms
  const suited = wear.gear.includes("spacesuit");
  if (suited) list.push(...survivorSuit(["torso", "legs", "arms"].map(part), names, rest, lod, look.hung));
  // the worn helmet: it follows the head, which is pressed inside it
  let worn: ReturnType<typeof around> | undefined;
  if (suited && !look.hung) {
    const eyes = new THREE.Box3().setFromBufferAttribute(part("eyes").getAttribute("position") as THREE.BufferAttribute);
    worn = around(eyes.getCenter(new THREE.Vector3()));
    for (const piece of helmet(worn.r)) {
      piece.g.translate(worn.centre.x, worn.centre.y, worn.centre.z);
      list.push({ ...piece, joint: names.indexOf("Head"), kind: 0 });
    }
  }
  for (const [piece, tile, tint] of wear.worn) {
    if (suited && piece === "arms") continue;
    const source = part(piece);
    const flat = sex === "female" ? FLAT[piece] : undefined;
    const g = piece === "hair_long" ? offFace(source, part("eyes")) : piece === "brows" ? heavy(source, wear.brow * (sex === "female" ? 0.45 : 1))
      : flat !== undefined ? straight(source, rest("spine_03"), rest("pelvis"), flat, piece === "head" ? rest("neck_01").y - 0.02 : Infinity)
      : source;
    // bare upper arms would come through a sleeve: under cloth only the forearms and hands are kept
    if (sleeved && piece === "arms") below(g, Math.abs(rest("lowerarm_l").x));
    const made = !suited ? g : piece === "head" ? stubble(g, part("eyes"), sex === "female") : piece === "hair_parted" ? tousled(g, part("eyes")) : piece === "eyes" ? open(g)
      : piece === "brows" ? calm(g) : g;
    const pressed = worn && /^(hair|head$)/.test(piece) ? inside(made, worn.centre, worn.r) : made;
    // his boots are of the light brown leather of the drawing
    const boot = suited && piece === "ranger_boots";
    list.push({ g: pressed, tile: boot ? "plain" : tile, tint: boot ? 0x98704a : tint, kind: /hair|brows|eyes|apron|skirt|torso|legs|shorts|bandeau|bib|kilt|robe|poncho|cape|loincloth|yoke|shirt/.test(piece) ? NO_LINE : 0 });
    if (/tunic|skirt|trousers|apron|vest|coat|torso|robe|kilt|bib|poncho|cape|shorts|yoke|shirt/.test(piece)) cloud.push(g.getAttribute("position").array as Float32Array);
  }
  if (wear.sewn.length) {
    // cloth is lofted round the whole body, whatever of it is shown
    const body: Flesh[] = ["torso", "legs", "arms"].flatMap((piece) => {
      const source = part(piece), flat = sex === "female" ? FLAT[piece] : undefined;
      return flesh(flat === undefined ? source : straight(source, rest("spine_03"), rest("pelvis"), flat, Infinity), names);
    });
    // under a vest or a coat the shirt keeps only its sleeves and collar
    const under = wear.sewn.some(([n]) => n === "vest" || n === "coat") ? wear.sewn.find(([n]) => n === "shirt")?.[1] : undefined;
    for (const [name, tint] of wear.sewn) {
      const skull = [part("head"), part(file.meshes.hair_buns ? "hair_buns" : "hair_long")].flatMap((g) => flesh(g, names));
      for (const made of GARMENTS[name]({ body, skull, rest, joint: (n) => names.indexOf(n), under }, tint)) {
        // closed cloth has the dark line of the person; flat strips would show their backs
        list.push({ ...made, kind: made.g.userData.flat ? NO_LINE : 0 });
        // what is put on after lies on top of what is already worn
        body.push(...flesh(made.g, names));
        cloud.push(made.g.getAttribute("position").array as Float32Array);
      }
    }
  }
  if (wear.beard !== undefined) list.push({ g: beard(part("head"), part("eyes"), Object.keys(wear.shape).length ? 0.6 : 1), tile: "hair", tint: wear.beard, kind: NO_LINE });
  const chest = rest("spine_03");
  // what is tied, held and carried: only seen from near enough
  if (lod < 2) {
    const body: Body = { pieces: [], cloud, rest };
    dress(body, wear.ties);
    for (const p of body.pieces) list.push({ g: p.g, tile: p.tile, joint: names.indexOf(p.joint), kind: NO_LINE + PLAIN });
  }
  const held = NO_LINE + PLAIN;
  // hats and loads stay at every detail: they tell the trades apart from far
  const hair = wear.worn.find(([, tile]) => tile === "hair")?.[2];
  for (const name of wear.gear) if (name !== "spacesuit") {
    for (const p of GEAR[name](rest)) {
      const joint = names.indexOf(p.joint);
      if (p.sway) hang(p.g, joint, names.length + 2);
      list.push({ ...p, tint: p.tile === "hair" ? hair : p.tint, joint: p.sway ? undefined : joint, kind: PLAIN });
    }
  }
  if (wear.basket) for (const p of basketParts(wear.basket, chest)) list.push({ ...p, joint: names.indexOf("spine_03"), kind: PLAIN });
  if (wear.tool) for (const p of toolParts(wear.tool)) list.push({ ...p, joint: names.length, kind: held });
  for (const p of logParts()) list.push({ ...p, joint: names.length + 1, kind: held + LOG });
  // the sack on the back, for the other loads (tinted by what is in it)
  const sack = new THREE.SphereGeometry(0.2, 9, 7).scale(1, 1.15, 0.8).translate(chest.x, chest.y - 0.06, chest.z - 0.24);
  list.push({ g: sack, tile: "trousers", joint: names.indexOf("spine_03"), kind: SACK });
  // the glass of the helmet is drawn apart (polished black), from near and from far: the face never shows
  const out = join(list.filter((a) => a.tint !== GLASS)), glass = list.filter((a) => a.tint === GLASS);
  if (glass.length) out.userData.glass = join(glass);
  // the hollows are baked once a look (the far figures are too small to show them)
  const kind = out.getAttribute("aKind");
  // (lighter on the face: no black hole under the brow)
  const spot = out.getAttribute("position"), neck = rest("neck_01").y;
  // (not on lofted cloth: two layers close together would hollow each other into blotches)
  const sheet = new Set([tileOf("cotton")[0], tileOf("weave")[0]]), tiles = out.getAttribute("aTile");
  if (lod < 2) bakeHollows(out, (i) => kind.getX(i) % 8 > 1 || !suited && sheet.has(tiles.getX(i)), (i) => spot.getY(i) > neck && spot.getZ(i) > (suited ? -0.06 : 0.03) ? (suited ? 0 : 0.3) : 1);
  return out;
}
