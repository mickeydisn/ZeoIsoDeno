/**
 * The shared pieces of every report page: style, page, tables, tiles, bars, a small Markdown reader, and `publish`.
 * Command: imported by the report scripts. Output: `publish` writes one page in agent-tools/notebook/ and renews its index.
 */
import { build } from "./build.ts";

export const esc = (s: unknown): string => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
export const n0 = (n: number): string => Math.round(n).toLocaleString("fr-FR");
export const n1 = (n: number): string => (Math.round(10 * n) / 10).toLocaleString("fr-FR");

/** Columns whose cells are numbers are set to the right. */
export function table(tetes: string[], lignes: (string | number)[][], brut = false): string {
  const chiffre = tetes.map((_, i) => lignes.length > 0 && lignes.every((l) => typeof l[i] === "number" || /^[−+]?[\d\s\u202f,.]+( %| min)?$|^–$|^$/.test(String(l[i]))));
  const cell = (x: string | number, i: number, t = "td") => `<${t}${chiffre[i] ? ' class="n"' : ""}>${typeof x === "number" ? n0(x) : brut || t === "th" ? x : esc(x)}</${t}>`;
  return `<div class="tw"><table><thead><tr>${tetes.map((x, i) => cell(x, i, "th")).join("")}</tr></thead><tbody>${lignes.map((l) => `<tr>${l.map((x, i) => cell(x, i)).join("")}</tr>`).join("")}</tbody></table></div>`;
}
export const fold = (titre: string, corps: string): string => `<details><summary>${titre}</summary>${corps}</details>`;

/** One list of bars, one hue: name, bar, share. */
export function bars(titre: string, lignes: [string, number][], note = ""): string {
  const max = Math.max(...lignes.map(([, n]) => n), 1e-9);
  return `<figure class="bl"><figcaption>${titre}${note ? `<small>${note}</small>` : ""}</figcaption>${lignes.map(([nom, n]) => `<div class="b" title="${esc(nom)} : ${n1(n)} %"><span>${esc(nom)}</span><i><b style="width:${(100 * n / max).toFixed(1)}%"></b></i><em>${n0(n)} %</em></div>`).join("")}</figure>`;
}

/** Before / after, two bars a line on one scale. */
export function pairs(titre: string, lignes: [string, number, number][], unite: string, noms = ["Avant", "Après"]): string {
  const max = Math.max(...lignes.flatMap(([, a, b]) => [a, b]), 1e-9), w = (n: number) => `${(100 * n / max).toFixed(1)}%`;
  return `<figure class="pr"><figcaption>${titre}</figcaption><p class="lg"><span><i class="a"></i>${noms[0]}</span><span><i class="z"></i>${noms[1]}</span></p>${lignes.map(([nom, a, b]) => `<div class="p" title="${esc(nom)} : ${n1(a)} ${unite}, puis ${n1(b)} ${unite}"><span>${esc(nom)}</span><div><i class="a" style="width:${w(a)}"></i><em>${n0(a)}</em></div><div><i class="z" style="width:${w(b)}"></i><em>${n0(b)}</em></div></div>`).join("")}</figure>`;
}
export const tiles = (l: [string, string, string][]): string => `<div class="tu">${l.map(([t, v, s]) => `<div><small>${t}</small><strong>${v}</strong><span>${s}</span></div>`).join("")}</div>`;

/** The frame of what an AI wrote, apart from what a script worked out; also in the audit of the panels. */
export const AI_CSS = `.ai{border:2px solid #8b5cf6;background:rgba(139,92,246,.09);border-radius:10px;padding:0 16px 12px;margin:24px 0}.ai h2:first-of-type{border:0;margin-top:12px;padding-top:0}.ai-tag{margin:0 -16px 8px;padding:6px 16px;background:#6d3fd4;color:#fff;border-radius:7px 7px 0 0;font-size:13px;font-weight:600}`;
export const aiFrame = (body: string): string => `<section class="ai"><p class="ai-tag">Analyse de l’IA : écrite à part, pas calculée par le script</p>${body}</section>`;
/** The `--notes` file of a report, in its frame; nothing without a file. */
export const analysis = async (notes?: string): Promise<string> => notes ? aiFrame(markdown(await Deno.readTextFile(notes))) : "";

