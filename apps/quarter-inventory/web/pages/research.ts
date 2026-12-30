/** The researches of an age, as cards in the order of the story; a click lights what a card needs and what it opens. */
import { h } from "../../../../libs/web/dom.ts";
import type { Band, Growth, Guide, Research } from "./guide.ts";
import { icon } from "./icons.ts";
import { blockPic, buildPic } from "../blocks/pictures.ts";
import { ageColor, gainLine, itemPic, type Part, small } from "./ui.ts";
import { blockGains, growthGains, number, researchGains, TYPE_WORDS } from "./words.ts";

const cost = (g: Guide, list: readonly { id: string; n: number }[]) =>
  h("span", { class: "cost" }, ...list.map((s) => h("span", { dataset: { block: `obj:${s.id}` }, style: { "border-color": g.vials.has(s.id) ? ageColor(g.vials.get(s.id)!) : "var(--line)" }, title: `${s.n} ${g.item(s.id)}` }, itemPic(g, s.id), number(s.n))), list.length ? null : "offert");

/** The quarter a research goes into, or where else it counts. */
function place(r: Research): [icon: string, text: string] {
  if (r.founds) return [r.founds.type, TYPE_WORDS[r.founds.type]];
  const q = r.blocks[0]?.quarter;
  if (q) return [q.type, `${r.monument ? "À bâtir dans : " : ""}${q.name}`];
  return r.builds.length ? ["map", "Sur la carte"] : ["bonus", "Bonus pour tous"];
}

function card(g: Guide, r: Research): HTMLElement {
  const gains = researchGains(g, r), [sign, where] = place(r), wide = r.founds || r.monument, stage = r.u.stage && g.build(r.u.stage.build);
  const about = r.founds ? g.blocks.filter((b) => b.quarter === r.founds && b.kind && !b.kind.unlock && b.age === r.age) : [];
  const picture = r.blocks.length ? blockPic(g, r.blocks[0]) : r.founds ? buildPic(g, r.founds.def) : r.builds.length ? buildPic(g, r.builds[0]) : gains[0].items ? h("span", { class: "sign" }, itemPic(g, gains[0].items[0])) : h("span", { class: "sign" }, icon(gains[0].icon));
  const body: Part[] = r.monument
    ? [h("b", { class: "loud" }, r.monument.ageUp ? `Passe à l’âge ${r.monument.ageUp}` : "La fusée décolle d’ici"), small(`${r.monument.stages?.length ?? 1} étapes : ${(r.monument.stages ?? []).map((s) => s.name).join(", ")}`)]
    : r.founds
    ? [h("b", { class: "loud" }, `Nouveau quartier : ${gains[0].big} blocs à poser`), h("span", { class: "firsts" }, ...about.slice(0, 7).map((b) => h("span", { title: `${b.name} : ${blockGains(g, b).map((x) => `${x.big} ${x.text}`.trim()).join(", ")}` }, blockPic(g, b, "mini"))), about.length > 7 ? small(`+${about.length - 7}`) : null)]
    : [...gains.slice(0, 3).map((x) => gainLine(g, x, 5)), gains.length > 3 ? small(`+${gains.length - 3}`) : null];
  return h(
    "button",
    { type: "button", class: `card${wide ? " wide" : ""}${r.monument ? " next" : ""}${r.key ? " key" : ""}`, dataset: { id: r.u.id, needs: (r.u.needs ?? []).join(" ") }, style: { "--c": ageColor(r.founds?.age ?? r.blocks[0]?.quarter.age ?? r.age) }, title: r.u.text },
    h("span", { class: "card-top" }, h("b", {}, `${r.rank}. ${r.u.name}`), cost(g, r.u.cost)),
    stage ? h("i", { class: "wait" }, `${stage.name}, après l’étape ${r.u.stage!.n}`) : null,
    h("span", { class: "card-mid" }, picture, h("span", { class: "card-text" }, ...body)),
    h("span", { class: "card-foot" }, icon(sign), where),
  );
}

const growthCard = (g: Guide, x: Growth): HTMLElement =>
  h(
    "div",
    { class: "card grows", style: { "--c": ageColor(x.quarter.age) } },
    h("span", { class: "card-top" }, h("b", {}, `${x.quarter.name}, niveau ${x.level}`)),
    h("span", { class: "card-mid" }, buildPic(g, x.quarter.def), h("span", { class: "card-text" }, ...growthGains(x).map((y) => gainLine(g, y)), cost(g, x.cost))),
    h("span", { class: "card-foot" }, icon(x.quarter.type), TYPE_WORDS[x.quarter.type]),
  );

