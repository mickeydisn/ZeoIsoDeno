/**
 * Runs every browser trial, three at a time (each has its own browser), and prints one line each, then a summary.
 * It starts the light server (`serveur.ts`) itself and stops it at the end (only its own process).
 *
 *   deno run -A --no-lock apps/game-3d/essai/all.ts [port] [shots folder]
 *
 * Exit code 0 when every trial is green. The shots go to the folder given (default: a temp folder).
 */
import { fromFileUrl } from "jsr:@std/path@1";

const port = Deno.args[0] ?? "8199";
const out = Deno.args[1] ?? Deno.makeTempDirSync({ prefix: "zeoiso-essai-" });
const here = fromFileUrl(new URL(".", import.meta.url)); // .../apps/game-3d/essai/
const root = fromFileUrl(new URL("../../../", import.meta.url)).replace(/[\\/]$/, "");

/** The trials to run: a name and the arguments after the script name. */
const TRIALS: [string, string[]][] = [
  ["menus titre", ["menus.ts", port, out, "titre"]],
  ["menus pause", ["menus.ts", port, out, "pause"]],
  ["menus recherche", ["menus.ts", port, out, "recherche"]],
  ["menus reglages", ["menus.ts", port, out, "reglages"]],
  ["menus direct", ["menus.ts", port, out, "direct"]],
  ["gestes", ["gestes.ts", port, out]],
  ["jouer", ["jouer.ts", port, out]],
  // construire.ts is left out: its paths and citizens part is out of date (gestes.ts covers paths, the replay test covers citizens)
  ["collisions", ["collisions.ts", port, out]],
];

// the server, as a child process of this script
const server = new Deno.Command(Deno.execPath(), {
  args: ["run", "-A", "--no-lock", "--config", `${root}/deno.json`, `${here}serveur.ts`, root, port],
  stdout: "piped",
  stderr: "null",
}).spawn();
const reader = server.stdout.pipeThrough(new TextDecoderStream()).getReader();
let ready = false;
while (!ready) {
  const { value, done } = await reader.read();
  if (done) break;
  ready = value.includes("PRET");
}
if (!ready) {
  console.log("the server did not start");
  Deno.exit(1);
}
reader.cancel().catch(() => {});

const results: string[][] = TRIALS.map(() => []);
const AT_ONCE = 3;
let next = 0;
const runner = async () => {
  while (next < TRIALS.length) {
    const lines = results[next], [name, args] = TRIALS[next++];
    const t0 = Date.now();
    const r = await new Deno.Command(Deno.execPath(), { args: ["run", "-A", "--no-lock", `${here}${args[0]}`, ...args.slice(1)], stdout: "piped", stderr: "piped" }).output();
    const text = new TextDecoder().decode(r.stdout);
    const rates = text.split("\n").filter((l) => l.startsWith("RATE") || l.includes("ERREUR PAGE") || l.includes("ECHEC"));
    const ok = r.success && rates.length === 0;
    lines.push(`${ok ? "OK  " : "RATE"} ${name} (${Math.round((Date.now() - t0) / 1000)} s)`);
    for (const l of rates) lines.push(`       ${l.slice(0, 160)}`);
    if (!r.success && rates.length === 0) lines.push(`       ${new TextDecoder().decode(r.stderr).split("\n")[0].slice(0, 160)}`);
  }
};
try {
  await Promise.all(Array.from({ length: AT_ONCE }, runner));
} finally {
  server.kill(); // our own server only
}
const lines = results.flat();
console.log(lines.join("\n"));
const bad = lines.filter((l) => l.startsWith("RATE")).length;
console.log(bad ? `${bad} trial(s) failed` : "ALL TRIALS GREEN");
Deno.exitCode = bad ? 1 : 0;
