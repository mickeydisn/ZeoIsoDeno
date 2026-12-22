/**
 * The tutorial in the real page, from the first step to the last: what each card says, the arrow, the lit squares.
 *   deno run -A --no-lock tuto.ts <port> <folder of the pictures>
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const check = (n: string, ok: boolean, info: unknown = "") => console.log(ok ? "OK  " : "RATE", n, ok ? "" : JSON.stringify(info));
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-tuto:not([hidden])"), { timeout: 45000 });
  await wait(3200);
  const card = () => p.evaluate(() => ({ title: document.querySelector(".jeu-tuto .head b")?.textContent?.replace("À faire : ", ""), text: document.querySelector(".jeu-tuto p")?.textContent, on: !(document.querySelector(".jeu-tuto") as any).hidden, arrow: !(document.querySelector(".jeu-tuto-arrow") as any).hidden, light: getComputedStyle(document.querySelector("[data-build=slab], [data-build=campfire]") ?? document.body).outlineStyle, keys: [...document.querySelectorAll(".jeu-tuto kbd")].map((k) => k.textContent) }));
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` as any });
  const give = (items: Record<string, number>) => p.evaluate((items: any) => { const s = (globalThis as any).__jeu.session.state; s.inventory.size = 24; for (const [id, n] of Object.entries(items)) { s.inventory.slots.push({ id, n }); s.stats.produced[id] = (s.stats.produced[id] ?? 0) + (n as number); } (globalThis as any).__jeu.session.dispatch({ type: "tick", dt: 0.01 }); }, items);
  // the wreck is searched first
  await p.evaluate(() => { const S = (globalThis as any).__jeu.session, q = S.state.placed.find((x: any) => x.build === "capsule"); if (!q) return; const at = { ...S.state.player }; S.dispatch({ type: "move", x: q.x, y: q.y }); S.dispatch({ type: "work", id: q.id, dt: 60 }); S.dispatch({ type: "move", x: at.x, y: at.y }); });
  await wait(1000);
  let c: any = await card();
  check("walk first", c.title === "Marcher" && c.keys.length === 5, c); await shot("1-marcher");
  await p.keyboard.down("KeyD"); await wait(2300); await p.keyboard.up("KeyD"); await wait(1300);
  c = await card(); check("then wood, with an arrow", c.title === "Couper du bois" && c.arrow, c); await shot("2-bois");
  await give({ wood: 5 }); await wait(1200); c = await card(); check("then stone, with an arrow", /pierres/.test(c.title) && c.arrow, c); await shot("3-pierre");
  await give({ stone: 9 }); await wait(400); c = await card(); check("then the slab", c.title === "Ta première table", c);
  await p.keyboard.press("KeyB"); await wait(500); c = await card(); check("its square is lit", c.light === "solid", c); await shot("4-menu");
  const build = async (id: string, dx: number) => { if (!(await p.$(`.jeu-bag:not([hidden]) [data-build=${id}]`))) { await p.keyboard.press("KeyB"); await wait(300); } await p.click(`[data-build=${id}]`); let ok = false; for (const [x, y] of [[800 + dx, 300], [800 - dx, 620], [800 + dx, 640], [800 - dx, 280], [1100, 460], [480, 460]]) { await p.mouse.move(x, y); await wait(150); await p.mouse.click(x, y); await wait(200); ok = await p.evaluate((id: string) => (globalThis as any).__jeu.session.state.placed.some((q: any) => q.build === id), id); if (ok) break; } return ok; };
  const finish = (id: string) => p.evaluate((id: string) => { const S = (globalThis as any).__jeu.session, q = S.state.placed.find((x: any) => x.build === id); S.dispatch({ type: "move", x: q.x, y: q.y }); S.dispatch({ type: "work", id: q.id, dt: 60 }); }, id);
  check("the slab is placed", await build("slab", 120)); await wait(300); c = await card(); check("then hold the key at the site", /chantier/.test(c.text) && c.arrow, c); await shot("5-chantier");
  await finish("slab"); await wait(1200); c = await card(); check("then the fibres of the rope", /Fibres/.test(c.text) && c.arrow, c);
  await give({ fiber: 9 }); await wait(400); await p.keyboard.press("KeyE"); await wait(200); await p.click("[data-tab=matter]"); await wait(200); await shot("6-corde"); await p.click("[data-craft=rope]"); await p.click("[data-craft=rope]"); await p.click("[data-craft=rope]"); await p.keyboard.press("KeyE");
  await p.waitForFunction(() => document.querySelector(".jeu-tuto .head b")?.textContent?.endsWith("La hache"), { timeout: 9000 }).catch(() => {}); c = await card(); check("then the axe", c.title === "La hache", c);
  await p.evaluate(() => { const S = (globalThis as any).__jeu.session, t = S.state.placed[0]; S.dispatch({ type: "move", x: t.x, y: t.y }); S.dispatch({ type: "craft", recipe: "axe", n: 1 }); S.dispatch({ type: "tick", dt: 20 }); });
  await give({ wood: 40, stone: 20, fiber: 20, rope: 4 }); await wait(700);
  for (const [id, title] of [["campfire", "Allumer un feu"], ["hut", "Loger du monde"], ["woodpile", "La réserve"]]) { c = await card(); check(title, c.title === title, c); check(`${id} placed`, await build(id, id === "hut" ? 260 : 190)); await finish(id); await wait(500); }
  c = await card(); check("then the post", c.title === "Le bois sans toi", c);
  await p.evaluate(() => { const S = (globalThis as any).__jeu.session, s = S.state; s.placed.push({ id: 900, build: "gatherer", x: 500, y: 500, r: 0, cells: [{ x: 500, y: 500 }], progress: 1, built: true, store: [], input: [], worker: null, supply: 9 }); s.done.push("m_post"); S.dispatch({ type: "tick", dt: 0.1 }); });
  await wait(400); c = await card(); check("then the trails", c.title === "Relier par des sentiers", c);
  await p.evaluate(() => { const S = (globalThis as any).__jeu.session; S.state.done.push("m_path"); }); await wait(500); c = await card(); check("the last card", /tout seul/.test(c.title), c); await shot("7-fin");
  await p.click(".jeu-tuto [data-leave]"); await wait(200); c = await card(); check("it can be left: only the line stays", c.on && !c.text, c);
  await p.keyboard.press("Escape"); await wait(500); check("and started again from the pause", await p.evaluate(() => /Reprendre le tuto/.test(document.querySelector(".zm-pause")?.textContent ?? "")));
} finally { await b.close(); }
