/**
 * Board of the wooden paths in the real game, at the game's zoom: a straight, a diagonal, a bend, a crossing,
 * ends and a bridge, one row per wood style.
 *   deno run -A --no-lock chemin.ts <port> <output folder> <style|avant...>
 * "fps" instead of styles: frames per second with 300 path tiles, their wood shown then hidden.
 * "avant" lays the code's bridge logs on every tile. Writes <output folder>/chemin-<styles>.png.
 */
import puppeteer from "npm:puppeteer-core@23";
import { launch, wait } from "./lib.ts";
const [port, out, ...styles] = Deno.args;
// to measure, the frames must not be held at the screen's rate
const b = styles[0] !== "fps" ? await launch() : await puppeteer.launch({
  executablePath: Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true,
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-frame-rate-limit", "--disable-gpu-vsync"],
});
try {
  const p = await b.newPage();
  await p.setViewport({ width: 900, height: 700 });
  p.on("pageerror", (x: any) => console.log("ERREUR PAGE", x.message));
  const url = `http://127.0.0.1:${port}/game-3d/?direct`;
  await p.goto(url, { waitUntil: "domcontentloaded" });
  if (styles[0] === "fps") {
    await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
    await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 100000 });
    await wait(2500);
    await p.evaluate(() => {
      const g = globalThis as any, s = g.__jeu.session.state, q = g.__w3d.player.pos, x0 = Math.floor(q.x) - 15, y0 = Math.floor(q.z) - 10;
      for (let y = 0; y < 20; y += 2) for (let x = 0; x < 30; x++) s.paths[`${x0 + x},${y0 + y}`] = true;
      g.__w3d.player.top.px = 30;
    });
    await wait(5000);
    const count = (shown: boolean) => p.evaluate((shown: boolean) => new Promise<number>((res) => {
      const g = globalThis as any;
      g.__jeu.works.logs.visible = shown;
      let n = 0;
      const t0 = performance.now();
      const f = () => { n++; if (performance.now() - t0 > 4000) res(Math.round(n / 4)); else requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }), shown);
    await count(true); // warm-up
    console.log("fps 300 cases, bois / sans", await count(true), await count(false), await count(true), await count(false));
    Deno.exit((await b.close(), 0));
  }
  const rows: string[] = [];
  let first: any = null;
  for (const style of styles) {
    await p.evaluate((s: string) => {
      localStorage.setItem("zeoiso-tuto", "1");
      localStorage.setItem("zeoiso-reglages", JSON.stringify({ wood: s }));
    }, style);
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 100000 });
    await p.addStyleTag({ content: ".jeu-hud,.jeu-hud *,.sidebar,header.top,.tuto,[class*=tuto],[class*=hud],[class*=toast]{display:none!important}" });
    await wait(2500);
    const spots = await p.evaluate(([all, kept]: [boolean, any]) => {
      const g = globalThis as any, j = g.__jeu, s = j.session.state, w = j.works, pos = g.__w3d.player.pos;
      const cx = Math.floor(pos.x), cy = Math.floor(pos.z);
      const dry = (x: number, y: number) => w.groundOf([{ x, y }])?.dry;
      // the dry and flat rectangle with the fewest plants, near the camp
      let land = { x: cx, y: cy, n: 1e9 }, water = { x: cx, y: cy, n: -1e9 };
      for (let dy = -60; dy <= 60; dy += 3) {
        for (let dx = -60; dx <= 60; dx += 3) {
          let bad = 0, wet = 0, known = true;
          for (let y = -2; y <= 6; y++) {
            for (let x = 0; x <= 11; x++) {
              const c = { x: cx + dx + x, y: cy + dy + y }, gr = w.groundOf([c]);
              if (!gr) known = false;
              else if (!gr.dry) bad += 1000, wet += y >= -1 && y <= 3 && x < 6 ? 1 : 0;
              else if (g.__w3d.world.plantAt(c.x, c.y)) bad++;
              if (gr && gr.slope > 0.5) bad += 20;
            }
          }
          const d = Math.hypot(dx, dy) / 20;
          if (known && bad + d < land.n) land = { x: cx + dx, y: cy + dy, n: bad + d };
          // water under the bridge, a bank at one end
          const score = -Math.abs(wet - 20) - d + (dry(cx + dx, cy + dy + 1) ? 8 : 0);
          if (known && wet > 6 && score > water.n) water = { x: cx + dx, y: cy + dy, n: score };
        }
      }
      if (kept) land = kept.land, water = kept.water ?? water;
      s.paths = {}, s.bridges = {};
      const add = (x: number, y: number, bridge: boolean) => {
        s.paths[`${x},${y}`] = true;
        if (bridge || all) (s.bridges ??= {})[`${x},${y}`] = true;
      };
      const L = (x: number, y: number) => add(land.x + x, land.y + y, false);
      for (let x = 0; x <= 8; x++) L(x, 0); // straight, then the bend
      for (const y of [-2, -1, 1, 2, 3]) L(3, y); // crossing
      for (const [x, y] of [[9, 1], [10, 2], [10, 3], [10, 4], [10, 5]]) L(x, y);
      for (const [x, y] of [[0, 6], [1, 5], [2, 4], [5, 6], [6, 5], [7, 4], [8, 3], [8, 2]]) L(x, y); // diagonals
      // the three kinds side by side: planks on the straight and the crossing, cobbles on the right, dirt on the left diagonal
      if (all === false && localStorage.getItem("zeoiso-reglages")?.includes("types")) {
        for (const k of Object.keys(s.paths)) {
          const [x, y] = k.split(",").map(Number), dx = x - land.x, dy = y - land.y;
          if (dy >= 1 && dx >= 9) s.paths[k] = "stone";
          else if (dy >= 4) s.paths[k] = dx <= 2 ? "earth" : true;
        }
      }
      const wetFound = water.n > -1e9;
      if (wetFound) for (let x = 0; x <= 5; x++) add(water.x + x, water.y + 1, dry(water.x + x, water.y + 1) === false);
      return { land, water: wetFound ? water : null };
    }, [style === "avant", first] as [boolean, any]);
    first ??= { land: spots.land, water: spots.water };
    const shot = async (x: number, z: number, clip: { x: number; y: number; width: number; height: number }) => {
      await p.evaluate((x: number, z: number) => {
        const g = globalThis as any, q = g.__w3d.player.pos;
        q.x = x; q.z = z;
        g.__w3d.player.top.px = 64;
        const hide = () => { g.__w3d.player.group.visible = false; requestAnimationFrame(hide); };
        hide();
      }, x, z);
      await wait(3500);
      return await p.screenshot({ clip, encoding: "base64" }) as string;
    };
    const land = await shot(spots.land.x + 5.5, spots.land.y + 2.5, { x: 50, y: 95, width: 800, height: 510 });
    const sea = spots.water ? await shot(spots.water.x + 3, spots.water.y + 1.5, { x: 250, y: 95, width: 400, height: 510 }) : "";
    console.log("vu", style, JSON.stringify(spots));
    rows.push(`<div><b>${style}</b><img src="data:image/png;base64,${land}">${sea ? `<img src="data:image/png;base64,${sea}">` : ""}</div>`);
  }
  // on a new page: the running game must not lose its document
  const m = await b.newPage();
  await m.setViewport({ width: 1200, height: 510 * styles.length });
  await m.setContent(`<style>body{margin:0;background:#111;width:1200px}div{position:relative;display:flex;height:510px}b{position:absolute;left:6px;top:6px;color:#fff;background:#000a;font:16px sans-serif;padding:3px 8px}</style>${rows.join("")}`);
  await m.screenshot({ path: `${out}/chemin-${styles.join("-")}.png` as any });
  console.log("OK  planche", `${out}/chemin-${styles.join("-")}.png`);
} finally {
  await b.close();
}