const CSS = `
:root{color-scheme:light;--fond:#f7f7f5;--carte:#fff;--encre:#191919;--gris:#5f5f5f;--trait:#e2e2de;--s1:#257de0;--s2:#f47230;--doux:#eef4fc}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--fond:#111;--carte:#191919;--encre:#efefef;--gris:#a5a5a5;--trait:#333;--s1:#338ced;--s2:#e76624;--doux:#1b2736}}
*{box-sizing:border-box}body{margin:0;background:var(--fond);color:var(--encre);font:16px/1.55 system-ui,sans-serif}main{max-width:1040px;margin:auto;padding:32px 16px 80px}
h1{font-size:30px;line-height:1.2;margin:0 0 8px}h2{font-size:22px;margin:48px 0 8px;padding-top:16px;border-top:1px solid var(--trait)}h3{font-size:17px;margin:24px 0 6px}p{max-width:75ch}li{max-width:75ch;margin:4px 0}
nav{display:flex;flex-wrap:wrap;gap:6px 16px;margin:16px 0;font-size:14px}a{color:var(--s1)}small{color:var(--gris)}
.tu{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:20px 0}.tu div{background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:14px}.tu strong{display:block;font-size:26px;line-height:1.3}.tu span{font-size:14px;color:var(--gris)}.tu small{font-size:14px}
.tw{overflow-x:auto;margin:12px 0;background:var(--carte);border:1px solid var(--trait);border-radius:8px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:7px 10px;text-align:left;vertical-align:top;border-bottom:1px solid var(--trait)}th{color:var(--gris);font-weight:600}tr:last-child td{border:0}.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
figure{margin:0;background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:14px}figcaption{font-weight:600;margin-bottom:8px}figcaption small{display:block;font-weight:400}
.gr{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin:12px 0}
.b{display:grid;grid-template-columns:42% 1fr 44px;gap:8px;align-items:center;font-size:14px;padding:2px 0}.b i{height:12px}.b b{display:block;height:12px;background:var(--s1);border-radius:0 4px 4px 0;min-width:2px}.b em,.p em{font-style:normal;font-variant-numeric:tabular-nums}.b em{text-align:right}
.pr{margin:12px 0}.lg{display:flex;gap:16px;font-size:14px;margin:0 0 8px}.lg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px}.a{background:var(--s2)}.z{background:var(--s1)}
.p{display:grid;grid-template-columns:150px 1fr;column-gap:10px;font-size:14px;padding:5px 0}.p>span{grid-row:1/3;align-self:center}.p div{display:flex;align-items:center;gap:6px;height:16px;padding-right:56px}.p div i{height:11px;border-radius:0 4px 4px 0;min-width:2px;flex:none}.p em{font-size:12px}
.b:hover,.p:hover{background:var(--doux)}
.o{font-size:12px;border:1px solid var(--trait);border-radius:4px;padding:0 5px;color:var(--gris);white-space:nowrap}.m{border-style:solid}.c{border-style:dashed}.s{border-style:dotted;border-width:2px}
details{margin:12px 0}summary{cursor:pointer;color:var(--s1);padding:6px 0}
h2:first-of-type{margin-top:24px}img{max-width:100%;height:auto;border-radius:6px}code{font:.88em ui-monospace,Menlo,monospace;overflow-wrap:anywhere}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}article{background:var(--carte);border:1px solid var(--trait);border-radius:8px;padding:14px 16px}article h3{margin:0 0 4px}article p{margin:4px 0}
main:has(.list){max-width:none}.list{border:1px solid var(--trait);border-radius:8px;overflow:hidden;margin:12px 0}.list article{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 24px;border:0;border-radius:0;border-bottom:1px solid var(--trait)}.list article:last-child{border-bottom:0}.list details{margin:0}.side{display:flex;flex-direction:column;align-items:flex-end;gap:2px}
button{font:inherit;font-size:14px;color:var(--encre);background:var(--carte);border:1px solid var(--trait);border-radius:6px;padding:5px 10px;cursor:pointer}button:hover{border-color:var(--s1)}`;

export const html = (title: string, body: string): string => `<!DOCTYPE html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}\n${AI_CSS}</style></head><body><main>${body}</main></body></html>\n`;

const inline = (s: string): string =>
  esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');

/** The Markdown an agent writes for the words of a report: titles, paragraphs, lists, tables, bold, code, links, pictures. */
export function markdown(text: string): string {
  const out: string[] = [], lines = text.split("\n");
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));
  const item = /^\s*(-|\d+\.)\s+/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], title = line.match(/^(#{1,4})\s+(.*)/);
    if (!line.trim()) continue;
    if (title) out.push(`<h${title[1].length}>${inline(title[2])}</h${title[1].length}>`);
    else if (line.startsWith("|")) {
      const rows: string[] = [];
      while (lines[i]?.startsWith("|")) rows.push(lines[i++]);
      i--;
      const [top, ...rest] = rows.filter((r) => !/^[|\s:-]+$/.test(r)).map(cells);
      out.push(table(top, rest, true));
    } else if (item.test(line)) {
      const list: string[] = [], tag = /^\s*-/.test(line) ? "ul" : "ol";
      // an item goes on over the indented lines below it
      for (; i < lines.length && (item.test(lines[i]) || /^\s+\S/.test(lines[i])); i++) {
        if (item.test(lines[i])) list.push(lines[i].replace(item, ""));
        else list[list.length - 1] += ` ${lines[i].trim()}`;
      }
      i--;
      const first = tag === "ol" ? ` start="${parseInt(line, 10)}"` : "";
      out.push(`<${tag}${first}>${list.map((x) => `<li>${inline(x)}</li>`).join("")}</${tag}>`);
    } else {
      const words = [line];
      while (lines[i + 1]?.trim() && !/^(#|\|)/.test(lines[i + 1]) && !item.test(lines[i + 1])) words.push(lines[++i]);
      out.push(`<p>${inline(words.join(" "))}</p>`);
    }
  }
  return out.join("\n");
}

/** Writes a page of the notebook (`file` from notebook/, "rounds/x.html") and renews the index. */
export async function publish(file: string, title: string, body: string): Promise<string> {
  const url = new URL(file, import.meta.url);
  await Deno.mkdir(new URL("./", url), { recursive: true });
  await Deno.writeTextFile(url, html(title, body));
  await build();
  const path = decodeURIComponent(url.pathname);
  console.log(path);
  return path;
}
