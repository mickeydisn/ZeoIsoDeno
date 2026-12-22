/// <reference lib="dom" />
/**
 * The real page of the game, plus a way for the trial `gensJeu.ts` to stand people in it: served in place of main.ts
 * by serveur.ts (ZEO_ENTRY), so both use the same three.js.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import "../web/main.ts";
import { loadPeople } from "../../../libs/3d/character/people/load.ts";
import { Person } from "../../../libs/3d/character/people/person.ts";

export interface Stand {
  x: number;
  y: number;
  turn: number;
  clip: string;
  time: number;
  log?: boolean;
  axe?: boolean;
}

/** A little bigger than 1.8 m for 3 m a tile, so he reads from above; the doors still take him. */
const SIZE = 1.3 / 3;

(globalThis as any).__gens = async (list: Stand[]) => {
  const jeu = (globalThis as any).__jeu, people = await loadPeople("/people");
  for (const s of list) {
    const person = new Person(people);
    if (s.log || s.axe) person.carry(!!s.log);
    person.group.scale.setScalar(SIZE);
    person.group.position.set(s.x, jeu.world.groundAt(s.x, s.y)?.y ?? 0, s.y);
    person.group.rotation.y = s.turn;
    jeu.scene.player.group.add(person.group);
    person.pose(s.clip, s.time);
  }
};
export { THREE };
