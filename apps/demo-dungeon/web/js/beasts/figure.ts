/** A beast on the screen: its body from the Voxel Rigger, one mesh a joint, posed live from the rigger's animations. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { buildCharacter } from "../../../../../libs/3d/character/buildCharacter.ts";
import { ROLE_COLORS, STICK_PRESETS } from "../../../../../libs/3d/character/constants.ts";
import { applyStyles } from "../../../../../libs/3d/character/partStyle.ts";
import { blend } from "../../../../../libs/3d/character/pose.ts";
import { buildPresets } from "../../../../../libs/3d/character/presets.ts";
import { createSpecies, SPECIES } from "../../../../../libs/3d/character/species.ts";
import type { AppearanceConfig, Pose } from "../../../../../libs/3d/character/types.ts";
import { grown, RISE } from "../pack.ts";
import { UNIT } from "../player.ts";
import type { Beast } from "./arena.ts";

/** The blocks that hang from one joint as one mesh, their colours in it; null: none is seen. */
function joined(joint: THREE.Object3D): THREE.BufferGeometry | null {
  const position: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = [], v = new THREE.Vector3(), turn = new THREE.Matrix3();
  joint.children.forEach((m, n) => {
    if (!(m instanceof THREE.Mesh) || !m.visible) return;
    // a hair bigger each: faces in one plane do not fight
    m.scale.multiplyScalar(1 + n * 0.0004);
    m.updateMatrix();
    turn.getNormalMatrix(m.matrix);
    const g = m.geometry as THREE.BufferGeometry, first = position.length / 3, { r, g: green, b } = (m.material as THREE.MeshLambertMaterial).color;
    for (let i = 0; i < g.attributes.position.count; i++) {
      position.push(...v.fromBufferAttribute(g.attributes.position as THREE.BufferAttribute, i).applyMatrix4(m.matrix).toArray());
      normal.push(...v.fromBufferAttribute(g.attributes.normal as THREE.BufferAttribute, i).applyMatrix3(turn).normalize().toArray());
      color.push(r, green, b);
    }
    for (let i = 0; i < g.index!.count; i++) index.push(first + g.index!.getX(i));
  });
  if (!index.length) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  out.setIndex(index);
  return out;
}

/** What all beasts of a species share: the body to copy and its animations. */
class Model {
  readonly body: THREE.Group;
  readonly names: string[];
  /** Tiles from the feet to the top. */
  readonly tall: number;
  private poses = new Map<string, Pose[]>();
  private make: (name: string) => Pose[];

  constructor(species: string) {
    const def = SPECIES[species];
    if (!def) throw new Error(`no species ${species}`);
    const rig = buildCharacter(new THREE.Scene());
    const palette: Record<string, string> = { ...Object.fromEntries(Object.entries(ROLE_COLORS).map(([role, c]) => [role, `#${c.toString(16).padStart(6, "0")}`])), ...def.palette };
    const maker = createSpecies(rig, () => palette);
    maker.apply(species);
    applyStyles({ palette, parts: {}, styles: {}, round: def.round } as unknown as AppearanceConfig, rig.parts);
    const all = buildPresets(rig.joints, rig.jointNames);
    this.make = (name) => {
      if (!all[name]) throw new Error(`no animation ${name}`);
      return maker.decorate(all[name]());
    };
    rig.world.rotation.x = Math.PI / 2;
    rig.world.scale.setScalar(UNIT);
    for (const mark of rig.marks) mark.parent!.remove(mark);
    for (const joint of [...Object.values(rig.joints), rig.stick]) {
      const g = joined(joint);
      for (const m of joint.children.filter((c) => c instanceof THREE.Mesh)) joint.remove(m);
      if (g) joint.add(new THREE.Mesh(g));
    }
    this.body = rig.world, this.names = rig.jointNames;
    blend(rig.joints, rig.jointNames, this.frames("Idle")[0], this.frames("Idle")[0], 0);
    rig.world.updateMatrixWorld(true);
    this.tall = new THREE.Box3().setFromObject(rig.world).max.z;
  }
  frames(name: string): Pose[] {
    const had = this.poses.get(name) ?? this.make(name);
    this.poses.set(name, had);
    return had;
  }
}
const models = new Map<string, Model>();
const modelOf = (species: string): Model => {
  const had = models.get(species) ?? new Model(species);
  models.set(species, had);
  return had;
};

