/**
 * Turns the Quaternius packs (CC0) into the people of the game: iso-config/3d-people/.
 *   deno run -A --no-lock apps/game-3d/tools/people/convert.ts <folder of the unpacked packs>
 * Needs ffmpeg in the PATH (textures reduced and written in webp). See iso-config/3d-people/README.md.
 */
import * as THREE from "three";
import { PEOPLE_DIR } from "@iso-engine/config/paths.ts";
import { loadModel, type Primitive } from "./gltf.ts";
import { cut, join, rebind } from "./mesh.ts";
import { hung, layer, places } from "./garments.ts";
import { wardrobe } from "./wardrobe.ts";
import { simplify } from "./simplify.ts";
import { occlusion, thicken, widen } from "./shape.ts";
import { bake, FPS } from "./clips.ts";
import { Bin, packMesh, packTurns } from "./pack.ts";
import { type Texture, writeTexture } from "./textures.ts";
import type { PeopleFile, Sex } from "../../../../libs/3d/character/people/format.ts";

const [packs] = Deno.args;
if (!packs) throw new Error("usage: convert.ts <folder of the unpacked packs>");
const OUT = new URL(`../../../../${PEOPLE_DIR}/`, import.meta.url);
const outPath = (name: string) => decodeURIComponent(new URL(name, OUT).pathname).replace(/^\/([A-Za-z]:)/, "$1");

/** The folder of a pack (each zip holds one folder in one folder). */
function pack(name: string): string {
  const outer = `${packs}/${name}`;
  return `${outer}/${[...Deno.readDirSync(outer)].find((e) => e.isDirectory)!.name}`;
}
const OUTFITS = pack("Modular Character Outfits - Fantasy"), BASE = pack("Universal Base Characters");
const ANIMS = pack("Universal Animation Library");

/** Clips of the game -> clips of the library. */
const CLIPS: Record<string, string> = {
  idle: "Idle_Loop", talk: "Idle_Talking_Loop", walk: "Walk_Loop", run: "Jog_Fwd_Loop", sit: "Sitting_Idle_Loop",
  interact: "Interact", pickup: "PickUp_Table", kneel: "Fixing_Kneeling", chop: "Sword_Attack", hammer: "Punch_Cross",
  push: "Push_Loop", jump: "Jump_Loop", jumpStart: "Jump_Start", land: "Jump_Land", dance: "Dance_Loop",
};
/** Pieces of the packs: name -> [file (`$` = Male or Female), material, triangles seen close]. */
const PIECES: Record<string, [string, string, number]> = {
  ranger_boots: ["$_Ranger_Feet_Boots", "ranger", 900],
  hood: ["$_Ranger_Head_Hood", "cloth", 700],
};
/** Hair of the packs -> [name, triangles]. */
const HAIR: Record<Sex, Record<string, [string, number]>> = {
  male: { Hair_Long: ["hair_long", 700], Hair_SimpleParted: ["hair_parted", 600], Hair_Beard: ["hair_beard", 500], Eyebrows_Regular: ["brows", 150] },
  female: { Hair_Long: ["hair_long", 700], Hair_SimpleParted: ["hair_parted", 600], Hair_Buns: ["hair_buns", 700], Eyebrows_Female: ["brows", 150] },
};
/** A citizen near gets 40 % of the triangles of a person seen close, one far 9 %. */
const LODS = [1, 0.4, 0.09];

const library = loadModel(`${ANIMS}/Unreal-Godot/UAL1_Standard.glb`);
const bin = new Bin();
const file: PeopleFile = { fps: FPS, joints: [], sexes: {} };

