/**
 * Page and worker draw loops on one screen with late calls, no browser: frozen, double and uneven pictures. About 10 s.
 * Command: deno run -A --no-lock --no-check agent-tools/display-speed/lateCalls.ts [older drawLoop.ts, its pace.ts beside it]
 * Output: a line for 60 and 120 Hz, for today's loop and for the older one when given.
 */
import { resolve, toFileUrl } from "jsr:@std/path@1";
import { DrawLoop } from "../../libs/engine/core/drawLoop.ts";
const loops: [string, typeof DrawLoop][] = [["now", DrawLoop]];
if (Deno.args[0]) loops.unshift(["before", (await import(toFileUrl(resolve(Deno.args[0])).href)).DrawLoop]);
for (const [name, Loop] of loops) for (const hz of [60, 120]) {
  let n = 0, frozen = 0, big = 0, worst = 0, gapBad = 0;
  for (let seed = 1; seed <= 12; seed++) {
    let now = 0, s = seed * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, T = 1000 / hz;
    const ev: [number, () => void][] = [], at = (t: number, f: () => void) => ev.push([t, f]);
    const clock = () => ({ now: () => now, later: (f: () => void, ms: number) => { let on = true; at(now + ms, () => on && f()); return () => { on = false; }; },
      screen: (f: (t?: number) => void) => { const v = (Math.floor(now / T + 1e-6) + 1) * T; at(v + rnd() * 2.5, () => f(v)); } });
    let pos = 0, last = 0, got = 0; const shown: [number, number][] = [];
    const page = new Loop(clock(), () => 0, (t: number) => { pos += (t - last) * .2016; last = t; const p = pos; at(now + 1 + rnd() * 4, () => { got = p; (worker as any).lead ? (worker as any).lead() : worker.wake(); }); });
    const worker: any = new Loop(clock(), () => 0, () => shown.push([Math.floor(now / T) + 1, got]));
    page.pace(60); at(3 + rnd() * 14, () => worker.pace(60));
    while (now < 10000) { let k = 0; ev.forEach((e, i) => { if (e[0] < ev[k][0]) k = i; }); const [t, f] = ev.splice(k, 1)[0]; now = t; f(); }
    shown.slice(60).forEach((x, i, a) => { if (!i) return; const d = x[1] - a[i - 1][1]; n++; if (d < .5) frozen++; if (d > 5) big++; worst = Math.max(worst, Math.abs(d - 3.36)); if (x[0] - a[i - 1][0] !== hz / 60) gapBad++; });
  }
  console.log(name, hz + " Hz : frozen", (100 * frozen / n).toFixed(1) + "%", "double", (100 * big / n).toFixed(1) + "%", "worst gap", worst.toFixed(2) + "px", "uneven time", (100 * gapBad / n).toFixed(1) + "%");
}
