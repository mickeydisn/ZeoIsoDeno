/**
 * Pictures of a village by the water (its quay, boats and crane) and of its fields at three times of the day.
 *   deno run -A --no-lock town-quay.ts <port> <output folder>
 */
import { launch, wait } from "./lib.ts";

const [port, out] = Deno.args;
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => console.log("PAGE ERROR", x.message));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 100000 });
  await p.addStyleTag({ content: ".jeu-hud,.jeu-hud *,.sidebar,header.top,.tuto,[class*=tuto],[class*=hud],[class*=toast],[class*=tip]{display:none!important}" });
  await wait(1500);
  const place = await p.evaluate(() => {
    const g = globalThis as any, s = g.__jeu.session.state, k = g.__jeu.world.tileShift / 2, w = g.__jeu.world;
    const me = { x: Math.round(g.__w3d.player.pos.x - k), y: Math.round(g.__w3d.player.pos.z - k) };
    s.age = 6;
    // dry land for the village, open water 10 to 14 tiles south of its middle
    let q = null as { x: number; y: number } | null;
    for (let r = 0; !q && r < 160; r += 3) {
      for (let dx = -r; !q && dx <= r; dx += 3) {
        for (const dy of [-r, r]) {
          const x = me.x + dx, y = me.y + dy;
          if ([10, 12, 16].every((n) => !w.wetTile(x, y + n - 8)) && [14, 16, 18].every((n) => w.wetTile(x, y + n) && w.wetTile(x - 3, y + n) && w.wetTile(x + 3, y + n))) q ??= { x, y };
        }
      }
    }
    q ??= me;
    s.towns = [{ id: 1, name: "Port", biome: "meadow", x: q.x, y: q.y, level: 1, stock: [], grows: [], acc: 0, people: 24, homes: 6, larder: [] }];
    return q;
  });
  console.log("place", JSON.stringify(place));
  const shot = async (dx: number, dy: number, time: number, px: number, name: string) => {
    await p.evaluate((x: number, y: number, time: number, px: number) => {
      const g = globalThis as any, k = g.__jeu.world.tileShift / 2;
      g.__jeu.session.state.time = time;
      g.__w3d.player.pos.x = x + k;
      g.__w3d.player.pos.z = y + k;
      g.__w3d.player.top.px = px;
      const hide = () => { g.__w3d.player.group.visible = false; requestAnimationFrame(hide); };
      hide();
    }, place.x + dx, place.y + dy, time, px);
    await wait(4500);
    await p.screenshot({ path: `${out}/${name}.png` as any });
    console.log("OK", name);
  };
  const day = await p.evaluate(() => (globalThis as any).__jeu.rules.settings.dayMinutes * 60);
  // the camera goes to the quay, wherever the shore was found
  await wait(3000);
  const quay = await p.evaluate(() => (globalThis as any).__jeu.townView.towns.get(1).plan.port);
  console.log("quay", JSON.stringify(quay));
  await shot(quay.x - place.x, quay.y - place.y, day * 1.1, 60, "port");
  // a village inland, seen close on its fields at three times of the day
  const inland = await p.evaluate((q: { x: number; y: number }) => {
    const g = globalThis as any, s = g.__jeu.session.state, w = g.__jeu.world;
    for (let r = 60; r < 300; r += 9) {
      for (const [dx, dy] of [[-1, 0], [0, -1], [1, 0], [0, 1], [-1, -1], [1, 1]]) {
        const x = q.x + dx * r, y = q.y + dy * r;
        let wet = 0;
        for (let j = -8; j <= 8; j += 4) for (let i = -8; i <= 26; i += 4) wet += w.wetTile(x + i, y + j) ? 1 : 0;
        if (!wet) {
          s.towns = [{ id: 2, name: "Village", biome: "meadow", x, y, level: 1, stock: [], grows: [], acc: 0, people: 24, homes: 6, larder: [] }];
          return { x, y };
        }
      }
    }
    return q;
  }, place);
  Object.assign(place, inland);
  for (const [i, t] of [1.05, 1.55, 2.05].entries()) await shot(17, 1, day * t, 55, `field-${i}`);
  const info = await p.evaluate(() => {
    const v = (globalThis as any).__jeu.townView;
    return { drawn: v.ports.size, boats: v.ports.get(1)?.boats.length };
  });
  console.log("info", JSON.stringify(info));
} finally {
  await b.close();
}
