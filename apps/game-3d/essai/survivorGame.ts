/**
 * Pictures of the survivor in the real game: standing, walking, chopping, building, sitting, helmet off, at the
 * game's own camera, and the two portraits of the new game screen.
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
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && (globalThis as any).__w3d, { timeout: 150000 });
  await wait(6000);
  const ev = (f: any, ...a: any[]): Promise<any> => p.evaluate(f, ...a);
  const save = async (name: string, url: string) => await Deno.writeFile(`${out}/${name}.png`, Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0)));
  for (const [name, species] of [["portrait-man", "Astronaute"], ["portrait-woman", "Astronaute F"]]) {
    const url = await ev((species: string) => (globalThis as any).__jeu.portrait({ name: "Alex", species, suit: "#e8e8e8", accent: "#e09a35" }), species);
    if (url) await save(name, url);
    else console.log("no portrait", species);
  }
  // near the player, then at the camera of every day
  const shot = async (name: string, dist: number) => {
    await ev((d: number) => (globalThis as any).__w3d.player.dist = d, dist);
    await wait(700);
    await p.screenshot({ path: `${out}/game-${name}.png` as any, clip: { x: 390, y: 160, width: 500, height: 440 } });
  };
  // 6 = the camera of every day, the real size on the screen
  await shot("near", 3);
  await shot("stand", 6);
  for (const gesture of ["Chop", "Mine", "Build", "Gather", "Sit"]) {
    await ev((g: string) => (globalThis as any).__w3d.player.act(g, 8), gesture);
    await wait(350);
    await shot(gesture, 6);
    await ev(() => (globalThis as any).__w3d.player.act("Idle", 0));
  }
  await p.keyboard.down("KeyW");
  await wait(600);
  await shot("walk", 6);
  await p.keyboard.up("KeyW");
  await p.keyboard.press("KeyK");
  await wait(1200);
  await shot("helmet-off", 6);
  await p.keyboard.press("KeyK");
  await ev(() => (globalThis as any).__w3d.setClock(23.5, 1));
  await wait(500);
  await shot("night", 6);
  console.log("written", out);
} finally {
  await b.close();
}
