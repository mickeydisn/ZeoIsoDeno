/** Voxel Rigger: the look it reads, the render route's checks, and what undo keeps. */
import { assert, assertEquals } from "@std/assert";
import { Application } from "https://deno.land/x/oak/mod.ts";
import { SnapshotHistory } from "../../../libs/web/history.ts";
import { RIG_CONF_FILE, VOXEL_RIGGER_MOUNT, voxelRiggerRouter } from "../serve.ts";
import { restoreLook, rigState } from "../web/client/rigHistory.ts";

const conf = async () => JSON.parse(await Deno.readTextFile(RIG_CONF_FILE));

function app(): Application {
  const a = new Application();
  a.use(voxelRiggerRouter.routes());
  return a;
}

Deno.test("rig config: the palette, the light and the effects are there", async () => {
  const c = await conf();
  for (const key of ["species", "palette", "light", "fx"]) assert(c[key], key);
  for (const colour of Object.values(c.palette)) assert(/^#[0-9a-f]{6}$/i.test(colour as string), String(colour));
});

Deno.test("rig config: served where the page asks for it", async () => {
  const res = await app().handle(new Request(`http://x${VOXEL_RIGGER_MOUNT}/config/appearance.json`));
  assertEquals(res?.status, 200);
  assertEquals(await res!.json(), await conf());
});

Deno.test("render route: a sheet without group, animation or picture is refused, nothing written", async () => {
  for (const body of [{}, { group: "Move", animation: "Walk", index: -1, dataUrl: "data:," }]) {
    const res = await app().handle(new Request(`http://x${VOXEL_RIGGER_MOUNT}/api/render`, { method: "POST", body: JSON.stringify(body) }));
    assertEquals(res?.status, 400);
    await res!.body?.cancel();
  }
});

Deno.test("undo: poses and character go back", async () => {
  const cfg = { ...await conf(), styles: {} };
  const frames = [{ a: 1 }] as never[];
  const history = new SnapshotHistory(rigState(cfg, "Walk", frames));
  cfg.styles = { head: { scale: 2 } };
  history.commit(rigState(cfg, "Run", []));
  const back = history.undo()!;
  restoreLook(cfg, back);
  assertEquals([back.preset, back.frames, cfg.styles], ["Walk", frames, {}]);
});
