/** The things of the three inventories, made once. */
import { beings } from "../beings/analysis.ts";
import { nature } from "../nature/analysis.ts";
import type { Guide } from "../pages/guide.ts";
import { sounds } from "../sounds/analysis.ts";
import { hasPic, labelsOf } from "./sprite.ts";
import type { Thing } from "./thing.ts";

let files: Record<string, unknown> = {};
export const useSoundFiles = (all: Record<string, unknown>) => void (files = all);
export const soundFiles = () => files;
let mapItems: readonly { key: string }[] = [];
export const useMapItems = (all: readonly { key: string }[]) => void (mapItems = all);

const made = new WeakMap<Guide, Record<"sons" | "etres" | "nature", Thing[]>>();
export function inventoriesOf(g: Guide) {
  let out = made.get(g);
  if (!out) {
    made.set(g, out = { sons: sounds(g.rules, files), etres: beings(g.rules), nature: nature(g.rules, g.itemAge, labelsOf, mapItems) });
    for (const t of Object.values(out).flat()) t.pics = t.pics.filter(hasPic);
  }
  return out;
}
export const thingsOf = (g: Guide): Thing[] => Object.values(inventoriesOf(g)).flat();
