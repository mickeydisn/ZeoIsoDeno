/** The player's character in the chosen colours: in the world, and as a picture for the new game screen. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { disposeCharacter, makeCharacter } from "@iso-game/3d/actors.ts";
import { SPECIES } from "../../../libs/3d/character/species.ts";
import type { HeroLook } from "../../../libs/web/gameUi/start/heroLook.ts";

/** The palette roles the two colours paint (bodies without a role keep theirs). */
const paint = (suit: string, accent: string): Record<string, string> => {
  const darker = `#${new THREE.Color(suit).multiplyScalar(0.7).getHexString()}`;
  return { suit, suitD: darker, fur: suit, furB: darker, collar: accent, strap: accent, capeL: accent, capeD: accent, accent };
};

/** Runs `make` with the species painted, then puts its own palette back. */
export function withColours<T>(species: string, suit: string, accent: string, make: () => T): T {
  const def = SPECIES[species];
  // a body with no voxel species (the woman survivor) has nothing to paint
  if (!def) return make();
  const own = def.palette;
  def.palette = { ...own, ...paint(suit, accent) };
  try {
    return make();
  } finally {
    def.palette = own;
  }
}

let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;

function open() {
  if (studio) return studio;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(330, 390);
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffe6c4, 0.9);
  sun.position.set(2, 3, 4);
  scene.add(sun, new THREE.HemisphereLight(0xcfe0ff, 0x5a4a3a, 0.7));
  return studio = { renderer, scene, camera: new THREE.PerspectiveCamera(24, 330 / 390, 0.1, 100) };
}

export function heroPortrait(look: HeroLook): string | null {
  try {
    const { renderer, scene, camera } = open();
    const c = withColours(look.species, look.suit, look.accent, () => makeCharacter(look.species));
    c.animate("Idle", 0);
    if (!c.root.children.some((o) => o.children.length)) return null; // the people are still loading
    scene.add(c.root);
    // a person stands in metres on the ground: the same framing for all
    const mid = new THREE.Vector3(0, 0.96, 0), far = 2.15 * 0.6 / Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(mid.x + far * 0.35, mid.y + far * 0.1, mid.z + far);
    camera.lookAt(mid);
    renderer.render(scene, camera);
    scene.remove(c.root);
    disposeCharacter(c.root);
    return renderer.domElement.toDataURL("image/png");
  } catch (e) {
    console.warn("Portrait not drawn", e);
    return null;
  }
}
