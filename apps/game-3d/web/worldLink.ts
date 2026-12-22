/**
 * The only place where the page asks the 3D world for things that may not exist yet (they are written by
 * another team in iso-game/3d). Every call is optional: without the function, nothing happens.
 */
import type { Scene3D } from "@iso-game/3d/scene.ts";
import { withColours } from "./heroBody.ts";

export interface LinkedScene {
  setWeather?(kind: string, power: number): void;
  setFogOfWar?(seen: (x: number, y: number) => boolean): void;
  setPlayerColours?(suit: string, accent: string): void;
}

let fogShown = "";

export function worldLink(scene: Scene3D) {
  const s = scene as unknown as LinkedScene;
  return {
    weather: (kind: string, power: number) => s.setWeather?.(kind, power),
    fog(key: string, seen: (x: number, y: number) => boolean) {
      if (key === fogShown) return;
      fogShown = key;
      s.setFogOfWar?.(seen);
    },
    /** The body and the colours chosen (the character is built again with them). */
    hero(species: string, suit: string, accent: string) {
      withColours(species, suit, accent, () => scene.player.setSpecies(species));
      s.setPlayerColours?.(suit, accent);
    },
  };
}
