/// <reference lib="dom" />
/** The page's side of landWorker.ts: asks for a small map and makes its picture. */
import { SIDE } from "@iso-engine/generator/map/landPicture.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import type { LandPicture, LandWanted } from "../../../libs/web/gameUi/start/landPicker.ts";
import type { LandIn, LandOut } from "./landWorker.ts";


export function landDrawer(base: MapConf): (wanted: LandWanted) => Promise<LandPicture> {
  let worker: Worker | null = null;
  let last = 0;
  const waiting = new Map<number, (land: LandPicture) => void>();
  return (wanted) => {
    worker ??= Object.assign(new Worker(new URL("./landWorker.ts", import.meta.url), { type: "module" }), {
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
      worker!.postMessage({ id, base, wanted } satisfies LandIn);
    });
  };
}
