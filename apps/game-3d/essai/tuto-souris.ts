/**
 * The tutorial of ONE new game played with the mouse and the keys, from the capsule to the first research. The page's
 * objects are only read (where a thing is on the screen), never changed. A long game goes on from run to run: the
 * browser storage is kept in <folder>/storage.json.
 *   deno run -A --no-lock tuto-souris.ts <port> <folder of the pictures> [seconds]
 */
import { launch, wait } from "./lib.ts";

const [port, out, limit = "250", wide = "1280"] = Deno.args;
const born = Date.now(), left = () => Number(limit) * 1000 - (Date.now() - born);
const KEEP = `${out}/storage.json`;
const stored = await Deno.readTextFile(KEEP).catch(() => "");
const b = await launch();
const p: any = await b.newPage();
await p.setViewport({ width: Number(wide), height: wide === "1366" ? 768 : 720 });
p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
if (stored) {
  await p.evaluateOnNewDocument((text: string) => {
    if (sessionStorage.getItem("kept")) return;
    localStorage.clear();
    for (const [k, v] of Object.entries(JSON.parse(text))) localStorage.setItem(k, v as string);
    sessionStorage.setItem("kept", "1");
  }, stored);
}
const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` });
const js = (code: string) => p.evaluate(code);
const center = (css: string) => p.evaluate((css: string) => {
  const e = document.querySelector(css);
  if (!e) return null;
  e.scrollIntoView({ block: "nearest" });
  const r = e.getBoundingClientRect();
  return r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
}, css);
const click = async (css: string) => {
  const at = await center(css);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await wait(350);
  return true;
};
const clickText = async (label: string) => {
  const at = await p.evaluate((label: string) => {
    const e = [...document.querySelectorAll("button")].find((x) => x.getClientRects().length && x.textContent!.trim().startsWith(label));
    const r = e?.getBoundingClientRect();
    return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  }, label);
  if (at) await p.mouse.click(at.x, at.y), await wait(500);
  return !!at;
};
const key = async (code: string, ms = 90) => {
  await p.keyboard.down(code);
  await wait(ms);
  await p.keyboard.up(code);
};

/** What the card and the game say now. */
const now = () => js(`(() => {
  const j = __jeu, s = j.session.state, t = j.tutorial.now ?? {}, g = t.guide ?? null;
  return { g, line: t.line, card: document.querySelector(".jeu-tuto")?.innerText.replace(/\\s*\\n+\\s*/g, " | "), player: s.player, unlocks: s.unlocks, tool: j.tool?.kind ?? null,
    placed: s.placed.map((q) => ({ id: q.id, build: q.build, built: q.built, x: q.cells.reduce((n, c) => n + c.x, 0) / q.cells.length + .5, y: q.cells.reduce((n, c) => n + c.y, 0) / q.cells.length + .5, cells: q.cells })) };
})()`) as Promise<any>;
/** A point of the ground on the screen. */
const screen = (x: number, y: number, up = 0) => js(`(() => { const q = __jeu.guide.screen({ x: ${x}, y: ${y} }, ${up}); const r = document.querySelector("canvas").getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top }; })()`) as Promise<{ x: number; y: number }>;
const onScreen = (q: { x: number; y: number }) => q.x > 20 && q.x < Number(wide) - 20 && q.y > 70 && q.y < 620;
const me = () => js(`({ x: __jeu.session.state.player.x + __jeu.world.tileShift / 2, y: __jeu.session.state.player.y + __jeu.world.tileShift / 2 })`) as Promise<{ x: number; y: number }>;

/** The way on dry tiles from the player to the point (the trial sees the water; a player goes round by eye). */
const way = (x: number, y: number) => js(`(() => {
  const j = __jeu, m = j.session.state.player, k = j.world.tileShift / 2;
  const sx = Math.floor(m.x), sy = Math.floor(m.y), tx = Math.floor(${x} - k), ty = Math.floor(${y} - k);
  const from = new Map([[sx + "," + sy, null]]), todo = [[sx, sy]];
  let best = [sx, sy], bd = 1e9;
  for (let n = 0; n < todo.length && n < 12000; n++) {
    const [cx, cy] = todo[n], d = Math.hypot(cx - tx, cy - ty);
    if (d < bd) bd = d, best = [cx, cy];
    if (d < 1.5) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, key = nx + "," + ny;
      if (from.has(key) || j.view?.water?.([{ x: nx, y: ny }]).length) continue;
      from.set(key, cx + "," + cy);
      todo.push([nx, ny]);
    }
  }
  const path = [];
  for (let key = best.join(","); key; key = from.get(key)) path.unshift(key.split(",").map((v) => Number(v) + .5 + k));
  return path;
})()`) as Promise<number[][]>;

/** Walks with the four keys until `near` tiles from the point. */
async function walk(x: number, y: number, near = 2): Promise<boolean> {
  let stuck = 0, last = { x: 1e9, y: 1e9 };
  for (let i = 0; i < 90 && left() > 0; i++) {
    const at = await me();
    if (Math.hypot(x - at.x, y - at.y) <= near) return true;
    const path = await way(x, y), [gx, gy] = path[Math.min(4, path.length - 1)] ?? [x, y], dx = gx - at.x, dy = gy - at.y;
    stuck = Math.hypot(at.x - last.x, at.y - last.y) < 0.2 ? stuck + 1 : 0;
    last = at;
    let keys = [...(Math.abs(dx) > 0.4 ? [dx > 0 ? "KeyD" : "KeyA"] : []), ...(Math.abs(dy) > 0.4 ? [dy > 0 ? "KeyS" : "KeyW"] : [])];
    if (stuck > 2) keys = [["KeyW", "KeyD", "KeyS", "KeyA"][(stuck + i) % 4]];
    for (const k of ["ShiftLeft", ...keys]) await p.keyboard.down(k);
    await wait(Math.min(450, 60 + Math.hypot(dx, dy) * 70));
    for (const k of ["ShiftLeft", ...keys]) await p.keyboard.up(k);
    await wait(40);
  }
  return false;
}

/** Holds the left button on a point of the screen until `done` says so. */
async function hold(at: { x: number; y: number }, done: () => Promise<boolean>, ms = 9000) {
  await p.mouse.move(at.x, at.y);
  await wait(150);
  await p.mouse.down();
  const end = Date.now() + Math.min(ms, left());
  while (Date.now() < end && !(await done())) await wait(300);
  await p.mouse.up();
}

/** The nearest plant or rock giving `item`: its place on the ground. Those that would not give are passed. */
const tried = new Set<string>();
const source = (item: string) => js(`(() => {
  const j = __jeu, s = j.session.state, m = s.player, skip = ${JSON.stringify([...tried])};
  let best = null, d = 1e9;
  for (let dx = -40; dx <= 40; dx++) for (let dy = -40; dy <= 40; dy++) {
    const x = Math.floor(m.x) + dx, y = Math.floor(m.y) + dy, h = Math.hypot(dx, dy);
    if (h >= d || (x + "," + y) in s.harvested || skip.includes(x + "," + y)) continue;
    const q = j.world.plantAt(x, y);
    if (!q) continue;
    const rule = j.rules.harvest.filter((r) => r.sheet === q.sheet && (!r.label || q.label.startsWith(r.label.replace("*", "")))).at(-1);
    if (rule?.gives?.id !== "${item}") continue;
    if (j.view?.water?.([{ x: Math.floor((m.x + x) / 2), y: Math.floor((m.y + y) / 2) }]).length) continue;
    best = { key: x + "," + y, ...j.aiming.placeOf(q) }; d = h;
  }
  return best && { key: best.key, x: best.x, y: best.z };
})()`) as Promise<{ key: string; x: number; y: number } | null>;

async function gather(item: string) {
  const t = await source(item);
  if (!t) return console.log("no source near for", item), await key("KeyA", 900);
  if (!(await walk(t.x, t.y, 1.8))) return void tried.add(t.key);
  const count = () => js(`__jeu.session.state.stats.produced["${item}"] ?? 0`) as Promise<number>;
  const before = await count();
  for (const up of [0.6, 1.2, 0.2]) {
    let got = before;
    await hold(await screen(t.x, t.y, up), async () => ((got = await count()), got >= before + 2), 3500);
    if (got > before) return;
  }
  tried.add(t.key);
}

/** Puts the building in hand on a free square near the camp. */
async function placeHere(build: string) {
  const at = await me();
  const before = (await now()).placed.length;
  const goal = build === "gatherer" ? "wood" : build === "stonepicker" ? "stone" : "";
  // where the arrow of the tutorial points (a grove, rocks)
  const arrow = await js(`(() => { const j = __jeu, t = j.tutorial.now?.guide?.post ? j.guide.source?.tile : null; return t ? { x: t.x + .5, y: t.y + .5 } : null; })()`) as { x: number; y: number } | null;
  console.log("arrow at", JSON.stringify(arrow), "me", JSON.stringify(at));
  if (goal && arrow) await walk(arrow.x, arrow.y, 3);
  // the arrow first
  if (goal && arrow) {
    const q = await screen(arrow.x, arrow.y);
    await p.mouse.move(q.x, q.y);
    await wait(250);
    if (await js(`!__jeu.ghostWhy`)) await p.mouse.click(q.x, q.y), await wait(500);
    if ((await now()).placed.length > before) return;
  }
  const from = goal && arrow ? arrow : at;
  for (const r of [2, 3, 4.5, 6, 8]) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + (before % 3), q = await screen(from.x + Math.cos(a) * r, from.y + Math.sin(a) * r);
      if (!onScreen(q) || (q.x < 370 && q.y < 330)) continue;
      await p.mouse.move(q.x, q.y);
      await wait(250);
      if (await js(`!__jeu.ghostWhy`)) {
        await p.mouse.click(q.x, q.y);
        await wait(500);
        if ((await now()).placed.length > before) return;
      }
    }
  }
  console.log("no free square for", build, JSON.stringify(await js(`__jeu.ghostWhy`)));
  await key("KeyW", 700);
}

/** A trail from below one building to below another: the mouse is held and goes round the trees and buildings. */
async function trail(a: any, c: any) {
  const end = (q: any) => ({ x: Math.floor(q.cells.reduce((n: number, k: any) => n + k.x, 0) / q.cells.length), y: Math.max(...q.cells.map((k: any) => k.y)) + 1 });
  // any free tile beside a building will do
  const beside = (q: any) => q.cells.flatMap((k: any) => [[k.x, k.y + 1], [k.x + 1, k.y], [k.x - 1, k.y], [k.x, k.y - 1]]).filter(([x, y]: number[]) => !q.cells.some((k: any) => k.x === x && k.y === y));
  const s = end(a), t = end(c);
  await walk((s.x + t.x) / 2 + 0.5, (s.y + t.y) / 2 + 2, 3);
  const tiles = await js(`(() => {
    const j = __jeu, taken = new Set(j.session.state.placed.flatMap((p) => p.cells.map((c) => c.x + "," + c.y)));
    const free = ([x, y]) => !taken.has(x + "," + y) && !j.world.plantAt(x, y, true) && !j.view.water([{ x, y }]).length;
    const starts = ${JSON.stringify(beside(a))}.filter(free), goals = new Set(${JSON.stringify(beside(c))}.filter(free).map((q) => q.join(",")));
    const from = new Map(starts.map((q) => [q.join(","), null])), todo = [...starts];
    let end = "";
    for (let n = 0; n < todo.length && n < 6000; n++) {
      const [cx, cy] = todo[n];
      if (goals.has(cx + "," + cy)) { end = cx + "," + cy; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cx + dx, y = cy + dy, k = x + "," + y;
        if (from.has(k) || taken.has(k) || j.world.plantAt(x, y, true) || j.view.water([{ x, y }]).length) continue;
        from.set(k, cx + "," + cy);
        todo.push([x, y]);
      }
    }
    const path = [];
    for (let k = end; k && from.has(k); k = from.get(k)) path.unshift(k.split(",").map(Number));
    return path;
  })()`) as number[][];
  if (tiles.length < 2) return console.log("no way for the trail", JSON.stringify([s, t]));
  let down = false;
  for (const [x, y] of tiles) {
    const q = await screen(x + 0.5 + 0.25, y + 0.5 + 0.25);
    await p.mouse.move(q.x, q.y);
    await wait(90);
    if (!down) await p.mouse.down(), down = true;
  }
  await wait(300);
  await p.mouse.up();
  await wait(600);
}

try {
  await p.goto(`http://127.0.0.1:${port}/game-3d/`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await p.waitForFunction(() => document.documentElement.classList.contains("jeu-pret"), { timeout: 120000, polling: 500 });
  await wait(1500);
  if (stored) await clickText("Continuer");
  else {
    await clickText("Nouvelle partie");
    await clickText("Partie normale");
    await wait(1500);
    await shot("start-1-new-game");
    const go = await center(".ng-go");
    console.log("Commencer on screen at 1280x720:", JSON.stringify(go));
    await clickText("Commencer");
    await wait(1500);
    await shot("start-2-story");
    await p.keyboard.press("Space");
  }
  await p.waitForFunction("globalThis.__jeu?.session && __jeu.tutorial.now", { timeout: 90000, polling: 500 });
  await wait(3000);
  await clickText("×4");
  let last = "", step = "", same = 0;
  while (left() > 0) {
    const n = await now(), g = n.g;
    if (!g) break;
    const sig = `${g.id} ${g.text}`;
    if (g.id !== step) step = g.id, same = 0;
    else same++;
    if (sig !== last) {
      last = sig;
      console.log(Math.round((Date.now() - born) / 1000), "s:", n.card);
      await shot(`tuto-${String(g.at).padStart(2, "0")}-${g.id}-${g.text.replace("tuto_", "")}`);
    } else if (same === 12) await shot(`stuck-${g.id}`), console.log("still", sig, JSON.stringify(g.needs));
    if (n.unlocks.includes("pont")) break;
    // a step the land does not give: the player passes it
    if (same > 14 && g.skippable) {
      console.log("PASSED BY", g.id, g.text);
      await shot(`skip-${g.id}`);
      await click(".jeu-tuto [data-skip]");
      same = 0;
      continue;
    }
    const place = n.placed.find((q: any) => q.id === g.place);
    const item = g.needs.find((c: any) => c.have < c.n)?.id ?? g.item;
    const mark = (start: string) => g.marks.find((m: string) => m.startsWith(start));
    if (g.id === "walk") await key("KeyA", 1500);
    else if (g.text === "tuto_near") await walk(place.x, place.y, 2.5);
    else if (g.text === "tuto_gather" || g.id === "wood" || g.id === "stone") await gather(item);
    else if (mark("[data-craft=")) {
      await key("KeyE");
      await wait(400);
      await click(`.jeu-bag ${mark("[data-tab=")}`);
      await click(`.jeu-bag ${mark("[data-craft=")}`);
      await shot(`bag-${g.id}-${wide}`);
      await key("Escape");
      await wait(2500);
    } else if (g.id === "capsule" || g.text === "tuto_site") {
      await walk(place.x, place.y, 2.5);
      await hold(await screen(place.x, place.y, 0.3), async () => {
        const m = await now();
        return m.g?.text !== g.text || m.g?.place !== g.place;
      });
    } else if (mark("[data-build=")) {
      if (n.tool) await key("Escape");
      await key("KeyB");
      await wait(600);
      await shot(`list-${g.id}`);
      await click(`.jeu-bag ${mark("[data-build=")}`);
    } else if (g.text.endsWith("_where") && g.id !== "path") await placeHere(g.marks.length ? "" : { slab: "slab", fire: "campfire", hut: "hut", pile: "woodpile", post: "gatherer", stonepost: "stonepicker", school: "school" }[g.id as string]!);
    else if (g.id === "path" && g.text !== "tuto_path_where") await key("KeyC"), await wait(500);
    else if (g.id === "path" && g.text === "tuto_path_where") {
      const of = (build: string) => n.placed.find((q: any) => q.build === build && q.built);
      await trail(of("hut"), of("gatherer"));
      await trail(of("gatherer"), of("woodpile"));
      await shot("trails");
      await key("Escape");
      await wait(3000);
    } else if (g.id === "crew") {
      await walk(place.x, place.y, 4);
      const q = await screen(place.x, place.y, 0.6);
      await p.mouse.click(q.x, q.y);
      await wait(700);
      await click(".jeu-bag [data-crew]:last-of-type");
      await key("Escape");
    } else if (g.research && g.marks.length) {
      await key("KeyT");
      await wait(800);
      await shot(`research-${g.research}`);
      await click(`[data-start=${g.research}]`);
      await key("Escape");
      await wait(1000);
    } else await wait(1500);
    if (same > 90) break;
  }
  const n = await now();
  await wait(1000);
  await shot("end");
  console.log("END", Math.round((Date.now() - born) / 1000), "s; step", n.g?.id, n.g?.text, "; unlocks", n.unlocks.join(","), ";", n.placed.map((q: any) => q.build + (q.built ? "" : "(site)")).join(" "));
  await js(`__jeu.session.save()`);
  await Deno.writeTextFile(KEEP, await js(`JSON.stringify(Object.fromEntries(Object.entries(localStorage)))`) as string);
} finally {
  await b.close();
}