const SKIN = new THREE.MeshLambertMaterial({ vertexColors: true });
/** A beast just struck. */
const FLASH = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.9 });
const SHADE = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false }), DISC = new THREE.CircleGeometry(1, 20);
/** The animations that go round; the others stop at their last frame. */
const ROUND = new Set(["Idle", "Walk", "Run", "Dizzy", "Angry", "Tired"]);

/** What a figure shows of a beast. */
export type Posed = Pick<Beast, "role" | "size" | "life" | "clock" | "born" | "struck" | "knock" | "pose" | "x" | "y" | "z" | "heading" | "lift" | "phase" | "fight"> & { kind: { species: string } };

export class Figure {
  readonly body = new THREE.Group();
  readonly tall: number;
  private model: Model;
  private rig: THREE.Group;
  private joints: Record<string, THREE.Group> = {};
  private stick: THREE.Object3D;
  private shade: THREE.Mesh;
  private skin: THREE.MeshLambertMaterial;
  private meshes: THREE.Mesh[] = [];
  private lit = false;

  constructor(readonly beast: Posed, private glow: THREE.Color) {
    this.model = modelOf(beast.kind.species), this.tall = this.model.tall * beast.size;
    this.rig = this.model.body.clone(true);
    // the boss changes colour in its rage: its own skin
    this.skin = beast.role === "boss" ? SKIN.clone() : SKIN;
    this.rig.traverse((o) => {
      if (o instanceof THREE.Mesh) o.material = this.skin, this.meshes.push(o);
      else if (this.model.names.includes(o.name)) this.joints[o.name] = o as THREE.Group;
    });
    this.stick = this.rig.getObjectByName("stick")!;
    this.shade = new THREE.Mesh(DISC, SHADE);
    this.shade.scale.setScalar(beast.role === "boss" ? 0.75 : 0.36);
    this.body.add(this.rig, this.shade);
  }

  /** As the beast is now; `clock`: that of the dungeon, which it appears with. */
  update(clock: number): void {
    const { beast: b, model, body, stick } = this, t = Math.max(0, Math.min(1, (clock - b.born) / RISE));
    // fallen, it sinks
    const gone = b.life > 0 ? 0 : Math.max(0, Math.min(1, (b.clock - 0.9) / 0.5)), lit = b.struck < 0.12;
    body.visible = t > 0 && gone < 1 && b.lift > -2.5;
    if (!body.visible) return;
    const frames = model.frames(b.pose.name), i = Math.min(3, Math.floor(b.pose.at)), next = ROUND.has(b.pose.name) ? (i + 1) % 4 : Math.min(3, i + 1);
    blend(this.joints, model.names, frames[i], frames[next], b.pose.at - i);
    stick.visible = STICK_PRESETS.has(b.pose.name);
    // struck, it is pushed and flattened, then springs back
    const k = Math.max(0, 1 - b.struck / 0.28), push = b.role === "boss" ? 0.3 * k * k : 0.15 * k * k, flat = Math.sin(k * Math.PI * 1.5) * k * 0.28;
    body.position.set(b.x + Math.cos(b.knock) * push, b.y + Math.sin(b.knock) * push, b.z);
    body.scale.x = body.scale.y = (1 - flat) * b.size;
    body.rotation.z = b.heading + Math.PI / 2;
    body.scale.z = Math.max(0.01, grown(t) * (1 - gone) * (1 + flat) * b.size);
    if (lit !== this.lit) {
      this.lit = lit;
      for (const m of this.meshes) m.material = lit ? FLASH : this.skin;
    }
    this.rig.position.z = b.lift / b.size;
    this.shade.position.z = 0.03, this.shade.visible = b.lift > -0.5;
    if (this.skin !== SKIN) this.skin.emissive.copy(this.glow).multiplyScalar(b.phase === 2 ? 0.16 + 0.08 * Math.sin(b.fight * 6) : 0);
  }
  dispose(): void {
    if (this.skin !== SKIN) this.skin.dispose();
  }
}
