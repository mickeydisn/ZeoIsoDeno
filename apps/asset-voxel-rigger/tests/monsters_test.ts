/** The monsters, two a dungeon, and the bosses, one: able to play every animation, standing on the ground, and nothing of them left on the next character. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { assert, assertEquals } from "@std/assert";
import { buildCharacter } from "../../../libs/3d/character/buildCharacter.ts";
import { ROLE_COLORS } from "../../../libs/3d/character/constants.ts";
import { BOSSES } from "../../../libs/3d/character/bosses.ts";
import { MONSTERS } from "../../../libs/3d/character/monsters.ts";
import { loadRaw } from "../../../libs/3d/character/pose.ts";
import { buildPresets } from "../../../libs/3d/character/presets.ts";
import { createSpecies } from "../../../libs/3d/character/species.ts";

/** dungeonGraph.ts: DungeonId. */
const DUNGEONS = ["barrows", "camp", "necropolis", "cathedral", "foundry", "junction", "launchsite"];
const ALL = { ...MONSTERS, ...BOSSES };

Deno.test("two monsters and a boss for each dungeon, in colours that exist", () => {
  const homes = Object.values(MONSTERS).map((m) => m.dungeon!);
  assertEquals(homes.sort(), DUNGEONS.flatMap((d) => [d, d]).sort());
  assertEquals(Object.values(BOSSES).map((b) => b.dungeon!).sort(), DUNGEONS.toSorted());
  for (const [name, m] of Object.entries(ALL)) for (const [, role] of m.blocks!) assert(role in ROLE_COLORS && role in m.palette, `${name}: ${role}`);
});

Deno.test("each monster plays every animation, and the human comes back whole after it", () => {
  const rig = buildCharacter(new THREE.Scene()), species = createSpecies(rig, () => ({}));
  const presets = buildPresets(rig.joints, rig.jointNames);
  const look = () => JSON.stringify([
    rig.parts.map((m) => [m.userData.part, m.visible, m.position.toArray(), (m.geometry as THREE.BoxGeometry).parameters.width]),
    rig.jointNames.map((n) => rig.joints[n].userData.base), rig.stick.scale.x, rig.stick.position.y,
  ]);
  const size = () => {
    loadRaw(rig.joints, rig.jointNames, presets.Idle()[0]);
    rig.world.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of rig.parts) if (m.visible && m.parent !== rig.stick) box.expandByObject(m);
    return box;
  };
  species.apply("Human");
  const human = look(), tallest = 2 * size().max.y;
  for (const name of Object.keys(ALL)) {
    species.apply(name);
    assertEquals(species.kindOf(name), name in BOSSES ? "boss" : "monster");
    for (const [preset, make] of Object.entries(presets)) {
      for (const pose of species.decorate(make())) for (const { p, q } of Object.values(pose)) assert([...p, ...q].every(Number.isFinite), `${name} ${preset}`);
    }
    const box = size();
    assert(box.max.y <= tallest && box.max.x - box.min.x <= tallest, `${name} is more than twice the player`);
    if (name in BOSSES) assert(rig.stick.scale.x >= 1.5, `${name}: its weapon is a human's`);
    assert(Math.abs(box.min.y) < 1.6, `${name} stands at ${box.min.y}`);
    species.apply("Human");
    loadRaw(rig.joints, rig.jointNames, presets.Idle()[0]);
    assertEquals(look(), human, name);
  }
});
