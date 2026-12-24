/**
 * Pictures of the second town at its four ranks (hamlet, village, burg, town), by day and by night, and what
 * they cost. Writes villages.png (the four side by side), village.png and village-nuit.png.
 *   deno run -A --no-lock villes-rangs.ts <port> <output folder>
 */
import { launch, wait } from "./lib.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const [port, out] = Deno.args;
const { rules } = checkRules(JSON.parse(await readGameText()));
/** The seconds of the game at this hour of the second day. */
const at = (hour: number) => (1 + hour / 24 - rules.settings.startHour / 24) * rules.settings.dayMinutes * 60;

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
  const places = await p.evaluate(() => {
    const g = globalThis as any, s = g.__jeu.session.state, k = g.__jeu.world.tileShift / 2;
    const me = { x: Math.round(g.__w3d.player.pos.x - k), y: Math.round(g.__w3d.player.pos.z - k) };
    s.age = 6;
    // the four ranks, far apart, on dry land
    const spots: { x: number; y: number }[] = [];
    for (let r = 70; spots.length < 4 && r < 400; r += 35) {
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const q = { x: me.x + dx * r, y: me.y + dy * r };
        let wet = 0;
        for (let y = -12; y <= 8; y += 4) for (let x = -20; x <= 24; x += 4) wet += g.__jeu.world.wetTile(q.x + x, q.y + y) ? 1 : 0;
        if (!wet && spots.length < 4 && spots.every((o) => Math.hypot(o.x - q.x, o.y - q.y) > 60)) spots.push(q);
      }
    }
    return spots;
  });
  console.log("places", JSON.stringify(places));
  await p.evaluate((places: { x: number; y: number }[]) => {
    const s = (globalThis as any).__jeu.session.state;
    s.towns = places.map((q, i) => {
      const people = [8, 24, 44, 76][i];
      return { id: i + 1, name: ["Hameau", "Village", "Bourg", "Ville"][i], biome: ["forest", "meadow", "hills", "marsh"][i], x: q.x, y: q.y, level: 1, stock: [], grows: [], acc: 0, people, homes: Math.ceil(people / 4), larder: [] };
    });
    s.links = [{ id: 1, a: 0, b: 2, kind: "cart", item: "wood", acc: 0 }];
  }, places);
  const shot = async (i: number, hour: number, px: number, name: string) => {
    await p.evaluate((q: { x: number; y: number }, time: number, px: number) => {
      const g = globalThis as any, k = g.__jeu.world.tileShift / 2;
      g.__jeu.session.state.time = time;
      g.__w3d.player.pos.x = q.x + k + 3;
      g.__w3d.player.pos.z = q.y + k;
      g.__w3d.player.top.px = px;
      const hide = () => { g.__w3d.player.group.visible = false; requestAnimationFrame(hide); };
      hide();
    }, places[i], at(hour), px);
    await wait(4500);
    await p.screenshot({ path: `${out}/${name}.png` as any });
    console.log("OK", name);
  };
  for (let i = 0; i < places.length; i++) await shot(i, 11, 30, `rang-${i + 1}`);
  await shot(1, 12, 40, "village");
  await shot(1, 22.5, 30, "village-nuit");
  await shot(3, 22.5, 30, "ville-nuit");
  await shot(2, 7.2, 30, "bourg-matin");
  const cost = await p.evaluate(async () => {
    const view = (globalThis as any).__jeu.townView, rules = (globalThis as any).__jeu.rules, s = (globalThis as any).__jeu.session.state;
    const t0 = performance.now();
    for (let i = 0; i < 300; i++) view.update(s, rules, performance.now() / 1000, { x: s.towns[3].x, y: s.towns[3].y });
    let triangles = 0, meshes = 0;
    view.group.traverse((o: any) => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index) meshes++, triangles += o.geometry.index.count / 3; });
    return { msPerUpdate: (performance.now() - t0) / 300, meshes, triangles };
  });
  console.log("cost", JSON.stringify(cost));
} finally {
  await b.close();
}
