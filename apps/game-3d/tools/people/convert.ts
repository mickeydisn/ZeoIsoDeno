/**
 * Turns the Quaternius packs (CC0) into the people of the game: iso-config/3d-people/.
 *   deno run -A --no-lock apps/game-3d/tools/people/convert.ts <folder of the unpacked packs>
 * Needs ffmpeg in the PATH (textures reduced and written in webp). See iso-config/3d-people/README.md.
 */
import * as THREE from "three";
import { loadModel, type Primitive } from "./gltf.ts";
import { cut, join, rebind } from "./mesh.ts";
import { simplify } from "./simplify.ts";
import { occlusion, thicken, widen } from "./shape.ts";
import { bake, FPS } from "./clips.ts";
import { Bin, packMesh, packTurns } from "./pack.ts";
import { type Texture, writeTexture } from "./textures.ts";
import type { PeopleFile, Sex } from "../../../../libs/3d/character/people/format.ts";

const [packs] = Deno.args;
if (!packs) throw new Error("usage: convert.ts <folder of the unpacked packs>");
const OUT = new URL("../../../../iso-config/3d-people/", import.meta.url);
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
/** The first person: the lumberjack. Name of the piece -> [file of the pack, material, triangles seen close]. */
const PIECES: Record<Sex, Record<string, [string, string, number]>> = {
  male: {
    ranger_body: ["Male_Ranger_Body", "ranger", 1600], ranger_arms: ["Male_Ranger_Arms", "ranger", 800],
    ranger_legs: ["Male_Ranger_Legs", "ranger", 700], ranger_boots: ["Male_Ranger_Feet_Boots", "ranger", 800],
    ranger_bracer: ["Male_Ranger_Arms_Bracer", "ranger", 300], ranger_belts: ["Male_Ranger_Body_Belts", "ranger", 500],
    ranger_pauldron: ["Male_Ranger_Acc_Pauldron", "ranger", 300],
  },
  female: {},
};
/** Hair of the pack -> [name, triangles]. */
const HAIR: Record<string, [string, number]> = {
  Hair_Long: ["hair_long", 700], Hair_SimpleParted: ["hair_parted", 600], Hair_Beard: ["hair_beard", 500],
  Eyebrows_Regular: ["brows", 150],
};
/** A citizen near gets 40 % of the triangles of a person seen close, one far 9 %. */
const LODS = [1, 0.4, 0.09];

const library = loadModel(`${ANIMS}/Unreal-Godot/UAL1_Standard.glb`);
const bin = new Bin();
const file: PeopleFile = { fps: FPS, joints: [], sexes: {} };

for (const sex of ["male"] as Sex[]) {
  const Sex = sex === "male" ? "Male" : "Female";
  const gltf = `${OUTFITS}/Exports/glTF (Godot-Unreal)`;
  const original = loadModel(`${gltf}/Outfits/${Sex}_Peasant.gltf`), skeleton = widen(original);
  file.joints = skeleton.joints;
  const parts: Record<string, { material: string; mesh: Primitive; budget: number }> = {};
  const add = (name: string, material: string, mesh: Primitive, budget: number) => {
    parts[name] = { material, mesh: thicken(mesh, skeleton), budget };
  };

  for (const [name, [source, material, budget]] of Object.entries(PIECES[sex])) {
    const model = loadModel(`${gltf}/Modular Parts/${source}.gltf`);
    add(name, material, join(model.primitives().map((p) => rebind(p, model, skeleton))), budget);
  }

  // head, hands and eyes from the base body: the rest of it is under the clothes
  const base = loadModel(`${BASE}/Base Characters/Godot - UE/Superhero_${Sex}_FullBody.gltf`);
  const bodies = base.primitives().map((p) => rebind(p, base, skeleton));
  const skin = bodies.find((p) => p.material.startsWith("MI_Superhero"))!;
  const neck = new THREE.Vector3().setFromMatrixPosition(skeleton.world[skeleton.joints.indexOf("neck_01")]).y;
  add("head", "skin", cut(skin, skeleton.joints, (j, x, y, z) => j === "Head" || j === "neck_01" || (y > neck - 0.09 && Math.abs(x) < 0.11 && z > -0.02)), 1400);
  add("arms", "skin", cut(skin, skeleton.joints, (j) => /^(hand|index|middle|ring|pinky|thumb|lowerarm)_/.test(j)), 900);
  add("eyes", "eyes", join(bodies.filter((p) => p.material === "MI_Eyes")), 100);

  for (const [source, [name, budget]] of Object.entries(HAIR)) {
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
/** Wear and dirt: sharp edges, then a grain. */
const GRIT = "unsharp=7:7:1.4,noise=alls=16:allf=u";
const TEXTURES: Record<string, Texture> = {
  ranger: { source: `${RANGER}_BaseColor.png`, orm: `${RANGER}_ORM.png`, size: 512, look: `hue=s=0.28,colorbalance=rs=0.05:rm=0.09:bm=-0.09:bs=-0.04,eq=contrast=1.15:brightness=-0.01:gamma=1.05,${GRIT}` },
  ranger_normal: { source: `${RANGER}_Normal.png`, size: 512, look: "null" },
  skin_male: { source: `${BASE_TEX}/T_Superhero_Male_Ligh.png`, size: 512, look: `eq=saturation=0.72:contrast=1.12:gamma=0.85,${GRIT}` },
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
