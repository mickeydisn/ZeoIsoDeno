/**
 * The pieces of the report: page, tables, bar lists and before/after bars, in plain HTML with no library.
 * Imported by report.ts, report3.ts and the other parts of report/; prints nothing.
 */
export const ech = (s: unknown): string => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
export const n0 = (n: number): string => Math.round(n).toLocaleString("fr-FR");
export const n1 = (n: number): string => (Math.round(10 * n) / 10).toLocaleString("fr-FR");
export const signe = (n: number): string => `${n > 0 ? "+" : n < 0 ? "−" : ""}${n1(Math.abs(n))} %`;

/** Where a figure comes from: read in the games, worked out by a script, or supposed. */
export const M = '<span class="o m">mesuré</span>', C = '<span class="o c">calculé</span>', S = '<span class="o s">supposé</span>';

/** Columns whose cells are numbers are set to the right. */
export function table(tetes: string[], lignes: (string | number)[][], brut = false): string {
  const chiffre = tetes.map((_, i) => lignes.length > 0 && lignes.every((l) => typeof l[i] === "number" || /^[−+]?[\d\s\u202f,.]+( %| min)?$|^–$|^$/.test(String(l[i]))));
  const cell = (x: string | number, i: number, t = "td") => `<${t}${chiffre[i] ? ' class="n"' : ""}>${typeof x === "number" ? n0(x) : brut || t === "th" ? x : ech(x)}</${t}>`;
  return `<div class="tw"><table><thead><tr>${tetes.map((x, i) => cell(x, i, "th")).join("")}</tr></thead><tbody>${lignes.map((l) => `<tr>${l.map((x, i) => cell(x, i)).join("")}</tr>`).join("")}</tbody></table></div>`;
}
export const replie = (titre: string, corps: string): string => `<details><summary>${titre}</summary>${corps}</details>`;

/** One list of bars, one hue: name, bar, share. */
export function barres(titre: string, lignes: [string, number][], note = ""): string {
  const max = Math.max(...lignes.map(([, n]) => n), 1e-9);
  return `<figure class="bl"><figcaption>${titre}${note ? `<small>${note}</small>` : ""}</figcaption>${lignes.map(([nom, n]) => `<div class="b" title="${ech(nom)} : ${n1(n)} %"><span>${ech(nom)}</span><i><b style="width:${(100 * n / max).toFixed(1)}%"></b></i><em>${n0(n)} %</em></div>`).join("")}</figure>`;
}

/** Before / after, two bars a line on one scale. */
export function paires(titre: string, lignes: [string, number, number][], unite: string, noms = ["Avant", "Après"]): string {
  const max = Math.max(...lignes.flatMap(([, a, b]) => [a, b]), 1e-9), w = (n: number) => `${(100 * n / max).toFixed(1)}%`;
  return `<figure class="pr"><figcaption>${titre}</figcaption><p class="lg"><span><i class="a"></i>${noms[0]}</span><span><i class="z"></i>${noms[1]}</span></p>${lignes.map(([nom, a, b]) => `<div class="p" title="${ech(nom)} : ${n1(a)} ${unite}, puis ${n1(b)} ${unite}"><span>${ech(nom)}</span><div><i class="a" style="width:${w(a)}"></i><em>${n0(a)}</em></div><div><i class="z" style="width:${w(b)}"></i><em>${n0(b)}</em></div></div>`).join("")}</figure>`;
}
export const tuiles = (l: [string, string, string][]): string => `<div class="tu">${l.map(([t, v, s]) => `<div><small>${t}</small><strong>${v}</strong><span>${s}</span></div>`).join("")}</div>`;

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
details{margin:12px 0}summary{cursor:pointer;color:var(--s1);padding:6px 0}`;
export const page = (titre: string, corps: string): string => `<!DOCTYPE html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titre}</title><style>${CSS}</style></head><body><main>${corps}</main></body></html>\n`;
