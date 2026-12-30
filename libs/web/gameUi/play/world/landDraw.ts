/// <reference lib="dom" />
/**
 * The page's side of landWorker.ts: asks for a small map and makes its picture. `start` opens the worker: each page
 * serves its own entry, one line that imports landWorker.ts. `letters`: the length of the codes it draws (lands.ts).
 */
import { SIDE } from "@iso-engine/generator/map/lands/landPicture.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import type { LandPicture, LandWanted } from "../../start/landPicker.ts";
import type { LandIn, LandOut } from "./landWorker.ts";

export function landDrawer(base: MapConf, start: () => Worker, letters?: number): (wanted: LandWanted) => Promise<LandPicture> {
  let worker: Worker | null = null;
  let last = 0;
  const waiting = new Map<number, (land: LandPicture) => void>();
  return (wanted) => {
    worker ??= Object.assign(start(), {
      onmessage: ({ data }: MessageEvent<LandOut>) => {
        const canvas = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE });
        canvas.getContext("2d")!.putImageData(new ImageData(data.pixels, SIDE, SIDE), 0, 0);
        waiting.get(data.id)?.({ code: data.code, rough: data.rough, picture: canvas.toDataURL() });
        waiting.delete(data.id);
      },
    });
    const id = ++last;
    return new Promise((done) => {
      waiting.set(id, done);
      worker!.postMessage({ id, base, wanted: letters && "type" in wanted ? { ...wanted, letters } : wanted } satisfies LandIn);
    });
  };
}
