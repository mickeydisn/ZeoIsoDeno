/** `GET <mount>/animals/<name>.json|bin|webp`: the files of the animals (iso-config/3d-animals) of the 3D game. */
import type { Router } from "https://deno.land/x/oak/mod.ts";

const ROOT = new URL("../../../", import.meta.url);

export function addAnimalRoutes(router: Router, mount: string): void {
  router.get(`${mount}/animals/:file`, async (ctx) => {
    const file = ctx.params.file ?? "";
    if (!/^\w+\.(json|bin|webp)$/.test(file)) return;
    ctx.response.body = await Deno.readFile(new URL(`iso-config/3d-animals/${file}`, ROOT));
    ctx.response.type = file.split(".").pop()!;
  });
}
