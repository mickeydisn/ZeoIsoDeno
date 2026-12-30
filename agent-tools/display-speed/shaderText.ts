/**
 * The text of every shader of the effects, comments and spaces apart, hashed: proves a refactor changed nothing.
 * Command: deno run -A --no-lock --no-check agent-tools/display-speed/shaderText.ts
 * Output: a line for each export (name, length, hash); compare two runs with diff.
 */
const folder = new URL("../../iso-game/render/scene/effects/shaders/", import.meta.url);
const files = [...Deno.readDirSync(folder)].filter((f) => f.name.endsWith(".ts")).map((f) => f.name).sort();
for (const file of files) {
  for (const [name, v] of Object.entries(await import(new URL(file, folder).href)).sort()) {
    const t = typeof v === "function" ? v(13) : v;
    const s = (typeof t === "string" ? t : JSON.stringify(t)).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").replace(/\s+/g, " ").trim();
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)));
    console.log(file, name, s.length, [...hash.slice(0, 6)].join("."));
  }
}