function bandTitle(g: Guide, b: Band, i: number): [string, string] {
  if (b.monument) return [`Pendant le chantier : ${b.monument.name}`, "Chaque étape finie en ouvre quelques-unes."];
  if (b.vial) return [`Avec la fiole : ${g.item(b.vial)}`, "Dès qu’on sait la fabriquer."];
  return ["Dès le début de l’âge", i ? "" : "Avec ce qu’on a déjà."];
}

/** Lines from what a card needs (blue) and to what it opens (orange), over the cards. */
function light(root: HTMLElement, svg: SVGSVGElement, id: string | null) {
  const NS = "http://www.w3.org/2000/svg", all = [...root.querySelectorAll<HTMLElement>(".card[data-id]")], at = new Map(all.map((c) => [c.dataset.id!, c]));
  const edges = all.flatMap((c) => c.dataset.needs!.split(" ").filter((n) => at.has(n)).map((n) => [n, c.dataset.id!])).filter(([a, b]) => a === id || b === id), on = new Set([id, ...edges.flat()]);
  for (const c of all) c.classList.toggle("off", !!id && !on.has(c.dataset.id!)), c.classList.toggle("hot", c.dataset.id === id), c.setAttribute("aria-pressed", String(c.dataset.id === id));
  svg.replaceChildren();
  const o = root.getBoundingClientRect(), make = (d: string, color: string, cls: string) => {
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", d), path.setAttribute("class", cls), path.style.setProperty("--l", color), svg.append(path);
  };
  svg.setAttribute("width", String(root.offsetWidth)), svg.setAttribute("height", String(root.offsetHeight));
  for (const [a, b] of edges) {
    const p = at.get(a)!.getBoundingClientRect(), q = at.get(b)!.getBoundingClientRect(), color = b === id ? "var(--in)" : "var(--out)";
    // from edge to edge: down or up when one card is above the other, else sideways
    const tall = q.top >= p.bottom || p.top >= q.bottom, px = p.left + p.width / 2 - o.left, py = p.top + p.height / 2 - o.top, qx = q.left + q.width / 2 - o.left, qy = q.top + q.height / 2 - o.top;
    const way = (tall ? Math.sign(qy - py) : Math.sign(qx - px)) || 1;
    const [x1, y1, x2, y2] = tall ? [px, py + way * p.height / 2, qx, qy - way * q.height / 2] : [px + way * p.width / 2, py, qx - way * q.width / 2, qy];
    const bend = way * Math.min(60, Math.max(6, (tall ? Math.abs(y2 - y1) : Math.abs(x2 - x1)) / 2));
    make(tall ? `M${x1},${y1}C${x1},${y1 + bend} ${x2},${y2 - bend} ${x2},${y2}` : `M${x1},${y1}C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`, color, "line");
    make(tall ? `M${x2},${y2}l-5,${-9 * way}h10z` : `M${x2},${y2}l${-9 * way},-5v10z`, color, "tip");
  }
}

export function researchView(g: Guide, age: number): HTMLElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), grows = g.growths.filter((x) => x.age === age);
  svg.setAttribute("class", "links"), svg.setAttribute("aria-hidden", "true");
  const band = (title: string, text: string, list: HTMLElement[]) => h("section", { class: "band" }, h("h3", {}, title, " ", small(text)), h("div", { class: "cards" }, ...list));
  const root = h(
    "div",
    { class: "order" },
    ...g.bands(age).map((b, i) => band(...bandTitle(g, b, i), b.list.map((r) => card(g, r)))),
    grows.length ? band("À tout moment : agrandir les quartiers", "Pas une recherche : on améliore le bâtiment central avec des matériaux.", grows.map((x) => growthCard(g, x))) : null,
    svg,
  );
  let pinned: string | null = null;
  root.addEventListener("click", (e) => {
    // an object of a price opens its sheet, the card stays as it was
    if ((e.target as Element).closest("[data-block]")) return;
    const id = (e.target as Element).closest<HTMLElement>(".card[data-id]")?.dataset.id ?? null;
    light(root, svg, pinned = id === pinned ? null : id);
  });
  new ResizeObserver(() => pinned && root.isConnected && light(root, svg, pinned)).observe(root);
  return root;
}
