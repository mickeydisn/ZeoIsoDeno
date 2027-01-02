/**
 * The page of what the player walks over in the quarters: every decor and every piece of 1x1, 1x2 and 2x2 (and the
 * squares), drawn from the pictures of the game, tile by tile "on passe" or "ça bloque".
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/pictures/walkable-decor/build.ts
 * Writes agent-tools/notebook/decor/walkable-decor.html. The rule itself: `pass` in libs/engine/generator/building/grow/quarters/<quarter>.json.
 */
import { AI_CSS, analysis } from "../../notebook/page.ts";
import { build } from "../../notebook/build.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { type BuildingFiles, readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { CORE_SIZES, coreOf, type SiteKind } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import type { GrowCell } from "@iso-engine/game/growing/types.ts";
import { REPO_ROOT } from "../../../libs/server/asset/assetConfigFiles.ts";
import { compose } from "../../../apps/game-iso2/tools/quarterThumbs.ts";

type State = "new" | "was" | "stop";
interface Card { group: string; id: string; age: number; w: number; d: number; cells: State[]; pic: string; quarters: Set<string> }

const GROUPS = ["Petits décors d'une case", "Plantes et arbres", "Lampes à cristal", "Décors de 2 à 4 cases", "Petites pièces de travail, non fermées", "Grandes places et patios", "Monuments du cœur du quartier"];
const SIZE = 104, cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const folder = (dir: string): Record<string, unknown> =>
  Object.fromEntries([...Deno.readDirSync(`${REPO_ROOT}/iso-config/${dir}`)].filter((e) => e.name.endsWith(".json"))
    .map((e) => [e.name.slice(0, -5), JSON.parse(Deno.readTextFileSync(`${REPO_ROOT}/iso-config/${dir}/${e.name}`))]));
const library = readLibrary({ graphs: folder("generator-building-graph"), kits: folder("asset-building-kit"), kits3d: folder("asset-voxel-building-kit"), buildings: folder("building-config") } as BuildingFiles);

/** Cut to what is seen and made smaller, as a data address. */
async function small(r: Raster, most: number): Promise<string> {
  let l = r.width, t = r.height, right = 0, b = 0;
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) if (r.data[(y * r.width + x) * 4 + 3] > 30) l = Math.min(l, x), right = Math.max(right, x), t = Math.min(t, y), b = Math.max(b, y);
  const w = right - l + 1, h = b - t + 1, k = Math.min(1, most / w, most / h), out = new Raster(Math.max(1, Math.floor(w * k)), Math.max(1, Math.floor(h * k)));
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const sum = [0, 0, 0, 0];
      let n = 0;
      for (let j = Math.floor(y / k); j < Math.min(h, Math.max(Math.floor(y / k) + 1, (y + 1) / k)); j++) {
        for (let i = Math.floor(x / k); i < Math.min(w, Math.max(Math.floor(x / k) + 1, (x + 1) / k)); i++, n++) {
          const at = ((t + j) * r.width + l + i) * 4, a = r.data[at + 3];
          for (let c = 0; c < 3; c++) sum[c] += r.data[at + c] * a;
          sum[3] += a;
        }
      }
      // few steps of colour: a page three times lighter
      if (sum[3]) out.data.set([sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], sum[3] / n].map((v, c) => c < 3 ? Math.round(v / 12) * 12 : Math.round(v / 51) * 51), (y * out.width + x) * 4);
    }
  }
  return `data:image/png;base64,${(await encodePng(out)).toBase64()}`;
}

const cards = new Map<string, Card>();
for (const [id, { family }] of Object.entries(QUARTERS)) {
  const cfg = normalizeConfig(structuredClone(library.configs[id])), defs = [...cfg.startTileOptions, ...cfg.listFaceKey];
  const kinds: Record<string, SiteKind> = { ...family.kinds }, courts = new Set(Object.values(family.courts));
  for (const layer of new Set(defs.map(tileLayer))) if (/^(plants\d|grove)$/.test(layer)) kinds[layer] = { age: Number(/\d/.exec(layer)?.[0] ?? 1), w: 1, d: 1, tall: 1, how: "thing", gives: "plant" };
  for (const [age, size] of Object.entries(CORE_SIZES)) kinds[coreOf(+age)] = { age: +age, ...size, tall: 1, gives: "core" };
  for (const [kind, k] of Object.entries(kinds)) {
    const large = k.w > 2 || k.d > 2;
    if (["slim", "hall", "side", "field"].includes(k.how ?? "") || (large && !["seats", "garden"].includes(k.gives))) continue;
    const name = new RegExp(`^${cap(kind)}(Lone\\d*|[ABC]\\d?)$`), names = defs.filter((t) => name.test(t.name!)).map((t) => t.name!);
    const group = kind === "crystal" ? 2 : k.gives === "plant" ? 1 : k.gives === "core" ? 6 : large || courts.has(kind) || kind.startsWith("patio") ? 5 : k.w * k.d === 1 ? 0 : /work|porters|place/.test(k.gives) ? 4 : 3;
    // a small thing is one card for each of its looks, a piece one card for all its tiles
    const looks = names.some((n) => /[ABC]\d?$/.test(n)) ? names.filter((n) => !/[1-9]$/.test(n)).map((n) => [n]) : [names];
    for (const list of looks) {
      const cells = list.map((n, i): GrowCell => { const at = Number(/Lone(\d+)$/.exec(n)?.[1] ?? 0); return [at % k.w, Math.floor(at / k.w), i, 0, 0]; });
      const tiles = layoutOf(cfg, list, cells);
      if (!tiles.length) continue;
      const key = tiles.map((t) => t.items.map((i) => `${i.key}@${t.x},${t.y}`)).join(), had = cards.get(key), quarter = id.replace("grow_", "");
      if (had) { had.quarters.add(quarter); continue; }
      const states = Array.from({ length: list.length > 1 ? k.w * k.d : 1 }, (_, i): State => { const t = tiles.find((t) => t.x === i % k.w && t.y === Math.floor(i / k.w)); return !t || t.walk ? "was" : t.pass ? "new" : "stop"; });
      cards.set(key, { group: GROUPS[group], id: list.length > 1 ? cap(kind) : list[0].replace("Lone", ""), age: k.age, w: list.length > 1 ? k.w : 1, d: list.length > 1 ? k.d : 1, cells: states, pic: await small(await compose(tiles, null), large ? SIZE * 1.7 : SIZE), quarters: new Set([quarter]) });
    }
  }
}

