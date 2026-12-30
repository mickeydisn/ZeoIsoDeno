/** The two files the lights need, both gzipped. */
import { LIGHT_MASKS_PATH, LightMasks, zip } from "@iso-engine/asset/lightMask.ts";
import { type Volumes, VOLUMES_PATH } from "@iso-engine/asset/plantVolume.ts";

async function unzipped(origin: string, path: string) {
  const reply = await fetch(`${origin}/${path}`);
  if (!reply.ok) throw new Error(`${path}: status ${reply.status}`);
  return await zip(new Uint8Array(await reply.arrayBuffer()), new DecompressionStream("gzip"));
}

export async function readLightMasks(origin: string): Promise<LightMasks> {
  return new LightMasks(await unzipped(origin, LIGHT_MASKS_PATH));
}

export async function readVolumes(origin: string): Promise<Volumes> {
  return JSON.parse(new TextDecoder().decode(await unzipped(origin, VOLUMES_PATH)));
}
