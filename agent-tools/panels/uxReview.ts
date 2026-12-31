/**
 * The hand-written UI/UX review, shown on top of the audit page and on each card. Written once, not by the tool:
 * without ux-review.json the page is the automatic audit alone.
 * Command: imported by report.ts. Output: HTML text.
 */
import { HERE, type Panel } from "./catalog.ts";

interface Finding {
  title: string;
  level: "fort" | "moyen" | "petit";
  effort: "petit" | "moyen" | "grand";
  see: string;
  player: string;
  change: string;
  panels: string[];
  shot?: string;
}
interface Review {
  date: string;
  verdict: string[];
  strengths: string[];
  screens: { file: string; title: string; marks: { x: number; y: number; text: string }[] }[];
  findings: Finding[];
  moves: { what: string; now: string; to: string; why: string }[];
  layout: { zone: string; area: string; now: string; next: string }[];
  words: { now: string; next: string; why: string }[];
  steps: { title: string; items: string[] }[];
  limits: string[];
  notes: Record<string, { do: string; read: string; change?: string }>;
}

const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const LEVEL = { fort: "Gêne forte", moyen: "Gêne moyenne", petit: "Finition" };

export const readReview = (): Promise<Review | null> => Deno.readTextFile(`${HERE}ux-review.json`).then(JSON.parse, () => null);

/** What the review says of one panel, on its card. */
export function uxNote(r: Review | null, id: string): string {
  const n = r?.notes[id];
  if (!n) return "";
  const linked = r!.findings.flatMap((f, i) => f.panels.includes(id) ? [`<a href="#ux-${i + 1}">${i + 1}</a>`] : []);
  return `<div class="ux"><b class="do">${esc(n.do)}</b> ${esc(n.read)}${n.change ? `<br><b>À changer :</b> ${esc(n.change)}` : ""}${linked.length ? `<br><small>Constats ${linked.join(", ")}</small>` : ""}</div>`;
}

export async function uxSection(r: Review | null, panels: Panel[]): Promise<string> {
  if (!r) return "";
  const has = (f: string) => Deno.stat(`${HERE}out/${f}`).then(() => true, () => false);
  const name = (id: string) => `<a href="#p-${id}">${esc(panels.find((p) => p.id === id)?.name ?? id)}</a>`;
  const list = (items: string[]) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const table = (heads: string[], rows: string[][]) => `<div class="scroll"><table class="ux-table"><tr>${heads.map((x) => `<th>${x}</th>`).join("")}</tr>${rows.map((x) => `<tr>${x.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div>`;
  const screens: string[] = [];
  for (const s of r.screens) {
    if (!await has(s.file)) continue;
    screens.push(`<figure class="marked"><h4>${esc(s.title)}</h4><div class="pic"><a href="${s.file}" target="_blank"><img src="${s.file}" alt="${esc(s.title)}"></a>${s.marks.map((m, i) => `<i style="left:${m.x}%;top:${m.y}%">${i + 1}</i>`).join("")}</div><ol>${s.marks.map((m) => `<li>${esc(m.text)}</li>`).join("")}</ol></figure>`);
  }
  const findings: string[] = [];
  for (const [i, f] of r.findings.entries()) {
    const pic = f.shot && await has(f.shot) ? `<a class="proof" href="${f.shot}" target="_blank"><img loading="lazy" src="${f.shot}" alt=""></a>` : "";
    findings.push(`<article class="finding" id="ux-${i + 1}"><h4>${i + 1}. ${esc(f.title)}</h4><p class="tags"><span class="lv ${f.level}">${LEVEL[f.level]}</span> <span>Travail ${f.effort}</span></p><div class="split"><div><p><b>Ce qu'on voit.</b> ${esc(f.see)}</p><p><b>Pour le joueur.</b> ${esc(f.player)}</p><p><b>Proposition.</b> ${esc(f.change)}</p><p><small>${f.panels.map(name).join(", ")}</small></p></div>${pic}</div></article>`);
  }
  const plan = (key: "now" | "next") => `<div class="plan">${r.layout.map((z) => z[key] ? `<div style="grid-area:${z.area}"><b>${esc(z.zone)}</b>${esc(z[key])}</div>` : "").join("")}</div>`;
  return `<section id="ux"><h2>Avis UI/UX <small>écrit une fois à la main, le ${esc(r.date)}</small></h2>
${r.verdict.map((x) => `<p class="lead">${esc(x)}</p>`).join("")}
<h3>Ce qui marche, à garder</h3>${list(r.strengths)}
<h3>L'écran annoté</h3>${screens.join("")}
<h3>Les constats, du plus gênant au plus léger</h3>${findings.join("")}
<h3>Ce qui n'est pas à sa place</h3>${table(["Quoi", "Aujourd'hui", "Proposé", "Pourquoi"], r.moves.map((m) => [m.what, m.now, m.to, m.why]))}
<h3>L'écran de jeu, avant et après</h3><div class="plans"><figure><figcaption>Aujourd'hui</figcaption>${plan("now")}</figure><figure><figcaption>Proposé</figcaption>${plan("next")}</figure></div>
<h3>Les mots</h3>${table(["Aujourd'hui", "Proposé", "Pourquoi"], r.words.map((w) => [w.now, w.next, w.why]))}
<h3>Ordre de travail conseillé</h3><ol class="steps">${r.steps.map((s) => `<li><b>${esc(s.title)}</b>${list(s.items)}</li>`).join("")}</ol>
<h3>Limites de cet avis</h3>${list(r.limits)}
</section>`;
}
