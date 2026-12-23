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
  // a tree and a rock two tiles apart at most: each gives its own
  const pair = await p.ask(`(() => { const l = __iso.land(), o = __iso.scene.walk.pos; let best = null, d = 1e9;
    for (let x = -45; x <= 45; x++) for (let y = -45; y <= 45; y++) { const a = l.plantAt(Math.floor(o.x) + x, Math.floor(o.y) + y); if (!a || !/tree_(oak|default|detailed|fat|simple|broad)/.test(a.label)) continue;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const b = l.plantAt(a.x + i, a.y + j); if (b && b.sheet === "VoxRock" && !/ore/.test(b.label) && Math.hypot(x, y) < d) d = Math.hypot(x, y), best = { tree: a, rock: b }; } } return best; })()`);
  if (pair) {
    check("walks there", await p.walkTo((pair.tree.x + pair.rock.x) / 2 + 0.5, (pair.tree.y + pair.rock.y) / 2 + 0.5, 1.6), pair);
    await wait(500);
    for (const what of ["rock", "tree"]) {
      const q = pair[what];
      await p.mouse(q.x + 0.5, q.y + 0.5, q.height * 0.5);
      await wait(200);
      check(`the mouse on the ${what} aims at it`, await p.ask("__jeu.aim.plant?.label") === q.label, { aimed: await p.ask("__jeu.aim.plant?.label"), wanted: q.label });
      await p.shot(`aim-${what}`);
    }
    const wood = await p.have("wood"), stone = await p.have("stone");
    await p.page.mouse.down();
    for (let i = 0; i < 80 && await p.ask(`!!__iso.land().plantAt(${pair.tree.x}, ${pair.tree.y})`); i++) await wait(100);
    await p.page.mouse.up();
    check("the tree gives wood, no stone", await p.have("wood") > wood && await p.have("stone") === stone, { wood: await p.have("wood"), stone: await p.have("stone") });
    await wait(1500);
    await p.shot("stump");
  } else check("a tree beside a rock", false);
} catch (e) {
  check("the trial ends", false, (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();
console.log(bad ? `${bad} RATE` : "TOUT EST BON");
Deno.exit(bad ? 1 : 0);
