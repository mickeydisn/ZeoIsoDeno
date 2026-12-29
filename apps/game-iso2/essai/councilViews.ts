/**
 * Pictures of a town of the robot in the real page, for the council: what an inhabitant sees from its home, its work or
 * a street, then the town from farther. Reads a game of council.ts; nothing is written but the pictures.
 *   EDGE_PATH=<browser> deno run -A --no-lock --no-check councilViews.ts <port> <game.json> <land code> <folder> [x,y,name ...]
 * (server of serveur.ts; without places: those of `places`)
 */
import puppeteer from "npm:puppeteer-core@23";
import { phaseOf } from "../../../libs/engine/game/clock.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { weatherAt } from "../../../libs/engine/game/weather.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { robotSave } from "../../game-rules/tools/robot_saves.ts";
import { ISO2_MAP, ISO2_PREFIX } from "../../../libs/web/saves/browserIso2.ts";
import { Player, wait } from "./player.ts";

const [port, game, code, folder, ...asked] = Deno.args;
const { save } = JSON.parse(Deno.readTextFileSync(game)), { content } = robotSave(save, code), s = content.save;
Deno.mkdirSync(folder, { recursive: true });

interface View {
  x: number;
  y: number;
  name: string;
  /** Notches of the wheel: more is farther. */
  far?: number;
}

/** The middle of the town, then a home, a work place and a harvest, the ones with the most people. */
function places(): View[] {
  const root = (id: number | null) => {
    const q = s.placed.find((p: { id: number }) => p.id === id);
    return q?.part ? s.placed.find((p: { id: number }) => p.id === q.part.of) : q;
  };
  const most = (key: "home" | "job", harvest?: boolean) => {
    const n = new Map<number, number>();
    for (const z of s.citizens) {
      const q = root(z[key]);
      if (q && (harvest === undefined || /harvest|mine/.test(q.build) === harvest)) n.set(q.id, (n.get(q.id) ?? 0) + 1);
    }
    return root([...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null);
  };
  const quarters = s.placed.filter((p: { grow?: unknown }) => p.grow), mean = (k: "x" | "y") => quarters.reduce((a: number, p: { x: number; y: number }) => a + p[k], 0) / Math.max(1, quarters.length);
  const near = [["maison", most("home")], ["atelier", most("job", false)], ["recolte", most("job", true)]].filter(([, q]) => q);
  return [{ x: mean("x"), y: mean("y"), name: "ville", far: 5 }, ...near.map(([name, q]) => ({ x: q.x, y: q.y, name: `${name}-n${q.id}` }))];
}

const views: View[] = asked.length ? asked.map((a) => a.split(",")).map(([x, y, name, far]) => ({ x: Number(x), y: Number(y), name, far: Number(far ?? 0) })) : places();
const browser = await puppeteer.launch({ timeout: 120_000, executablePath: Deno.env.get("EDGE_PATH"), headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage(), errors: string[] = [];
page.on("pageerror", (e: unknown) => errors.push(String(e)));
await page.setViewport({ width: 1400, height: 900 });
const p = new Player(page, browser, folder, `http://127.0.0.1:${port}/game-iso2/`, errors);
// the page opens on the land of that game
await page.evaluateOnNewDocument((k: string, v: string) => localStorage.setItem(k, v), `${ISO2_PREFIX}zeoiso-carte-${ISO2_MAP}`, code);
try {
  await p.open();
  await wait(1500);
  const file = await Deno.makeTempFile({ suffix: ".json" });
  await Deno.writeTextFile(file, JSON.stringify(s));
  await p.click("Sauvegardes");
  await wait(400);
  await (await page.$<"input">(".zm-save-file" as "input"))!.uploadFile(file);
  await wait(800);
  await p.click("Oui, charger");
  await p.playing();
  // by day and in clear weather, the picture alone
  const { rules } = checkRules(JSON.parse(await readGameText()));
  let time = s.time;
  while (time < s.time + 2e5 && (phaseOf(time, rules.settings, s.clockStart) !== "day" || weatherAt(s.seed, time, rules, s.clockStart).kind !== "clear")) time += 20;
  await p.ask(`__jeu.session.state.time = ${time}`);
  await page.addStyleTag({ content: "body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }" });
  await wait(5000);
  let far = 0;
  for (const v of views) {
    await page.mouse.move(700, 450);
    for (const to = v.far ?? 0; far !== to; far += Math.sign(to - far)) await page.mouse.wheel({ deltaY: 100 * Math.sign(to - far) }), await wait(150);
    await page.mouse.move(2, 2);
    await p.ask(`__iso.scene.camera.lookAt({ x: ${v.x}, y: ${v.y} }, 60)`);
    await wait(3500);
    await page.screenshot({ path: `${folder}/vue-${v.name}.png` as `${string}.png` });
  }
} catch (e) {
  errors.push(String(e));
  await page.screenshot({ path: `${folder}/arret.png` });
} finally {
  console.log(views.map((v) => v.name).join(", "), errors.length ? `ERRORS ${JSON.stringify([...new Set(errors)].slice(0, 5))}` : "ok");
  await browser.close();
}
