/**
 * The colours of the painted man in the game against his paint: at noon and at dawn, the median of his tunic, skin,
 * breeches and face (each found by a second picture where only that part is white), and the paint settings (PAINT of
 * sheet/figure.ts) turned until the game gives the painted medians back. Also: him carrying a log and a sack.
 *   ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts, then deno run -A --no-lock heroTone.ts <port> <folder> <classes.json>
 * classes.json: {part: {mask: PNG data url of the texture, paint: [r, g, b]}}.
 */
import { launch, wait } from "./lib.ts";

const [port, out, classesFile] = Deno.args;
const classes = JSON.parse(await Deno.readTextFile(classesFile));
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (x: any) => console.log("PAGE ERROR", x.message));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 150000 });
  await wait(5000);
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip], [class^=zo-], .satellite-button { visibility: hidden }" });
  await p.evaluate(() => {
    const g = globalThis as any, j = g.__jeu, s = j.session.state;
    const rules = j.session.rules, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    [rules.builds.find((d: any) => d.role === "relay"), rules.builds.find((d: any) => d.workshop)].forEach((def: any, i: number) => {
      const x = X - 4 + i * 5, y = Y - 5, cells = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => ({ x: x + a, y: y + c }));
      s.placed.push({ id: 900 + i, build: def.id, x, y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    });
    s.citizens = [];
    g.__w3d.player.top.px = 170;
    void j.syncWorks(0, true);
    // the man himself, put into each frame left of the player: he stands still, so two pictures lie one on the other
    const THREE = g.__THREE, works = j.works, done = works.herd.done.bind(works.herd), matrix = new THREE.Matrix4();
    const spot = () => works.scene.player.pos.clone().add(new THREE.Vector3(-1.9, 0, 0.4));
    works.herd.done = () => {
      const size = works.scene.player.drawnSize;
      matrix.compose(spot(), new THREE.Quaternion(), new THREE.Vector3(size, size, size));
      works.herd.put({ look: { sex: "male", trade: "none", age: 1, v: 0 }, lod: 1, clip: g.__load ? "carry" : "idle", cycle: 0.2, load: g.__load ?? 0, color: 0xb09a70 }, matrix);
      done();
    };
    /** His place on the screen: a box round him. */
    g.__box = () => {
      const w = g.__w3d, c = w.renderer.domElement, at = spot();
      at.y += works.scene.player.drawnSize * 0.9;
      at.project(w.camera ?? works.scene.camera);
      return [Math.round((at.x + 1) / 2 * c.width) - 110, Math.round((1 - at.y) / 2 * c.height) - 150];
    };
    g.__material = () => [...works.herd.groups.values()].map((x: any) => x.meshes[0].material).find((x: any) => x.userData.tune);
  });
  const hour = (h: number) => p.evaluate((h: number) => {
    const s = (globalThis as any).__jeu.session.state, start = s.clockStart ?? 0;
    s.time = (Math.ceil(s.time / 1440) + 1 + (((h / 24 - start) % 1) + 1) % 1) * 1440;
  }, h);
  /** The canvas now, as a picture kept in the page under `name`. */
  const keep = (name: string, mask: string | null) => p.evaluate(async (name: string, mask: string | null) => {
    const g = globalThis as any, w = g.__w3d, m = g.__material(), paint = m.map;
    if (mask) {
      const image = new Image();
      image.src = mask;
      await image.decode();
      const t = paint.clone();
      t.image = image, t.needsUpdate = true, m.map = t;
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    w.renderer.render(w.scene, w.camera ?? g.__jeu.works.scene.camera);
    const c = document.createElement("canvas");
    c.width = w.renderer.domElement.width, c.height = w.renderer.domElement.height;
    c.getContext("2d")!.drawImage(w.renderer.domElement, 0, 0);
    const box = g.__box() ?? [0, 0];
    (g.__kept ??= {})[name] = c.getContext("2d")!.getImageData(box[0], box[1], 220, 300);
    m.map = paint;
  }, name, mask);
  const medians = async () => {
    await keep("real", null);
    await keep("none", classes.none);
    const found: Record<string, number[]> = {};
    for (const part of ["tunic", "skin", "breeches", "face"]) {
      await keep("part", classes[part].mask);
      found[part] = await p.evaluate(() => {
        const k = (globalThis as any).__kept, a = k.part.data, z = k.none.data, real = k.real.data, c: number[][] = [[], [], []];
        for (let i = 0; i < a.length; i += 4) {
          if (a[i] + a[i + 1] + a[i + 2] - z[i] - z[i + 1] - z[i + 2] < 120 || z[i] + z[i + 1] + z[i + 2] > 110) continue;
          for (let n = 0; n < 3; n++) c[n].push(real[i + n]);
        }
        return c.map((v) => v.sort((x, y) => x - y)[v.length >> 1] ?? 0).concat(c[0].length);
      });
    }
    return found;
  };
  const black = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 4;
    const x = c.getContext("2d")!;
    x.fillStyle = "#000", x.fillRect(0, 0, 4, 4);
    return c.toDataURL();
  });
  classes.none = black;
  await hour(12);
  await wait(4000);
  // what is under four of the dark marks seen in the first pictures
  console.log("box", JSON.stringify(await p.evaluate(() => (globalThis as any).__box())));
  const target: Record<string, number[]> = {};
  for (const part of ["tunic", "skin", "breeches", "face"]) target[part] = classes[part].paint;
  // the lower body a touch darker, as in the games he likes
  target.breeches = target.breeches.map((v) => v * 0.92);
  for (let turn = 0; turn < 5; turn++) {
    const found = await medians();
    console.log("noon", turn, JSON.stringify(found), JSON.stringify(await p.evaluate(() => {
      const t = (globalThis as any).__material().userData.tune;
      return { gamma: t.uGamma.value.toArray().map((v: number) => +v.toFixed(3)), tone: t.uTone.value.toArray().map((v: number) => +v.toFixed(3)) };
    })));
    if (turn === 0) await p.screenshot({ path: `${out}/tone-before.png` as any });
    if (turn === 4) break;
    if (["tunic", "skin", "breeches"].some((part) => (found[part][3] ?? 0) < 100)) {
      console.log("he is not seen: no settling");
      break;
    }
    // log(paint term wanted) = log(term now) + step towards the target; then one gamma and tone a channel for all parts
    await p.evaluate((found: any, target: any, paint: any) => {
      const t = (globalThis as any).__material().userData.tune;
      for (const [n, axis] of ["x", "y", "z"].entries()) {
        const points = ["tunic", "skin", "breeches"].map((part) => {
          const x = Math.log(paint[part][n] / 255), now = Math.log(t.uTone.value[axis]) + t.uGamma.value[axis] * x;
          return [x, now + 0.8 * Math.log(target[part][n] / Math.max(found[part][n], 4))];
        });
        const mx = points.reduce((s, q) => s + q[0], 0) / 3, my = points.reduce((s, q) => s + q[1], 0) / 3;
        const slope = points.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / points.reduce((s, q) => s + (q[0] - mx) ** 2, 0);
        const gamma = Math.min(1.5, Math.max(0.6, slope));
        t.uGamma.value[axis] = gamma;
        t.uTone.value[axis] = Math.exp(my - gamma * mx);
      }
    }, found, target, Object.fromEntries(Object.keys(target).map((k) => [k, classes[k].paint])));
  }
  const settled = await p.evaluate(() => {
    const t = (globalThis as any).__material().userData.tune;
    return [t.uGamma.value.toArray(), t.uTone.value.toArray()];
  });
  console.log("target", JSON.stringify(target));
  console.log("PAINT", JSON.stringify(settled.map((v: number[]) => v.map((x) => +x.toFixed(3)))));
  await p.screenshot({ path: `${out}/tone-noon.png` as any });
  await hour(7);
  await wait(3000);
  console.log("dawn", JSON.stringify(await medians()));
  await p.screenshot({ path: `${out}/tone-dawn.png` as any });
  await hour(12);
  for (const load of [1, 2]) {
    await p.evaluate((n: number) => (globalThis as any).__load = n, load);
    await wait(2500);
    await p.screenshot({ path: `${out}/carry-${load}.png` as any });
  }
} finally {
  await b.close();
}