const all = [...cards.values()], has = (c: Card, s: State) => c.cells.includes(s);
const verdict = (c: Card) => !has(c, "stop") ? (has(c, "new") ? ["ok", "on passe"] : ["was", "on passait déjà"]) : has(c, "new") ? ["part", "on passe en partie"] : has(c, "was") ? ["part", "ça bloque au milieu"] : ["no", "ça bloque"];
/** The tiles as the picture shows them: the tile 0 at the bottom, x to the right, y to the left. */
const plan = (c: Card) => c.cells.length < 2 ? "" : `<svg viewBox="${-c.d - .2} ${-c.w - c.d - .2} ${c.w + c.d + .4} ${c.w + c.d + .4}" width="${large(c) ? 62 : 38}">${c.cells.map((s, i) => { const x = i % c.w, y = Math.floor(i / c.w), X = x - y, Y = -x - y; return `<path class="${s}" d="M${X} ${Y}l1-1-1-1-1 1z"/>`; }).join("")}</svg>`;
const large = (c: Card) => c.cells.length > 4;
const card = (c: Card) => { const [cls, text] = verdict(c); return `<figure class="${cls}${large(c) ? " large" : ""}"><div class="pic"><img src="${c.pic}" alt=""></div><b>${text}</b>${plan(c)}<figcaption>${c.id} · âge ${c.age} · ${c.w}×${c.d}<br>${c.quarters.size > 4 ? `${c.quarters.size} quartiers` : [...c.quarters].join(", ")}</figcaption></figure>`; };
const RANK = ["ok", "part", "no", "was"], count = (cls: string, of = all) => of.filter((c) => verdict(c)[0] === cls).length;
const cellsNew = all.reduce((n, c) => n + c.cells.filter((s) => s === "new").length, 0);
const html = `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Décors des quartiers : où l'on passe</title><style>
body{font:15px/1.45 system-ui,sans-serif;margin:0 auto;max-width:1240px;padding:24px 16px;background:#f5f2ea;color:#2b2a26}h1{font-size:26px;margin:0 0 6px}h2{font-size:19px;margin:32px 0 10px}p{max-width:70ch}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px}figure{margin:0;background:#fff;border-radius:8px;padding:8px;border-top:5px solid;text-align:center}figure.large{grid-column:span 2}
.pic{height:112px;display:flex;align-items:end;justify-content:center;background:#a9c08f;border-radius:5px;padding:4px;margin-bottom:6px}.large .pic{height:184px}img{max-width:100%;max-height:100%}
figcaption{font-size:12px;color:#5f5c54;overflow-wrap:anywhere}b{display:block}.ok{border-color:#2f8f4e}.ok b{color:#22703b}.part{border-color:#c98412}.part b{color:#8d5a05}.no{border-color:#bf3a2b}.no b{color:#a52c1f}.was{border-color:#9aa29a}.was b{color:#5d665d}
path{stroke:#fff;stroke-width:.08}path.new{fill:#2f8f4e}path.was{fill:#b9c4b9}path.stop{fill:#bf3a2b}.key i{display:inline-block;width:12px;height:12px;border-radius:2px;margin:0 5px 0 12px}</style>
<h1>Décors des quartiers : où l'on passe</h1>
<p>${all.length} dessins regardés. <b style="display:inline">${count("ok")} deviennent traversables</b>, ${count("part")} le sont en partie, ${count("no")} bloquent, ${count("was")} l'étaient déjà. Cela ne vaut que pour le joueur : les porteurs et les habitants gardent leurs chemins.</p>
<p class="key">Pour une pièce de plusieurs cases, le petit plan montre chaque case, dans le sens du dessin :<i style="background:#2f8f4e"></i>on passe maintenant<i style="background:#b9c4b9"></i>on passait déjà<i style="background:#bf3a2b"></i>ça bloque</p>
<p>« Celui-là, non » : donne le nom écrit sous l'image et le quartier.</p>
${GROUPS.map((g) => { const of = all.filter((c) => c.group === g).sort((a, b) => RANK.indexOf(verdict(a)[0]) - RANK.indexOf(verdict(b)[0]) || a.age - b.age); return `<h2>${g} (${of.length})</h2><div class="grid">${of.map(card).join("")}</div>`; }).join("\n")}
<style>${AI_CSS}</style>${await analysis(Deno.args.find((a) => a.startsWith("--notes="))?.slice(8))}
</html>\n`;
await Deno.writeTextFile(new URL("../../notebook/decor/walkable-decor.html", import.meta.url), html);
await build();
console.log(`${all.length} drawings: ${count("ok")} open, ${count("part")} in part, ${count("no")} stop, ${count("was")} open before; ${cellsNew} tiles opened; ${Math.round(html.length / 1000)} kB`);
for (const g of GROUPS) console.log(g, all.filter((c) => c.group === g).length, "ok", count("ok", all.filter((c) => c.group === g)));
console.log("stop:", all.filter((c) => verdict(c)[0] === "no").map((c) => `${[...c.quarters][0]}.${c.id}`).join(" "));
