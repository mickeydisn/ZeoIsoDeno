/**
 * Browser trial of the aim, with the real mouse: a tree beside a rock, each one aimed at, then the tree cut.
 * deno run -A --no-lock --no-check viser.ts <port> <shots folder>
 */
import { openGame, wait } from "./player.ts";
const [port = "8131", shots = "."] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "RATE", name, JSON.stringify(info)));
const p = await openGame(port, shots);
try {
  await p.open();
  await wait(3000);
  await p.newGame();
  await wait(2500);
  await p.shot("start");
  const snow = await p.ask("(() => { const { x, y } = __iso.scene.walk.pos; return __iso.land().cold({ x, y }); })()");
  check("a new game starts on the green", !snow);
  check("a new game starts on dry ground", await p.ask("(() => { const { x, y } = __iso.scene.walk.pos, l = __iso.land(); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (l.land.wetTile(Math.floor(x) + i, Math.floor(y) + j)) return false; return true; })()"));
  /** The nearest plants of a sort, on foot. */
  const seek = async (test: string) => {
    const all: any[] = await p.ask(`(() => { const l = __iso.land(), o = __iso.scene.walk.pos, out = [];
      for (let x = -45; x <= 45; x++) for (let y = -45; y <= 45; y++) { const a = l.plantAt(Math.floor(o.x) + x, Math.floor(o.y) + y); if (a && (${test})) out.push({ ...a, d: Math.hypot(x, y) }); }
      return out.sort((a, b) => a.d - b.d).slice(0, 8); })()`);
    for (const q of all) if (await p.walkTo(q.x + 0.5, q.y + 0.5, 1.5)) return q;
    return null;
  };
  for (const [what, test, gives, other] of [["rock", "a.sheet === 'VoxRock' && !/ore/.test(a.label)", "stone", "wood"], ["tree", "/tree_(oak|default|detailed|fat|simple|broad|tall)/.test(a.label)", "wood", "stone"]]) {
    const q = await seek(test);
    if (!q) {
      check(`a ${what} on foot`, false, await p.ask(`(() => { const l = __iso.land(), o = __iso.scene.walk.pos, n = {}; for (let x = -45; x <= 45; x++) for (let y = -45; y <= 45; y++) { const a = l.plantAt(Math.floor(o.x) + x, Math.floor(o.y) + y); if (a) n[a.label] = (n[a.label] ?? 0) + 1; } return { o, n }; })()`));
      continue;
    }
    await wait(500);
    await p.mouse(q.x + 0.5, q.y + 0.5, q.height * 0.5);
    await wait(200);
    const aim = await p.ask("__jeu.aim.plant && { x: __jeu.aim.plant.x, y: __jeu.aim.plant.y, label: __jeu.aim.plant.label }");
    check(`the mouse on a ${what} aims at it`, aim?.x === q.x && aim?.y === q.y, { aim, wanted: [q.x, q.y, q.label] });
    await p.shot(`aim-${what}`);
    const had = [await p.have(gives), await p.have(other)];
    await p.page.mouse.down();
    for (let i = 0; i < 100 && await p.ask(`!!__iso.land().plantAt(${q.x}, ${q.y})`); i++) await wait(100);
    await p.page.mouse.up();
    const now = [await p.have(gives), await p.have(other)];
    check(`a ${what} gives ${gives}, no ${other}`, now[0] > had[0] && now[1] === had[1], { had, now });
    await wait(1500);
    await p.shot(`${what}-taken`);
  }
} catch (e) {
  check("the trial ends", false, (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();
console.log(bad ? `${bad} RATE` : "TOUT EST BON");
Deno.exit(bad ? 1 : 0);
