/**
 * Board photos of ONE building placed in the real game, without interface or tutorial.
 *   deno run -A --no-lock planche.ts <port> <output folder> <building id> [width in cells]
 * Writes v64.png, v110.png, grande.png (the camp seen at 64, 110 and 220 px per cell, building in the middle)
 * and v64-vide.png... the same views WITHOUT the building: the judge subtracts them to get its silhouette.
 * `zeo.py planche` calls it, then glues the pictures together with the drawing.
 */
import { launch, wait } from "./lib.ts";
const [port, out, id, cellsArg = "2"] = Deno.args;
const cells = Number(cellsArg);
await Deno.mkdir(out, { recursive: true });
const T0 = Date.now(), lap = (m: string) => console.log(m, Date.now() - T0, "ms");
const b = await launch(); lap("edge");
try {
  const p = await b.newPage();
  await p.setViewport({ width: 900, height: 700 });
  p.on("pageerror", (x: any) => console.log("ERREUR PAGE", x.message));
  await p.goto(`http://127.0.0.1:${port}/game-world3d/?jeu&direct`, { waitUntil: "domcontentloaded" });
  // no tutorial, and the whole interface hidden: only the 3D canvas stays
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 100000 });
  await p.addStyleTag({ content: ".jeu-hud,.jeu-hud *,.sidebar,header.top,.tuto,[class*=tuto],[class*=hud],[class*=toast]{display:none!important}" });
  lap("jeu pret"); await wait(1500);
  const views = [["v64", 64], ["v110", 110], ["grande", 220]] as const;
  // the walker hidden (he would hide the foot of the building); the camera follows him
  const shoot = async (suffix: string) => {
    for (const [nom, px] of views) {
      if (suffix && nom === "grande") continue; // the big view needs no empty twin
      await p.evaluate((px: number) => { (globalThis as any).__w3d.player.top.px = px; }, px);
      await wait(650);
      await p.screenshot({ path: `${out}/${nom}${suffix}.png` as any });
    }
  };
  // no shadows: the judge subtracts the empty view, and a shadow would count as part of the building
  await p.evaluate(() => { (globalThis as any).__w3d.scene.traverse((o: any) => { if (o.isLight) o.castShadow = false; }); (globalThis as any).__w3d.sun.castShadow = false; });
  // 1. the empty spot: the walker goes next to the centre of the future building
  await p.evaluate((n: number) => {
    const g = globalThis as any, q = g.__w3d.player.pos;
    q.x = 4 + n / 2; q.z = 4 + n / 2;
    // the game shows the walker again at each frame: hide him at each frame too
    const hide = () => { g.__w3d.player.group.visible = false; requestAnimationFrame(hide); };
    hide();
  }, cells);
  await wait(800);
  await shoot("-vide");
  // 2. the building (rules id such as "hut") on a free corner of the camp
  await p.evaluate((id: string, n: number) => {
    const g = globalThis as any, s = g.__jeu.session.state, list = [];
    for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) list.push({ x: 4 + a, y: 4 + c });
    s.nextId = 200; s.age = 9;
    s.placed.push({ id: 100, build: id, x: 4, y: 4, r: 0, cells: list, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  }, id, cells);
  await wait(900);
  await shoot(""); lap("fini");
} finally {
  await b.close();
}
