/**
 * One street at five ages, same place, stacked in one picture (ages.png): hut, cabin, timbered house, brick house,
 * Paris block. The houses are set as built (the growth itself is tested in apps/game-rules/tests/growth_test.ts).
 *   deno run -A --no-lock ages.ts <port> <folder of the pictures>
 */
import { launch, wait } from "./lib.ts";
const [port, out] = Deno.args;
/** [age, house, its width, its depth, stone street] */
const AGES: [number, string, number, number, boolean][] = [[1, "hut", 2, 2, false], [2, "cabane_b", 3, 3, false], [3, "timberhouse", 3, 3, false], [6, "brickhouse", 2, 2, true], [7, "townblock", 3, 3, true]];
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session, { timeout: 90000 });
  await wait(4000);
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip], [class^=zo-], .satellite-button, .street-widths { visibility: hidden }" });
  const shots: string[] = [];
  for (const [age, build, w, h, stone] of AGES) {
    await p.evaluate((age: number, build: string, w: number, h: number, stone: boolean) => {
      const g = globalThis as any, s = g.__jeu.session.state, v = g.__w3d;
      const at = g.__ages ??= { x: Math.round(s.player.x) - 14, y: Math.round(s.player.y) };
      s.age = age;
      s.placed = s.placed.filter((q: any) => Math.abs(q.x - at.x) > 16 || Math.abs(q.y - at.y) > 10);
      for (let x = -12; x <= 12; x++) for (let y = 1; y <= 3; y++) {
        const k = `${at.x + x},${at.y + y}`;
        delete s.paths[k];
        if (stone || y === 2) s.paths[k] = stone ? "stone" : true;
      }
      for (let x = -9; x + w <= 10; x += w) {
        const cells = [];
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells.push({ x: at.x + x + i, y: at.y + 1 - h + j });
        s.placed.push({ id: s.nextId++, build, x: at.x + x, y: at.y + 1 - h, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
      }
      s.player.x = at.x, s.player.y = at.y + 2;
      v.player.pos.x = at.x, v.player.pos.z = at.y + 2;
      s.time = Math.ceil(s.time / 1440) * 1440 + 180;
    }, age, build, w, h, stone);
    await wait(shots.length ? 7000 : 15000);
    shots.push(await p.screenshot({ encoding: "base64", clip: { x: 200, y: 170, width: 1200, height: 420 } }) as string);
    console.log("OK age", age);
  }
  const sheet = await b.newPage();
  await sheet.setViewport({ width: 1200, height: 2100 });
  await sheet.setContent(`<body style="margin:0">${shots.map((s) => `<img style="display:block" src="data:image/png;base64,${s}">`).join("")}</body>`);
  await wait(1000);
  await sheet.screenshot({ path: `${out}/ages.png` as any });
} finally {
  await b.close();
}
