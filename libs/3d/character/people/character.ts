/** One person alone, as the player, the portraits and the world page move him: a herd of one in its own group. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Herd } from "./herd.ts";
import { kit } from "./kit.ts";
import type { Look } from "./outfit.ts";
import type { ClipName } from "./poser.ts";

/** Names of the rigger's animations -> our clips (the others stand). */
const CLIP_OF: Record<string, ClipName> = {
  Walk: "walk", Run: "run", Jump: "jump", Fall: "jump", Chop: "swing", Mine: "swing", Build: "hammer", Sit: "sit", Gather: "gather",
};
/** Height at rest, in metres. */
export const HEIGHT = 1.83;

export function person(look: Look) {
  const root = new THREE.Group(), herd = new Herd(), still = new THREE.Matrix4();
  let hung = false;
  root.add(herd.group);
  root.userData.dispose = () => herd.clear();
  return {
    root,
    /** Poses the rigger's animation `name` at `cycle` (1 = once through). Nothing shows until the files are loaded. */
    /** The survivor takes his helmet off (it hangs at the pack) or puts it back on. */
    bare(off: boolean): void {
      hung = off;
    },
    animate(name: string, cycle: number): void {
      const clip = CLIP_OF[name] ?? "idle";
      herd.put({ look: { ...(clip === "swing" || clip === "hammer" ? { ...look, tool: name === "Mine" ? "pick" : clip === "hammer" ? "hammer" : "axe" } : look), hung }, lod: 0, clip, cycle }, still);
      herd.done();
    },
    fit: 1 / HEIGHT,
    feet: 0,
    /** Heights walked in one cycle (measured once the files are loaded). */
    get stride() {
      return kit()?.of(look).stride ?? { Walk: 0.8, Run: 1.6 };
    },
  };
}
