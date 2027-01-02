/**
 * The beautiful effects in the real page.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/display/effects.ts <port of server.ts> <shots folder> shots|stress|same <save .json|.json.gz>...
 * shots: the same places and hours, off then on. stress: the switch 20 times, a resize, a hidden page, rain, snow.
 *   HOURS, ZOOMS (notches of the wheel), STRENGTH, AT=x,y or AT=river, BARE=1 (no interface), ON=1 (no picture off).
 * same: the picture off, and on with a pass that changes nothing (only right for a neutral pass).
 */
import { clockOf, lightHour } from "../../libs/engine/game/day/clock.ts";
import { checkRules } from "../../libs/engine/game/rules.ts";
import { weatherAt } from "../../libs/engine/game/day/weather.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { basename } from "jsr:@std/path@1";
import { openGame, wait } from "../shared/player.ts";

const [port = "8123", shots = ".", what = "shots", ...games] = Deno.args;
const HOURS = (Deno.env.get("HOURS") ?? "7.2,12,18.3,23.5").split(",").map(Number), ZOOMS = (Deno.env.get("ZOOMS") ?? "0").split(",").map(Number);
const { rules } = checkRules(JSON.parse(await readGameText()));
const p = await openGame(port, shots);
await Deno.mkdir(shots, { recursive: true });
const effects = (on: boolean, strength = Deno.env.get("STRENGTH") ?? "normal") => p.ask(`__iso.effects.set({ on: ${on}, strength: "${strength}" })`);
const state = () => p.ask("JSON.stringify(__iso.effects.state)");
const shot = (name: string) => p.page.screenshot({ path: `${shots}/${name}.png` });
const wheel = async (n: number) => {
  await p.page.mouse.move(800, 450);
  for (let i = 0; i < Math.abs(n); i++) await p.page.mouse.wheel({ deltaY: -Math.sign(n) * 100 }), await wait(60);
};
/** Goes to the next moment at this hour of the light under one of these skies. */
async function go(hour: number, skies = ["clear"]): Promise<void> {
  const { time, seed, clockStart } = await p.ask("({ time: __jeu.session.state.time, seed: __jeu.session.state.seed, clockStart: __jeu.session.state.clockStart })");
  const hourOf = (t: number) => {
    const k = clockOf(t, rules!.settings, clockStart);
    return lightHour(k.hour, k.rise, k.set);
  };
  let t = time;
  for (const end = t + 4e5; t < end; t += 5) if (Math.abs(hourOf(t) - hour) < 0.12 && skies.includes(weatherAt(seed, t, rules!, clockStart).kind)) break;
  await p.ask(`__jeu.session.state.time = ${t}`);
  await wait(1500);
}
const RIVER = `(() => { const l = __iso.land().land, p = __iso.scene.walk.pos;
  for (let r = 4; r < 140; r++) for (let a = 0; a < 6.28; a += 1 / r) { const x = Math.floor(p.x + Math.cos(a) * r), y = Math.floor(p.y + Math.sin(a) * r);
    if (!l.wetTile(x, y) && [[2,2],[3,3],[4,4],[3,1],[1,3],[4,2],[2,4]].every(([i, j]) => l.wetTile(x + i, y + j))) return x + "," + y; }
  return ""; })()`;
/** The memory of the page and its workers, MB. */
const memory = async () => Math.round((await p.ask("performance.measureUserAgentSpecificMemory().then((m) => m.bytes)")) / 1e6);
try {
  for (const game of games) {
    const age = basename(game).replace(/\.json(\.gz)?$/, "");
    await p.open();
    await wait(800);
    await p.importGame(game);
    await wait(3500);
    // a dry tile with open water behind it, the nearest of the player
    const at = Deno.env.get("AT") === "river" ? await p.ask(RIVER) : Deno.env.get("AT");
    if (Deno.env.get("BARE")) await p.page.addStyleTag({ content: ".hud, .sky-button, .menus { visibility: hidden !important }" });
    if (at) await p.ask(`(() => { const [x, y] = [${at}]; __iso.scene.walk.place(x, y); __iso.client.camera.lookAt(x, y, __iso.land().levelAt(Math.floor(x), Math.floor(y))); })()`), await wait(2500);
    if (what === "same") {
      await go(12);
      await p.ask("__iso.stage.paused = true"), await effects(false), await wait(600), await shot(`${age}-same-off`);
      await effects(true), await wait(900), await shot(`${age}-same-on`);
      console.log(age, await state());
    } else if (what === "shots") {
      for (const zoom of ZOOMS) {
        await wheel(zoom), await wait(900);
        for (const hour of HOURS) {
          await go(hour);
          if (!Deno.env.get("ON")) await effects(false), await wait(350), await shot(`${age}-z${zoom}-${hour}-off`);
          await effects(true), await wait(700), await shot(`${age}-z${zoom}-${hour}-on`);
        }
      }
      console.log(age, await state());
    } else {
      const errors = () => JSON.stringify([...new Set(p.errors)].slice(0, 5));
      await effects(true), await wait(800);
      const before = await memory();
      await p.page.keyboard.down("KeyD");
      for (let i = 0; i < 40; i++) await p.page.keyboard.press("KeyI"), await wait(140);
      await p.page.keyboard.up("KeyD");
      console.log(age, "20 times on and off:", await state(), "memory", before, "->", await memory(), "MB", errors());
      for (const [w, hh] of [[900, 600], [1920, 1080], [1600, 900]]) await p.page.setViewport({ width: w, height: hh }), await wait(500);
      console.log("sizes:", await state(), errors());
      const other = await p.browser.newPage();
      await other.bringToFront(), await wait(1500), await p.page.bringToFront(), await other.close(), await wait(800);
      console.log("hidden and back:", await state(), errors());
      await go(23.5), await shot(`${age}-night`);
      await go(12, ["rain"]), await shot(`${age}-rain`);
      await go(12, ["snow"]), await shot(`${age}-snow`);
      console.log("night, rain, snow:", await state(), errors());
      await p.click("[data-tab=view]"), await wait(400), await shot(`${age}-menu`);
      await p.page.keyboard.press("KeyI"), await wait(1300), await shot(`${age}-menu-off`);
      await p.page.keyboard.press("KeyI"), await p.ask("__iso.stage.sky()"), await wait(6000), await shot(`${age}-sky`);
    }
  }
} catch (e) {
  console.log("STOPPED", String(e));
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
