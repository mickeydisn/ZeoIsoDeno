/** The age part of the proposal tab: the city cards, the flows table and the inline diagram of the cities. Pure. */
import type { CityRow, NetResult } from "../model/network.ts";
import { BIOMES } from "../model/cities.ts";
import { quarterName } from "../model/network.ts";
import { esc, fmt, htmlTable } from "./html.ts";

const pct = (x: number) => `${fmt(x * 100, 0)} %`;

/** The city cards of an age: biome, persons against the cap, what it makes and imports, its quarters. */
export function cityCards(net: NetResult, cap: number, name: (id: string) => string): string {
  const cards = net.cities.map((c: CityRow) => {
    const quarters = c.quarters.length
      ? htmlTable(
          ["Quartier", "Type", "Postes", "Personnes", "Maisons"],
          c.quarters.map((q, i) => `<tr><td>${i + 1}</td><td>${esc(quarterName(q.kind))}</td><td>${fmt(q.workplaces, 0)}</td><td>${fmt(q.persons, 0)}</td><td>${fmt(q.homes, 0)}</td></tr>`),
        )
      : `<p class="empty">Aucun quartier : personne ne travaille ici.</p>`;
    const makes = c.makes.slice(0, 10).map((i) => esc(name(i))).join(", ") + (c.makes.length > 10 ? `, … (+${c.makes.length - 10})` : "");
    const imports = c.imports.slice(0, 8).map((i) => esc(name(i))).join(", ") + (c.imports.length > 8 ? `, … (+${c.imports.length - 8})` : "");
    const flag = c.overCap ? ` <strong class="warn">au-dessus du maximum de ${fmt(cap, 0)}</strong>` : "";
    const title = esc(c.label);
    const empty = c.occupancy < 0.1 && !c.extra ? `<p class="note">${esc(emptyReason(c, name))}</p>` : "";
    return `<article class="city${c.overCap ? " over" : ""}">
      <h4>${title}</h4>
      ${empty}
      <p>${fmt(c.persons, 0)} personnes sur ${fmt(cap, 0)} (${pct(c.occupancy)})${flag}. Carriers : ${fmt(c.carriers, 0)}. Bonus réseau : ${pct(c.networkBonus)}.</p>
      <p>Fait : ${makes || "rien"}.</p>
      <p>Importe : ${imports || "rien"}.</p>
      <p>Lits par niveau : ${c.bedsByTier.map((n, t) => `T${t + 1} ${fmt(n, 0)}`).join(", ")}. Postes à 50 % (hors tier) : ${fmt(c.gapJobs, 1)}. Postes vides : ${fmt(c.unfilledJobs, 1)}.</p>
      ${quarters}
    </article>`;
  });
  return `<div class="cities">${cards.join("")}</div>`;
}

/** Why a city of an open biome stays nearly empty: none of its raw goods is asked at this age. */
function emptyReason(c: CityRow, name: (id: string) => string): string {
  const biome = BIOMES[c.index]?.name ?? "";
  if (c.rawDemanded.length) return `Presque vide : ses biens (${c.rawDemanded.map(name).join(", ")}) sont demandés, mais ailleurs ou en petite quantité.`;
  const list = c.rawAll.map(name).join(", ");
  return `Presque vide : aucun bien de ${biome} (${list}) n'est demandé à cet âge. La nourriture et les biens du foyer se font avec d'autres biens.`;
}

/** The flows of an age: the biggest ones, with the links they need. */
export function flowsTable(net: NetResult, name: (id: string) => string, limit = 30): string {
  const rows = net.flows.slice(0, limit).map((f) => `<tr><td>${esc(name(f.item))}</td><td>Ville ${f.from + 1}</td><td>Ville ${f.to + 1}</td><td>${fmt(f.perMin, 2)}</td><td>${Number.isFinite(f.links) ? fmt(f.links, 0) : "pas de lien"}</td></tr>`);
  const link = net.link ? `${esc(net.link.name)} (${fmt(net.link.perMin, 0)} pièces par min)` : "aucun lien ouvert";
  const more = net.flows.length > limit ? `<p class="note">${fmt(net.flows.length - limit, 0)} flux de plus.</p>` : "";
  if (!rows.length) return `<p class="empty">Pas d'échange : une seule ville, ou rien à porter.</p>`;
  return `<p class="note">Lien retenu : ${link}. Une personne par lien, dans la ville qui envoie.</p>
    ${htmlTable(["Bien", "De", "Vers", "Pièces par min", "Liens"], rows)}${more}`;
}

/** An inline diagram: the cities of the age in a row, one arrow per flow (thickness with its size). */
export function diagram(net: NetResult): string {
  const n = net.cities.length;
  const w = Math.max(360, n * 150), h = 170;
  const x = (i: number) => 70 + i * ((w - 140) / Math.max(1, n - 1));
  const y = 80;
  const max = Math.max(1, ...net.flows.map((f) => f.perMin));
  const arrows = net.flows.slice(0, 12).map((f) => {
    const x1 = x(f.from), x2 = x(f.to), dir = x2 > x1 ? -1 : 1;
    const bend = 20 + 12 * Math.abs(f.to - f.from);
    const sw = (1 + 5 * Math.sqrt(f.perMin / max)).toFixed(2);
    return `<path d="M${x1} ${y - 26} Q${(x1 + x2) / 2} ${y - 26 - bend * dir * -1} ${x2} ${y - 26}" fill="none" stroke="#3aa7e8" stroke-width="${sw}" opacity="0.7"><title>${esc(f.item)}: ${fmt(f.perMin, 2)} par min</title></path>`;
  });
  const nodes = net.cities.map((c, i) => `<g><rect x="${x(i) - 52}" y="${y - 22}" width="104" height="58" rx="8" fill="${c.overCap ? "#f3c1b1" : "#e6eef7"}" stroke="#4a5b6e"/>
    <text x="${x(i)}" y="${y - 4}" text-anchor="middle" font-size="12">Ville ${i + 1}</text>
    <text x="${x(i)}" y="${y + 12}" text-anchor="middle" font-size="11">${esc(BIOMES[i]?.name ?? "")}</text>
    <text x="${x(i)}" y="${y + 28}" text-anchor="middle" font-size="11">${fmt(c.persons, 0)} pers.</text></g>`);
  return `<svg class="net" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Villes et échanges de l'âge">${arrows.join("")}${nodes.join("")}</svg>
    <p class="note">Épaisseur des flèches : taille du flux (12 plus gros). Rouge : ville au-dessus du maximum.</p>`;
}
