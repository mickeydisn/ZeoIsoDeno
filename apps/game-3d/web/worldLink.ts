/**
 * The only place where the page asks the 3D world for things that may not exist yet (they are written by
 * another team in iso-game/3d). Every call is optional: without the function, nothing happens.
 */
import type { Scene3D } from "@iso-game/3d/scene.ts";

export interface LinkedScene {
  setWeather?(kind: string, power: number): void;
  setFogOfWar?(seen: (x: number, y: number) => boolean): void;
  setPlayerColours?(suit: string, accent: string): void;
}

export function worldLink(scene: Scene3D) {
  const s = scene as unknown as LinkedScene;
  return {
    weather: (kind: string, power: number) => s.setWeather?.(kind, power),
    fog: (seen: (x: number, y: number) => boolean) => s.setFogOfWar?.(seen),
    /** The body works today; the colours once the scene takes them. */
    hero(species: string, suit: string, accent: string) {
      if (scene.player.opts.species !== species) scene.player.setSpecies(species);
      s.setPlayerColours?.(suit, accent);
    },
  };
}
