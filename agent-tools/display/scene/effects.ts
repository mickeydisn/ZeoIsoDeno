/**
 * The beautiful effects over the small village and a river, without the game: off and on, hour by hour.
 *   deno run -A --no-lock agent-tools/display/scene/effects.ts <folder> [hours 7,13,19,0] [zoom] [strength] [village|river|x,y]
 */
import { defaultMapConf } from "@iso-engine/generator/map/conf.ts";
import { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { isWaterTile } from "@iso-engine/world/view.ts";
import { wait, withPage } from "./browser.ts";

const [folder = ".", hours = "7,13,19,0", zoom = "1.5", strength = "normal", place = "village"] = Deno.args;
// deno-lint-ignore no-explicit-any
type Trial = { trial: any };

/** The nearest water that has land beside it, away from the village. */
function river(): [number, number] {
  const source = new GeneratorSource();
  source.setConf(defaultMapConf());
  const map = new MapStore(source), wet = (x: number, y: number) => isWaterTile(map.getTile(x, y));
  for (let r = 30; r < 600; r += 3) {
    for (let a = 0; a < 6.28; a += 0.12) {
      const x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r);
      const all = [[0, 0], [4, 0], [0, 4], [4, 4], [-4, -4], [-4, 0], [0, -4], [4, -4], [-4, 4]].every(([i, j]) => wet(x + i, y + j));
      if (all && (!wet(x + 9, y) || !wet(x, y + 9))) return [x, y];
    }
  }
  throw new Error("no water");
}
const [x, y] = place === "village" ? [0, 1] : place === "river" ? river() : place.split(",").map(Number);
console.log("at", x, y);
const night = (h: number) => h < 5 || h >= 21 ? 1 : h < 7 ? (7 - h) / 2 : h < 18 ? 0 : (h - 18) / 3;

await withPage({ width: 1200, height: 750 }, async (open) => {
  const page = await open("case=real");
  await page.evaluate((x, y, zoom) => {
    const { camera } = (globalThis as unknown as Trial).trial.scene;
    camera.lookAt(x, y, 150), camera.zoomTo(zoom);
  }, x, y, Number(zoom));
  await wait(5000);
  for (const hour of hours.split(",").map(Number)) {
    for (const on of [false, true]) {
      await page.evaluate((o: { hour: number; night: number; on: boolean; strength: string }) => {
        const { trial } = globalThis as unknown as Trial;
        const lights = o.night ? [{ x: -2.5, y: -0.5, r: 5, color: "#ff9a4a" }, { x: 4, y: 3, r: 4, up: 30 }, { x: -2, y: 4, r: 3.5, up: 20 }] : [];
        trial.change({ mood: { kind: "mood", night: o.night, hour: o.hour, lights, season: 1 } });
        trial.scene.send("effects", { on: o.on, strength: o.strength });
      }, { hour, night: night(hour), on, strength });
      await wait(900);
      await page.screenshot({ path: `${folder}/t-${place}-${hour}-${on ? "on" : "off"}.png` });
    }
  }
  console.log(await page.evaluate(() => JSON.stringify((globalThis as unknown as Trial).trial.failures)));
});
