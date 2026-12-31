/**
 * The measure of the drawing, about one minute, to run again after each change:
 *   deno run -A --no-lock agent-tools/display/scene/measure.ts
 * A town of 300 buildings, 400 walkers and 3000 goods on belts, on a 1920 x 1080 window: still, sliding, zooming.
 */
import type { SceneStats } from "@iso-game/protocol/sceneMessages.ts";
import { withPage } from "./browser.ts";
import { wait } from "./browser.ts";

const SHOTS = Deno.env.get("SHOTS");
// deno-lint-ignore no-explicit-any
type Trial = { trial: any };

await withPage({ width: 1920, height: 1080 }, async (open) => {
  const page = await open("town=6&walkers=400");
  console.log("GPU:", await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl"), x = gl?.getExtension("WEBGL_debug_renderer_info");
    return x ? gl!.getParameter(x.UNMASKED_RENDERER_WEBGL) : "none";
  }));
  console.log("town:", await page.evaluate(() => document.body.dataset.town));
  await page.evaluate(() => (globalThis as unknown as Trial).trial.scene.send("stats", { on: true }));
  await wait(4000);
  /** `act` runs in the page every frame during `seconds`. */
  const measure = async (name: string, zoom: number, seconds: number, act: "still" | "slide" | "zoom") => {
    await page.evaluate((zoom) => (globalThis as unknown as Trial).trial.scene.camera.zoomTo(zoom), zoom);
    await wait(1500);
    const got = await page.evaluate(async (seconds, act) => {
      const { scene, stats } = (globalThis as unknown as Trial).trial, end = performance.now() + seconds * 1000, first = stats.length;
      await new Promise<void>((done) => {
        const step = (now: number) => {
          if (act === "slide") scene.camera.drag(Math.sin(now / 700) * 14, Math.cos(now / 900) * 8);
          if (act === "zoom") scene.camera.zoomTo(0.9 + 0.55 * Math.sin(now / 900), { sx: 700, sy: 400 });
          now < end ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      });
      return stats.slice(first + 1);
    }, seconds, act) as SceneStats[];
    const mean = (k: "fps" | "ground" | "sprites" | "items" | "night") => Math.round(got.reduce((a, s) => a + s[k], 0) / got.length * 10) / 10;
    const last = got[got.length - 1];
    console.log(
      `${name.padEnd(26)} ${String(mean("fps")).padStart(5)} fps (slowest second ${Math.min(...got.map((s) => s.fps))}, longest ${Math.max(...got.map((s) => s.worst))} ms) | ms: ground ${mean("ground")} sprites ${mean("sprites")} items ${mean("items")} night ${mean("night")} | drawn ${last.drawn} | sheets ${last.sheets} ${last.sheetMB} MB, ground ${last.groundMB} MB`,
    );
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/measure-${name.replaceAll(" ", "-")}.png` });
  };
  await measure("still zoom 1", 1, 7, "still");
  await measure("sliding zoom 1", 1, 7, "slide");
  await measure("still zoom 0.5", 0.5, 7, "still");
  await measure("sliding zoom 0.5", 0.5, 7, "slide");
  await measure("zooming", 0.9, 7, "zoom");
  await page.evaluate(() => (globalThis as unknown as Trial).trial.scene.camera.back());
  await measure("whole town zoom 0.3", 0.3, 6, "still");
  await page.evaluate(() => {
    const lights = Array.from({ length: 150 }, (_, i) => ({ x: (i * 13) % 64 - 32, y: (i * 29) % 64 - 32, r: 3 }));
    (globalThis as unknown as Trial).trial.change({ mood: { kind: "mood", night: 0.9, lights, rain: 0.7 } });
  });
  await measure("night and rain zoom 0.6", 0.6, 6, "still");
  const out = await page.evaluate(() => {
    const { missing, failures } = (globalThis as unknown as Trial).trial;
    return { missing, failures };
  });
  console.log("labels without a sheet:", out.missing.join(" ") || "none", "| failures:", out.failures.join(" ") || "none");
});
