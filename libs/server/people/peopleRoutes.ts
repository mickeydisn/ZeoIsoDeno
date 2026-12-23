/** `GET /iso-config/3d-people/<name>.json|bin|webp`: the files of the people (iso-config/3d-people) of the 3D game. */
import type { Router } from "https://deno.land/x/oak/mod.ts";

const ROOT = new URL("../../../", import.meta.url);

export function addPeopleRoutes(router: Router): void {
  router.get("/iso-config/3d-people/:file", async (ctx) => {
    const file = ctx.params.file ?? "";
    if (!/^\w+\.(json|bin|webp)$/.test(file)) return;
    ctx.response.body = await Deno.readFile(new URL(`iso-config/3d-people/${file}`, ROOT));
    ctx.response.type = file.split(".").pop()!;
  });
}
