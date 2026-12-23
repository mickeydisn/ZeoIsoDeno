/**
 * The 2D runs without the 3D: nothing the 2D pages, the servers or the game worker load comes from a `3d/` folder,
 * a 3D page or three.js. It follows the real imports (`deno info`), all the way down.
 * Left out: the pages of the voxel editors, which show their models in 3D.
 */
import { assertEquals } from "jsr:@std/assert";
import { fromFileUrl } from "jsr:@std/path@1";

const root = fromFileUrl(new URL("../../", import.meta.url));
const APPS_3D = ["game-world3d", "game-3d", "asset-voxel-building"], VOXEL = ["asset-voxel-env", "asset-voxel-building-kit", "building-config", "asset-voxel-rigger"];
const IS_3D = /\/(libs|iso-game)\/3d\/|\/apps\/(game-world3d|game-3d)\/|(npm:|\/)three[@/]/;

const exists = (path: string) => Deno.stat(root + path).then(() => true, () => false);

async function entries(): Promise<string[]> {
  const out = ["iso-game/runtime/gameWorker.ts"];
  for await (const { name, isDirectory } of Deno.readDir(`${root}apps`)) {
    if (!isDirectory || APPS_3D.includes(name)) continue;
    for (const f of ["serve.ts", ...VOXEL.includes(name) ? [] : ["web/main.ts", "web/js/main.ts"]]) {
      if (await exists(`apps/${name}/${f}`)) out.push(`apps/${name}/${f}`);
    }
  }
  return out;
}

async function loads3d(entry: string): Promise<string[]> {
  const r = await new Deno.Command(Deno.execPath(), { args: ["info", "--json", "--no-lock", entry], cwd: root, stdout: "piped", stderr: "null" }).output();
  const { modules } = JSON.parse(new TextDecoder().decode(r.stdout)) as { modules: { specifier: string }[] };
  if (modules.length < 2) throw new Error(`${entry}: imports not read`);
  return modules.map((m) => decodeURI(m.specifier)).filter((s) => IS_3D.test(s)).map((s) => `${entry}  =>  ${s.split("/").slice(-3).join("/")}`);
}

Deno.test("the 2D loads nothing of the 3D", async () => {
  const list = await entries(), found: string[] = [];
  assertEquals(list.length > 15, true, `only ${list.length} entries found`);
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let e = list.pop(); e; e = list.pop()) found.push(...await loads3d(e));
  }));
  assertEquals(found, []);
});
