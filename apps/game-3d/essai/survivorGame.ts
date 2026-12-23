/**
 * The survivor in the real game: at the zoom of every day and near, his height in pixels, gestures, walk, helmet off,
 * night, aboard on the water, the two portraits, and the time of a frame with and without him.
 *   deno run -A --no-lock survivorGame.ts <port of serveur.ts> <folder>
 */
import { launch, wait } from "./lib.ts";

const [port = "8121", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && (globalThis as any).__w3d, { timeout: 120000 });
  await wait(9000);
  const ev = (f: any, ...a: any[]): Promise<any> => p.evaluate(f, ...a);
  const save = async (name: string, url: string) => await Deno.writeFile(`${out}/${name}.png`, Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0)));
  for (const [name, species] of [["portrait-man", "Astronaute"], ["portrait-woman", "Astronaute F"]]) {
    const url = await ev((species: string) => (globalThis as any).__jeu.portrait({ name: "Alex", species, suit: "#e8e8e8", accent: "#e09a35" }), species);
    if (url) await save(name, url);
    else console.log("no portrait", species);
  }
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip], [class^=zo-], .satellite-button { visibility: hidden }" });
  const clip = { x: 440, y: 180, width: 400, height: 360 };
  const zoom = async (px: number) => {
    await ev((px: number) => (globalThis as any).__w3d.player.top.px = px, px);
    await wait(900);
  };
  const shot = async (name: string) => await p.screenshot({ path: `${out}/game-${name}.png` as any, clip });
  /** Height in pixels of what disappears when the player is hidden (his two shadows left out). */
  const height = async () => {
    const shadows = (on: boolean) => ev((on: boolean) => (globalThis as any).__w3d.player.char.root.traverse((o: any) => {
      if (o.isMesh) o.castShadow = on;
      if (o.material?.map && o.material.transparent) o.visible = on;
    }), on);
    await shadows(false);
    await wait(500);
    const a = await p.screenshot({ encoding: "base64", clip });
    await ev(() => (globalThis as any).__w3d.player.char.root.visible = false);
    await wait(500);
    const c = await p.screenshot({ encoding: "base64", clip });
    await ev(() => (globalThis as any).__w3d.player.char.root.visible = true);
    await shadows(true);
    return await ev(async (one: string, two: string) => {
      const read = async (s: string) => {
        const img = new Image();
        img.src = "data:image/png;base64," + s;
        await img.decode();
        const cv = document.createElement("canvas");
        cv.width = img.width, cv.height = img.height;
        const x = cv.getContext("2d")!;
        x.drawImage(img, 0, 0);
        return x.getImageData(0, 0, img.width, img.height);
      };
      const A = await read(one), B = await read(two);
      let top = 1e9, low = -1;
      for (let y = 0; y < A.height; y++) {
        let n = 0;
        // the middle of the picture only, where he stands
        for (let x = 140; x < 260; x++) {
          const i = (y * A.width + x) * 4;
          if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 60) n++;
        }
        if (n > 2) top = Math.min(top, y), low = y;
      }
      return low - top;
    }, a, c);
  };
  for (const [name, px] of [["old-zoom", 64], ["start-zoom", 80], ["near", 150]] as const) {
    await zoom(px);
    await shot(name);
    console.log("HEIGHT px", name, px, await height());
  }
  // the time of a frame with him near, shown and hidden
  const frame = () => ev(() => new Promise<string>((done) => {
    let n = 0;
    const start = performance.now();
    const f = () => ++n < 180 ? requestAnimationFrame(f) : done(`${((performance.now() - start) / n).toFixed(2)} ms`);
    requestAnimationFrame(f);
  }));
  console.log("FRAME near, shown", await frame());
  await ev(() => (globalThis as any).__w3d.player.char.root.visible = false);
  console.log("FRAME near, hidden", await frame());
  await ev(() => (globalThis as any).__w3d.player.char.root.visible = true);
  await zoom(80);
  for (const [gesture, late] of [["Chop", 300], ["Chop", 900], ["Mine", 900], ["Gather", 700], ["Build", 500], ["Sit", 700]] as const) {
    await ev((g: string) => (globalThis as any).__w3d.player.act(g, 8), gesture);
    await wait(late);
    await shot(`${gesture}-${late}`);
    await ev(() => (globalThis as any).__w3d.player.act("Idle", 0));
    await wait(200);
  }
  await p.keyboard.down("KeyW");
  await wait(600);
  await shot("walk");
  await p.keyboard.up("KeyW");
  await p.keyboard.press("KeyK");
  await zoom(150);
  await shot("helmet-off");
  await p.keyboard.press("KeyK");
  // night: the time of the game itself (the page would put a forced clock back)
  await ev(() => {
    const s = (globalThis as any).__jeu.session.state;
    s.time = Math.ceil(s.time / 1440) * 1440 + 900;
  });
  await zoom(80);
  await wait(6000);
  await shot("night");
  // aboard a raft on the nearest water
  const wet = await ev(() => {
    const w = (globalThis as any).__w3d, s = (globalThis as any).__jeu.session.state, at = w.player.pos;
    s.time = Math.ceil(s.time / 1440) * 1440 + 180;
    let best: number[] | null = null, d = 1e9;
    for (let x = Math.round(at.x) - 60; x <= at.x + 60; x++) {
      for (let z = Math.round(at.z) - 60; z <= at.z + 60; z++) {
        const k = Math.hypot(x - at.x, z - at.z);
        if (k < d && [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => w.world.wetTile(x + i, z + j)))) d = k, best = [x, z];
      }
    }
    if (!best) return "no water near";
    s.sail = { ...(s.sail ?? {}), aboard: "radeau", owned: ["radeau"] };
    s.player.x = best[0], s.player.y = best[1];
    w.player.boat = { pace: 1, deck: 0.13, wet: () => true };
    w.player.pos.x = best[0], w.player.pos.z = best[1];
    return `water at ${best}`;
  });
  console.log(wet);
  await wait(5000);
  await ev(() => (globalThis as any).__w3d.player.act("Sit", 8));
  await zoom(110);
  await shot("boat");
  console.log("written", out);
} finally {
  await b.close();
}
