/** Levels of buildings, by real clicks: five buildings at levels 1, 2, 3, then the window and the button. */
import { launch, wait } from "./lib.ts";
const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 800 });
  p.on("pageerror", (x: any) => console.log("PAGE ERROR", x.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 100000 });
  await wait(1500);
  await p.evaluate(() => {
    const g = globalThis as any, s = g.__jeu.session.state;
    s.age = 5; s.nextId = 500; s.placed = [];
    const builds = ["hut", "gatherer", "woodpile", "carpenter", "stonecutter"];
    builds.forEach((id, i) => [1, 2, 3].forEach((level, k) => {
      const x = -7 + i * 3, y = -4 + k * 3;
      s.placed.push({ id: 100 + i * 3 + k, build: id, x, y, r: 0, cells: [0, 1].flatMap((a) => [0, 1].map((c) => ({ x: x + a, y: y + c }))), progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...(level > 1 ? { level } : {}) });
    }));
    for (const id of ["plank", "cutstone", "brick", "beam", "glass"]) s.inventory.slots[s.inventory.slots.findIndex((x: any) => !x)] = { id, n: 40 };
    const q = g.__w3d.player.pos; q.x = 0.5; q.z = 2.5;
    g.__w3d.player.top.px = 62;
  });
  await wait(3500);
  await p.addStyleTag({ content: ".jeu-hud,.sidebar,header.top{visibility:hidden}" });
  await wait(300);
  await p.screenshot({ path: `${out}/1-niveaux.png` as any });
  await p.addStyleTag({ content: ".jeu-hud,.sidebar,header.top{visibility:visible!important}" });
  // the window of the level 1 house, by a real click on it
  // the level 2 house, where the picture shows it
  const at = { x: 150, y: 248 };
  console.log("click at", JSON.stringify(at));
  await p.mouse.click(at.x, at.y);
  await wait(900);
  await p.screenshot({ path: `${out}/2-fiche.png` as any });
  const button = await p.$('[data-change="level"]');
  console.log("window with button", !!button);
  if (button) {
    await button.click();
    await wait(1500);
    console.log("levels after click", await p.evaluate(() => (globalThis as any).__jeu.session.state.placed.filter((x: any) => x.build === "hut").map((x: any) => x.level ?? 1).join()));
    await p.screenshot({ path: `${out}/2-fiche-apres.png` as any });
  }
} finally {
  await b.close();
}
