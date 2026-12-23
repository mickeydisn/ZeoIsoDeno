/** One post, workshop, reserve and house at levels 1 | 2 | 3, apart on the grass, then the village choice. */
import { launch, wait } from "./lib.ts";
const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1180, height: 1300 });
  p.on("pageerror", (x: any) => console.log("PAGE ERROR", x.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 100000 });
  await wait(1500);
  await p.evaluate(() => {
    const g = globalThis as any, s = g.__jeu.session.state;
    s.age = 9; s.nextId = 500; s.placed = []; s.citizens = [];
    let y = -11;
    // post, workshop with a thatch roof, reserve, house, house with a tile roof
    for (const [id, size] of [["gatherer", 2], ["loom", 3], ["woodpile", 1], ["hut", 2], ["timberhouse", 3]] as const) {
      [1, 2, 3].forEach((level, k) => {
        const x = -8 + k * 6;
        const cells = Array.from({ length: size * size }, (_, i) => ({ x: x + (i % size), y: y + Math.floor(i / size) }));
        s.placed.push({ id: 300 + 3 * s.placed.length, build: id, x, y, r: 0, cells, progress: 1, built: true, store: id === "woodpile" ? [{ id: "wood", n: 40 }] : [], input: [], worker: null, supply: null, ...(level > 1 ? { level } : {}) });
      });
      y += size + 2;
    }
    const q = g.__w3d.player.pos; q.x = -0.4; q.z = -0.5;
    g.__w3d.player.top.px = 60;
  });
  await wait(5000);
  const hud = async (on: boolean) => {
    await p.addStyleTag({ content: `.jeu-hud,.sidebar,header.top{visibility:${on ? "visible" : "hidden"}!important}` });
    await wait(300);
  };
  await hud(false);
  await p.screenshot({ path: `${out}/1-niveaux.png` as any });
  // the arrows: only with the materials in the bag, then none over an open window
  await p.evaluate(() => {
    const s = (globalThis as any).__jeu.session.state;
    for (const id of ["plank", "cutstone", "brick", "beam", "glass", "steel", "gear", "pipe", "plastic"]) s.inventory.slots.push({ id, n: 40 });
  });
  await wait(2500);
  await hud(true);
  await p.screenshot({ path: `${out}/6-fleches.png` as any });
  await p.evaluate(() => (globalThis as any).__jeu.hud.openDepot(303));
  await wait(2500);
  await p.screenshot({ path: `${out}/7-fleches-fenetre.png` as any });
} finally {
  await b.close();
}
