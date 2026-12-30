/**
 * Contact sheets of the catalogue: one picture per layout with its 4 looks grown in 3D. Exit code 1
 * when a look cannot be drawn. Look at the pictures.
 *
 *   deno run -A --no-lock agent-tools/pictures/building-config/looks.ts [port] [pictures folder]
 */
import puppeteer from "npm:puppeteer-core@23";
import { bundleTs } from "../../../libs/server/webApp.ts";
import { readFolder } from "../../../libs/server/voxel/voxelFiles.ts";
import { lookName } from "@iso-engine/generator/building/recipe/catalogue.ts";
import { BUILDING_CONF_DIR, BUILDING_GRAPH_DIR, BUILDING_KIT_DIR, BUILDING_RECIPE_DIR, VOXEL_BUILDING_KITS_DIR, VOXEL_ENV_MODELS_DIR } from "@iso-engine/config/paths.ts";

const port = Number(Deno.args[0] ?? 8103);
const out = Deno.args[1] ?? Deno.makeTempDirSync({ prefix: "zeoiso-looks-" });
/** Where Edge is installed (or set the EDGE_PATH variable). */
const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

const json = async (dir: string) => Object.fromEntries(Object.entries(await readFolder(dir)).map(([n, t]) => [n, JSON.parse(t)]));
const data = JSON.stringify({
  files: { graphs: await json(BUILDING_GRAPH_DIR), kits: await json(BUILDING_KIT_DIR), kits3d: await json(VOXEL_BUILDING_KITS_DIR), buildings: await json(BUILDING_CONF_DIR) },
  envModels: await json(VOXEL_ENV_MODELS_DIR),
});
const script = await bundleTs(`${Deno.cwd()}/agent-tools/pictures/building-config/sheet.ts`);
const PAGE = `<!DOCTYPE html><style>body{margin:0;display:grid;grid-template-columns:1fr 1fr;background:#202428;color:#eee;font:16px sans-serif}
figure{margin:4px}canvas{width:640px;height:400px;display:block}</style><body><script type="module" src="/sheet.js"></script>`;

const server = Deno.serve({ hostname: "127.0.0.1", port, onListen: () => {} }, (req) => {
  const path = new URL(req.url).pathname;
  const [body, type] = path === "/sheet.js" ? [script, "text/javascript"] : path === "/data.json" ? [data, "application/json"] : [PAGE, "text/html"];
  return new Response(body, { headers: { "content-type": type } });
});
const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const catalogue = JSON.parse(await Deno.readTextFile(`${BUILDING_RECIPE_DIR}/catalogue.json`));
let bad = 0;
try {
  for (const layout of catalogue.layouts) {
    const looks = layout.looks.map((_: string, i: number) => lookName(layout.id, i));
    const page = await browser.newPage();
    await page.setViewport({ width: 1296, height: 860 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`http://127.0.0.1:${port}/?looks=${looks.join(",")}`);
    await page.waitForFunction(() => (globalThis as unknown as { __problems?: string[] }).__problems, { timeout: 120000 }).catch(() => errors.push("not drawn"));
    await new Promise((r) => setTimeout(r, 2500));
    errors.push(...await page.evaluate(() => (globalThis as unknown as { __problems?: string[] }).__problems ?? []));
    await page.screenshot({ path: `${out}/${layout.id}.png` });
    console.log(errors.length ? "FAIL" : "OK  ", layout.id, errors.slice(0, 3).join(" | "));
    bad += errors.length ? 1 : 0;
    await page.close();
  }
} finally {
  await browser.close();
  await server.shutdown(); // our own server only
}
console.log(`pictures: ${out}`);
Deno.exitCode = bad ? 1 : 0;
