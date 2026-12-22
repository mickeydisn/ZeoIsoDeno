/**
 * What a building reaches, in the real page: the area under a post in hand, then over one that stands.
 *   deno run -A --no-lock portee.ts <port> <folder of the pictures>
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const check = (n: string, ok: boolean, info: unknown = "") => console.log(ok ? "OK  " : "RATE", n, ok ? "" : JSON.stringify(info));
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  await p.goto(`http://127.0.0.1:${port}/game-world3d/?jeu&direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 45000 });
  await wait(3200);
  // the wood nearest the camp
  await p.evaluate(() => { const g = globalThis as any, w = g.__w3d, q = w.player.pos; let best: any = null; for (let y = -34; y < 34; y += 2) for (let x = -34; x < 34; x += 2) { const X = Math.floor(q.x) + x, Y = Math.floor(q.z) + y; let n = 0; for (let b = -4; b < 5; b++) for (let a = -4; a < 5; a++) { const l = w.world.plantAt(X + a, Y + b); if (l?.tree && !/bush|fern|reed/.test(l.label)) n++; } if (n >= 14 && (!best || Math.hypot(x, y) < best.d)) best = { X, Y, d: Math.hypot(x, y) }; } w.player.spawn(best.X + .5, best.Y + 3.5); const s = g.__jeu.session.state; s.inventory.size = 24; s.inventory.slots = [{ id: "wood", n: 20 }, { id: "wood", n: 20 }, { id: "stone", n: 20 }, { id: "rope", n: 10 }, { id: "fiber", n: 20 }]; });
  await wait(2200);
  const tip = () => p.evaluate(() => [...document.querySelectorAll(".jeu-tip:not([hidden]) > *")].map((e) => e.textContent));
  await p.keyboard.press("KeyB"); await wait(300); await p.click("[data-build=gatherer]"); await p.mouse.move(800, 330); await wait(900);
  let t: any = await tip(); check("in hand: the reach, the trees, the places", t.some((x: string) => /Portée : 5/.test(x)) && t.some((x: string) => /Dans la zone : \d+ Bois/.test(x)) && t.some((x: string) => /Places de travail : 0 sur 1/.test(x)), t);
  await p.screenshot({ path: `${out}/1-pose.png` as any });
  let placed = false;
  for (const [x, y] of [[800, 330], [900, 300], [700, 360], [860, 560], [980, 420]]) { await p.mouse.move(x, y); await wait(250); await p.mouse.click(x, y); await wait(250); placed = await p.evaluate(() => (globalThis as any).__jeu.session.state.placed.length > 0); if (placed) break; }
  check("placed", placed, await tip());
  if (await p.evaluate(() => (globalThis as any).__jeu.hasTool)) await p.keyboard.press("Escape");
  await p.evaluate(() => { const S = (globalThis as any).__jeu.session, q = S.state.placed[0]; S.dispatch({ type: "work", id: q.id, dt: 60 }); }); await wait(300);
  const q = await p.evaluate(() => { const g = globalThis as any, w = g.__w3d, q = g.__jeu.session.state.placed[0], k = w.world.tileShift / 2, V = w.camera.position.constructor, v = new V(q.x + 1 + k, (w.world.groundAt(q.x + 1, q.y + 1)?.y ?? 0) + .3, q.y + 1 + k).project(w.camera); return { x: (v.x + 1) * 800, y: (1 - v.y) * 450 }; });
  await p.mouse.move(q.x, q.y); await wait(1300); t = await tip(); check("standing: the same", t.some((x: string) => /Portée/.test(x)) && t.some((x: string) => /Places/.test(x)), t);
  await p.screenshot({ path: `${out}/2-debout.png` as any });
  await p.mouse.move(q.x + 420, q.y + 200); await wait(500); check("the area goes with the mouse", await p.evaluate(() => (globalThis as any).__jeu.works.zoneArea.visible === false));
} finally { await b.close(); }