for (const sex of ["male", "female"] as Sex[]) {
  const Sex = sex === "male" ? "Male" : "Female";
  const gltf = `${OUTFITS}/Exports/glTF (Godot-Unreal)`;
  const original = loadModel(`${gltf}/Outfits/${Sex}_Peasant.gltf`), skeleton = widen(original);
  file.joints = skeleton.joints;
  const parts: Record<string, { material: string; mesh: Primitive; budget: number }> = {};
  const add = (name: string, material: string, mesh: Primitive, budget: number) => {
    parts[name] = { material, mesh: thicken(mesh, skeleton), budget };
  };

  for (const [name, [source, material, budget]] of Object.entries(PIECES)) {
    const model = loadModel(`${gltf}/Modular Parts/${source.replace("$", Sex)}.gltf`);
    let mesh = join(model.primitives().map((p) => rebind(p, model, skeleton)));
    // of the boots only the foot: the wrapped shin is ours
    if (name === "ranger_boots") mesh = cut(mesh, skeleton.joints, (_, _x, y) => y < 0.17);
    add(name, material, mesh, budget);
  }

  // head, hands and eyes from the base body: the rest of it is under the clothes
  const base = loadModel(`${BASE}/Base Characters/Godot - UE/Superhero_${Sex}_FullBody.gltf`);
  const bodies = base.primitives().map((p) => rebind(p, base, skeleton));
  const skin = bodies.find((p) => p.material.startsWith("MI_Superhero"))!;
  const neck = new THREE.Vector3().setFromMatrixPosition(skeleton.world[skeleton.joints.indexOf("neck_01")]).y;
  add("head", "skin", cut(skin, skeleton.joints, (j, x, y, z) => j === "Head" || j === "neck_01" || (y > neck - 0.09 && Math.abs(x) < 0.11 && z > -0.02)), 1400);
  add("arms", "skin", cut(skin, skeleton.joints, (j) => /^(hand|index|middle|ring|pinky|thumb|lowerarm|upperarm)_/.test(j)), 900);
  add("eyes", "eyes", join(bodies.filter((p) => p.material === "MI_Eyes")), 100);

  // the clothes, cut from the body (already thickened) and hung around its hips
  const flesh = thicken(skin, skeleton), at = places(skeleton);
  const waist = at("pelvis").y + 0.1, knee = at("calf_l").y, ankle = at("foot_l").y;
  const shoulder = Math.abs(at("upperarm_l").x), elbow = Math.abs(at("lowerarm_l").x), wrist = Math.abs(at("hand_l").x);
  const along = (x: number, from: number, to: number) => (Math.abs(x) - from) / (to - from);
  const tear = (a: number) => 0.09 * Math.abs(Math.sin(a * 90) * Math.sin(a * 47));
  const garment = (name: string, material: string, mesh: Primitive, budget: number) => parts[name] = { material, mesh, budget };
  garment("tunic", "tunic", layer(flesh, skeleton, (v) =>
    /^(spine|pelvis|clavicle)/.test(v.joint) && v.y > waist - 0.12 && v.y < neck - 0.02 + Math.abs(v.x) * 0.2 &&
      !(v.z > 0 && Math.abs(v.x) < (v.y - neck + (sex === "male" ? 0.16 : 0.07)) * 0.35) ||
    /^(upperarm|clavicle|spine_03)/.test(v.joint) && along(v.x, shoulder, elbow) < 0.58 + tear(v.y + v.z) && v.y > 1,
  (v) => 0.034 + 0.008 * Math.sin(v.y * 55 + v.x * 20), 14), 2600);
  garment("skirt", "tunic", hung([flesh], skeleton, waist + 0.02, (waist + knee) / 2 - 0.04, -Math.PI, Math.PI, 0.04, 0.1), 600);
  garment("dress", "cloth", hung([flesh], skeleton, waist + 0.02, ankle + 0.16, -Math.PI, Math.PI, 0.045, 0.02), 700);
  garment("sleeves", "cloth", layer(flesh, skeleton, (v) => /^(lowerarm|upperarm)_/.test(v.joint) && along(v.x, shoulder, elbow) > 0.45 && along(v.x, elbow, wrist) < 0.9,
    () => 0.022, 6), 600);
  garment("apron", "red", hung([flesh], skeleton, waist, knee - 0.03, -0.5, 0.5, 0.135, 0.07), 200);
  garment("trousers", "trousers", layer(flesh, skeleton, (v) => /^(pelvis|thigh|calf)/.test(v.joint) && v.y < waist && v.y > ankle + 0.04,
    () => 0.012), 1200);
  garment("wraps", "wrap", layer(flesh, skeleton, (v) => /^(calf|foot)/.test(v.joint) && v.y > ankle + 0.02 && v.y < knee - 0.05,
    (v) => 0.028 + 0.012 * Math.abs(Math.sin(v.y * 75 + v.x * 25))), 800);
  garment("fur", "fur", layer(flesh, skeleton, (v) => /^(calf|thigh)/.test(v.joint) && v.y > knee - 0.13 - tear(v.x + v.z) * 0.5 && v.y < knee - 0.01,
    (v) => 0.062 + 0.018 * Math.sin(v.x * 190) * Math.sin(v.z * 170)), 500);
  garment("bracers", "straps", layer(flesh, skeleton, (v) => /^(lowerarm|hand)/.test(v.joint) && along(v.x, elbow, wrist) > 0.2 && along(v.x, elbow, wrist) < 0.92,
    (v) => 0.014 + 0.007 * Math.abs(Math.sin(v.x * 85 + v.z * 40))), 800);

  wardrobe({ garment, flesh, skin, skeleton, at, tear });

  for (const [source, [name, budget]] of Object.entries(HAIR[sex])) {
    const model = loadModel(`${BASE}/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/${source}.gltf`);
    add(name, "hair", join(model.primitives().map((p) => rebind(p, model, skeleton))), budget);
  }

  const meshes: NonNullable<PeopleFile["sexes"][Sex]>["meshes"] = {};
  const cloud = Object.values(parts).map((p) => p.mesh);
  for (const [name, part] of Object.entries(parts)) {
    let mesh = part.mesh;
    const lods = LODS.map((share) => {
      mesh = simplify(mesh, Math.round(part.budget * share));
      return packMesh(bin, mesh, occlusion(mesh, cloud));
    });
    const reach = Math.max(...part.mesh.position.filter((_, i) => i % 3 === 0).map(Math.abs));
    meshes[name] = { material: part.material, lods };
    console.log(sex, name, `${part.mesh.index.length / 3} -> ${lods.map((l) => l.triangles).join(" / ")}`, `reach ${reach.toFixed(2)}`);
  }

  const joints = skeleton.joints.map((_, j) => ({
    parent: skeleton.parents[j],
    position: skeleton.rest[j].position.toArray(),
    quaternion: skeleton.rest[j].quaternion.toArray(),
    inverse: skeleton.world[j].clone().invert().toArray(),
  }));
  const clips: NonNullable<PeopleFile["sexes"][Sex]>["clips"] = {};
  for (const [name, source] of Object.entries(CLIPS)) {
    const clip = bake(library, skeleton, source, name);
    clips[name] = {
      duration: clip.duration,
      pelvis: bin.add(Float32Array.from(clip.pelvis)),
      tracks: clip.tracks.map((t) => packTurns(bin, t.values)),
    };
  }
  file.sexes[sex] = { joints, meshes, clips };
}

