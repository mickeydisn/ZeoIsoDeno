// How long the slow shaders (ground, walls) take to compile, without the game (short: `lourd.sh feuille`).
// deno run -A --config deno.json shader.ts <folder of chargement.ts (prog*.vert / .frag)> [save]
// "save" keeps the injected blocks of today (base-*.glsl). Later runs compile the game's program as it was, then with
// the blocks of the current groundFx.ts put in their place. Prints: ms, longest frame meanwhile, ms of a second link.
import { launch } from "./lib.ts";
import { addGrain } from "../../../iso-game/3d/groundFx.ts";
import { addWallTexture } from "../../../iso-game/3d/wallFx.ts";

const [dir, mode] = Deno.args;

/** The blocks that the ground and the walls inject, by the include they stand next to. */
function blocks(): Record<string, string> {
  const u = { uGrain: { value: 0 }, uGrainScale: { value: 1 }, uTiles: { value: 1 }, uTime: { value: 0 } };
  const found: Record<string, string> = {};
  for (const [who, add] of [["ground", (m: any) => addGrain(m, u)], ["walls", (m: any) => addWallTexture(m)]] as const) {
    const mat: any = {};
    add(mat);
    const parts = ["common", "color_fragment", "normal_fragment_maps"];
    const shader = { uniforms: {}, vertexShader: "", fragmentShader: parts.map((p) => `#include <${p}>`).join("\u0001") };
    mat.onBeforeCompile(shader);
    const out = shader.fragmentShader.split("\u0001");
    parts.forEach((p, i) => found[`${who}-${p}`] = out[i].replace(`#include <${p}>`, ""));
  }
  return found;
}

const now = blocks();
if (mode === "save") {
  for (const [k, v] of Object.entries(now)) Deno.writeTextFileSync(`${dir}/base-${k}.glsl`, v);
  console.log("saved", Object.entries(now).map(([k, v]) => `${k} ${v.length}`).join(", "));
  Deno.exit(0);
}

const programs: [string, string, string][] = [];
for (let i = 0; i < 4; i++) {
  let v: string, f: string;
  try {
    v = Deno.readTextFileSync(`${dir}/prog${i}.vert`), f = Deno.readTextFileSync(`${dir}/prog${i}.frag`);
  } catch {
    continue;
  }
  const who = f.includes("gLand") ? "ground" : f.includes("wCrack") ? "walls" : "";
  if (!who) continue;
  let fresh = f;
  for (const [k, text] of Object.entries(now)) {
    if (!k.startsWith(who)) continue;
    const old = Deno.readTextFileSync(`${dir}/base-${k}.glsl`);
    if (!fresh.includes(old)) console.log("block not found", k, "in prog" + i);
    fresh = fresh.replace(old, () => text);
  }
  programs.push([`prog${i} before`, v, f]);
  if (fresh !== f) programs.push([`prog${i} after`, v, fresh]);
}

const b = await launch();
try {
  const p = await b.newPage();
  for (const [name, v, f] of programs.filter(([n]) => n.includes(Deno.env.get("ONLY") ?? ""))) {
    const r = await p.evaluate(async (v: string, f: string) => {
      const gl = document.createElement("canvas").getContext("webgl2")!;
      const ext = gl.getExtension("KHR_parallel_shader_compile");
      const make = () => {
        const pr = gl.createProgram()!;
        for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
          const s = gl.createShader(type)!;
          gl.shaderSource(s, src);
          gl.compileShader(s);
          gl.attachShader(pr, s);
        }
        gl.linkProgram(pr);
        return pr;
      };
      let gap = 0, last = performance.now();
      const t = last;
      const pr = make();
      while (ext && !gl.getProgramParameter(pr, ext.COMPLETION_STATUS_KHR)) {
        await new Promise(requestAnimationFrame);
        const n = performance.now();
        gap = Math.max(gap, n - last);
        last = n;
      }
      const ok = gl.getProgramParameter(pr, gl.LINK_STATUS), ms = performance.now() - t;
      const t2 = performance.now();
      gl.getProgramParameter(make(), gl.LINK_STATUS);
      return `${ok ? "" : "FAILED " + gl.getProgramInfoLog(pr)?.slice(0, 600)} ${Math.round(ms)} ms, frame ${Math.round(gap)} ms, again ${Math.round(performance.now() - t2)} ms, parallel ${!!ext}`;
    }, v, f);
    console.log(name.padEnd(14), f.length + v.length, r);
  }
} finally {
  await b.close();
}
