/** One entry of an inventory of sounds, beings or nature. Pure data. */
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";

/** A drawing of a sheet of the game: the Asset Manager group and the label of the image. */
export interface Pic {
  sheet: string;
  label: string;
  /** The colours the land gives it: the text after "#" of its key. */
  filter?: string;
}

export interface Thing {
  /** With the head of its inventory: "son:", "etre:", "nat:". */
  id: string;
  name: string;
  group: string;
  /** 0: at every age. */
  age: number;
  /** What to say of it, one line each. */
  text: string[];
  /** The items it gives or takes. */
  items: string[];
  builds: string[];
  pics: Pic[];
  /** Nothing of the game uses it. */
  unused?: boolean;
  /** The file of iso-config/game-sounds it plays. */
  sound?: string;
}

export const thing = (t: Partial<Thing> & Pick<Thing, "id" | "name" | "group">): Thing => ({ age: 0, text: [], items: [], builds: [], pics: [], ...t });
export const firstAge = (list: readonly BuildDef[]): number => list.length ? Math.min(...list.map((b) => b.age ?? 1)) : 0;
export const buildsWhere = (rules: Rules, f: (b: BuildDef) => unknown): BuildDef[] => rules.builds.filter(f);