const RANGER = `${OUTFITS}/Textures/Ranger/T_Ranger`, BASE_TEX = `${BASE}/Base Characters/Textures`;
const TEXTURES: Record<string, Texture> = {
  // all the pack's colours gone, then one brown-grey leather with its darks lifted
  ranger: { source: `${RANGER}_BaseColor.png`, orm: `${RANGER}_ORM.png`, size: 512, look: `hue=s=0,lutrgb=r='66+val*0.8':g='53+val*0.7':b='42+val*0.58',unsharp=7:7:1.0,noise=alls=8:allf=u` },
  ranger_normal: { source: `${RANGER}_Normal.png`, size: 512, look: "null" },
  skin_female: { source: `${BASE_TEX}/T_Superhero_Female_Light_BaseColor.png`, size: 512, look: "eq=saturation=0.66:gamma=1.0:contrast=0.98,unsharp=5:5:0.7,noise=alls=4:allf=u" },
  skin_male: { source: `${BASE_TEX}/T_Superhero_Male_Ligh.png`, size: 512, look: "eq=saturation=0.66:gamma=1.0:contrast=0.98,unsharp=5:5:0.7,noise=alls=4:allf=u" },
  hair: { source: `${BASE}/Hairstyles/Textures/T_Hair_1_BaseColor.png`, size: 256, look: "eq=contrast=1.6:brightness=-0.05" },
  eyes: { source: `${BASE_TEX}/T_Eye_Brown.png`, size: 64, look: "eq=saturation=0.6:gamma=0.8" },
};

await Deno.mkdir(OUT, { recursive: true });
for (const [name, texture] of Object.entries(TEXTURES)) await writeTexture(texture, outPath(`${name}.webp`));
await Deno.writeFile(new URL("people.bin", OUT), bin.bytes());
await Deno.writeTextFile(new URL("people.json", OUT), JSON.stringify(file));
await Deno.copyFile(`${OUTFITS}/License_Standard.txt`, outPath("LICENSE.txt"));
let total = 0;
for await (const e of Deno.readDir(OUT)) total += (await Deno.stat(new URL(e.name, OUT))).size;
console.log(`iso-config/3d-people: ${(total / 1048576).toFixed(2)} MB`);
