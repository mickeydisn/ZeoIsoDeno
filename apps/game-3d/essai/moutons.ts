/**
 * The sheep in the real game: the normal view beside a near one (mouton-jeu.png), grazing, walking and running
 * (mouton-gestes.png), and what 40 sheep cost against none.
 *   deno run -A --no-lock moutons.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8124", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const { check, fail, finish } = checker("moutons");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => (fail(), console.log("RATE page", e.message)));
  let warnings = 0;
  p.on("console", (m: any) => /deleted object/.test(m.text()) ? warnings++ : m.type() !== "log" && /sheep|shader|WebGL/i.test(m.text()) && console.log("console", m.text().slice(0, 200)));
  p.on("response", (r: any) => r.status() >= 400 && console.log("MISSING", r.status(), r.url()));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 90000 });
  await wait(9000);
  const run = <T>(code: string) => p.evaluate(`(() => { const w = __w3d, C = w.scene.children.find((o) => o.userData.flocks), F = C && C.userData.flocks, H = F && F.get("first"); ${code} })()`) as Promise<T>;
  const sheep = await run<{ n: number; far: number }>(`return { n: H ? H.list.length : 0, far: H ? Math.hypot(H.centre[0] - w.player.pos.x, H.centre[1] - w.player.pos.z) : -1 };`);
  check("a flock near the start", sheep.n >= 5, sheep);
  const shots: Record<string, string> = {};
  const shoot = async (name: string, clip?: { x: number; y: number; width: number; height: number }) =>
    (shots[name] = `data:image/png;base64,${await p.screenshot({ encoding: "base64", ...(clip ? { clip } : {}) })}`);
  // an open grass spot near the flock: no trunk, no rock round it
  await run(`let best = H.centre;
    search: for (let d = 0; d < 14; d += 0.5) for (let a = 0; a < 6.3; a += 0.3) {
      const x = H.centre[0] + Math.cos(a) * d, z = H.centre[1] + Math.sin(a) * d, g = w.world.groundAt(x, z), c = w.world.colorAt(x, z);
      if (g && g.dry && c && c[1] >= c[0] && !w.world.trunksNear(x, z, 3).length && !w.world.trunksNear(x, z + 3, 2.5).length) { best = [x, z]; break search; }
    }
    H.centre = best; const [x, z] = best;
    H.list.forEach((s, i) => { s.x = x + (i % 4 - 1.5) * 0.6; s.z = z + (Math.floor(i / 4) - 0.5) * 0.7; s.heading = 1.2 + i * 0.9; s.clip = i % 3 ? "graze" : "calm"; s.mix = 1; s.left = 999; s.goal = [s.x, s.z]; });
    H.update = () => {};
    w.player.spawn(x + 0.3, z + 3.2);`);
  await wait(6000);
  const screen = (x: string, y: string, z: string) =>
    run<{ x: number; y: number }>(`const v = new (w.camera.position.constructor)(${x}, ${y}, ${z}); w.camera.updateMatrixWorld(); v.project(w.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };`);
  const high = `w.world.groundAt(H.centre[0], H.centre[1]).y`;
  const middle = await screen("H.centre[0]", high, "H.centre[1]");
  const box = { x: Math.max(0, Math.min(640, middle.x - 320)), y: Math.max(0, Math.min(360, middle.y - 180)), width: 640, height: 360 };
  await run(`const c = w.renderer.domElement; for (const el of document.body.querySelectorAll("*")) if (el !== c && !el.contains(c)) el.style.visibility = "hidden";`);
  await wait(200);
  await shoot("normal", box);
  // where the backs of the sheep are on the screen, to read the colour of their wool
  const backs = [];
  for (let i = 0; i < 8; i++) backs.push(await screen(`H.list[${i}].x`, `w.world.groundAt(H.list[${i}].x, H.list[${i}].z).y + 0.27`, `H.list[${i}].z`));
  const full = `data:image/png;base64,${await p.screenshot({ encoding: "base64" })}`;
  await p.evaluate(() => (globalThis as any).__w3d.leave());
  await wait(8000);
  // close, from the flank: the free view may then come as near as it likes
  const near = (dist: number) =>
    run(`w.controls.minDistance = 0.3; const [x, z] = H.centre, y = w.world.groundAt(x, z).y; w.controls.target.set(x, y + 0.18, z); w.camera.position.set(x, y + 0.18 + ${dist} * 0.28, z + ${dist}); w.controls.update();`);
  const still = (clips: string[], cycles: number[]) =>
    run(`const [x, z] = H.centre, clips = ${JSON.stringify(clips)}, cycles = ${JSON.stringify(cycles)};
      H.list.forEach((s, i) => { s.mix = 1; s.heading = Math.PI / 2; if (i >= clips.length) { s.x = x - 30; return; } s.x = x + (i - (clips.length - 1) / 2) * 0.62; s.z = z; s.clip = clips[i]; s.cycle = cycles[i]; });`);
  await near(1.9);
  const around = async (name: string, half: number) => {
    await wait(700);
    const c = await screen("H.centre[0]", `${high} + 0.18`, "H.centre[1]"), l = await screen(`H.centre[0] - ${half}`, `${high} + 0.18`, "H.centre[1]");
    const width = Math.min(1280, (c.x - l.x) * 2), tall = width * (half > 1 ? 0.4 : 0.55);
    await shoot(name, { x: Math.max(0, c.x - width / 2), y: Math.max(0, c.y - tall / 2), width, height: tall });
  };
  await still(["graze", "walk", "run"], [0.05, 0.1, 0.15]);
  await around("three", 1.15);
  for (let i = 0; i < 4; i++) {
    await still(["walk"], [i * 0.25]);
    await around(`walk${i}`, 0.62);
  }

  // what 40 sheep cost, against none
  const cost = await run<Record<string, number>>(`
    delete H.update; const [cx, cz] = H.centre, list = H.list, first = list[0];
    while (list.length < 40) list.push({ ...first, goal: [0, 0] });
    list.forEach((s, i) => { s.x = cx + (i % 8 - 3.5) * 0.55; s.z = cz + (Math.floor(i / 8) - 2) * 0.55; s.heading = i; s.left = 999; s.clip = i % 2 ? "graze" : "calm"; s.mix = 1; s.goal = [s.x, s.z]; });
    for (const k of [...F.keys()]) if (k !== "first") F.set(k, null);
    w.controls.target.set(cx, w.world.groundAt(cx, cz).y, cz); w.camera.position.set(cx, w.world.groundAt(cx, cz).y + 5, cz + 6); w.controls.update(); w.camera.updateMatrixWorld();
    const r = w.renderer, gl = r.getContext(), pixel = new Uint8Array(4);
    const measure = () => {
      const draw = () => { r.render(w.scene, w.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
      for (let i = 0; i < 20; i++) draw();
      r.info.autoReset = false; r.info.reset(); draw();
      const calls = r.info.render.calls, triangles = r.info.render.triangles;
      const t = performance.now();
      for (let i = 0; i < 300; i++) draw();
      r.info.autoReset = true;
      return { calls, triangles, ms: (performance.now() - t) / 300 };
    };
    const times = { with: [], without: [] };
    let a, z;
    for (let turn = 0; turn < 3; turn++) {
      C.visible = true; a = measure(); times.with.push(a.ms);
      C.visible = false; z = measure(); times.without.push(z.ms);
    }
    C.visible = true;
    const mid = (v) => v.sort((x, y) => x - y)[1];
    return { msWith: mid(times.with), msWithout: mid(times.without), callsWith: a.calls, callsWithout: z.calls, trianglesWith: a.triangles, trianglesWithout: z.triangles };
  `);
  console.log("40 sheep", JSON.stringify(cost));
  // the same entry without the sheep: are the warnings of the graphics card theirs?
  const withSheep = warnings;
  const bare = await b.newPage();
  await bare.setViewport({ width: 1280, height: 720 });
  let without = 0;
  bare.on("console", (m: any) => /deleted object/.test(m.text()) && without++);
  await bare.setRequestInterception(true);
  bare.on("request", (r: any) => r.url().includes("/game-3d/animals/") ? r.abort() : r.continue());
  await bare.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await bare.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 90000 });
  await wait(9000);
  console.log("warnings 'deleted object': with sheep", withSheep, "without", without);
  await bare.close();
  await wait(500);
  await shoot("forty");

  const sheet = await b.newPage();
  const board = async (file: string, width: number, html: string) => {
    await sheet.setViewport({ width, height: 100 });
    await sheet.setContent(`<body style="margin:0;background:#222;font:20px sans-serif;color:#fff">${html}</body>`);
    await sheet.screenshot({ path: `${out}/${file}` as any, fullPage: true });
  };
  const label = (text: string) => `<b style="position:absolute;left:8px;top:6px;text-shadow:0 0 4px #000">${text}</b>`;
  const img = (name: string, width: number, text: string) => `<div style="position:relative;width:${width}px"><img src="${shots[name]}" style="display:block;width:${width}px">${label(text)}</div>`;
  await board("mouton-jeu.png", 1922, `<div style="display:flex;gap:2px;align-items:flex-start">${img("normal", 640, "vue normale, taille réelle")}${img("normal", 1280, "la même, agrandie x2")}</div>`);
  await board("mouton-gestes.png", 1200, `${img("three", 1200, "de près : broute | marche | court")}<div style="display:flex;flex-wrap:wrap;gap:2px;margin-top:2px">${[0, 1, 2, 3].map((i) => img(`walk${i}`, 599, `la marche, instant ${i + 1}/4`)).join("")}</div>`);
  await board("mouton-quarante.png", 960, `<img src="${shots.forty}" style="width:960px">`);
  // the wool in the game: the middle colour of the light pixels round each back
  await sheet.setViewport({ width: 1280, height: 720 });
  await sheet.setContent(`<canvas id="c" width="1280" height="720"></canvas>`);
  const colour = await sheet.evaluate(async (src: string, spots: { x: number; y: number }[]) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const ctx = (document.getElementById("c") as HTMLCanvasElement).getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const seen: number[][] = [];
    for (const s of spots) {
      if (s.x < 4 || s.y < 4 || s.x > 1275 || s.y > 715) continue;
      const d = ctx.getImageData(s.x - 3, s.y - 3, 7, 7).data;
      // only wool: the grass is green
      for (let i = 0; i < d.length; i += 4) if (d[i] >= d[i + 1] && d[i] > 90) seen.push([d[i], d[i + 1], d[i + 2]]);
    }
    return [0, 1, 2].map((k) => seen.map((c) => c[k]).sort((a, b) => a - b)[seen.length >> 1]);
  }, full, backs);
  console.log("wool in the game (rgb)", colour.join(" "), "drawing 210 188 154");
} finally {
  await b.close();
}
finish();
