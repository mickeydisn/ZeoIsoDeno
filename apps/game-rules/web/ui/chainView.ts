/// <reference lib="dom" />
/**
 * La vue « chaîne de production » : trois colonnes de cartes (brut, transformé, final).
 * Au survol d'une carte, ce qui sert à la faire (amont) et ce qu'elle sert à faire (aval) s'allument.
 * Dessous : les rapports (« 1 atelier = 3 postes »), le porteur et le coût complet.
 */
import { h } from "../../../../libs/web/dom.ts";
import type { Ctx } from "./context.ts";
import { itemName, shownSources } from "./context.ts";
import { stackLine } from "./forms.ts";
import { iconImg } from "./itemIcons.ts";
import { fixed, num } from "./labels.ts";

/** Les objets d'amont et d'aval de `id`, en suivant les recettes et les ateliers. */
function related(ctx: Ctx, id: string): Set<string> {
  const edges: [string[], string[]][] = [];
  for (const r of ctx.rules.recipes) edges.push([r.in.map((s) => s.id), [r.out.id]]);
  for (const b of ctx.rules.builds) if (b.workshop) edges.push([b.workshop.in.map((s) => s.id), (b.workshop.out as { id: string }[]).map((s) => s.id)]);
  const out = new Set<string>([id]);
  for (const dir of [0, 1]) {
    const todo = [id];
    const seen = new Set<string>([id]);
    while (todo.length) {
      const cur = todo.pop()!;
      for (const e of edges) {
        if (!e[dir].includes(cur)) continue;
        for (const next of e[1 - dir]) if (!seen.has(next)) (seen.add(next), out.add(next), todo.push(next));
      }
    }
  }
  return out;
}

export function renderChain(ctx: Ctx, onItem: (id: string) => void): HTMLElement {
  const root = h("div", { class: "chain" });
  const cards = new Map<string, HTMLElement>();
  const cols = h("div", { class: "chain-cols" });
  const titles = { raw: ["Raw materials", "Taken from the world"], made: ["Processed", "Made from something else"], final: ["Final products", "Nothing uses them"] } as const;
  for (const level of ["raw", "made", "final"] as const) {
    const col = h("div", { class: "chain-col" }, h("h3", {}, titles[level][0]), h("p", { class: "hint" }, titles[level][1]));
    for (const it of ctx.chain.items.filter((i) => i.level === level)) {
      const card = h("div", { class: "chain-card", tabIndex: 0, dataset: { item: it.id } },
        h("div", { class: "card-head" }, iconImg(it.id, 32), h("b", {}, it.name)),
        ...shownSources(it.sources).slice(0, 4).map((s) => h("div", { class: "src" }, `↑ ${s.label}: ${num(s.perMin)}/min`)),
        ...it.uses.slice(0, 4).map((u) => h("div", { class: "use" }, `↓ ${u.label}${u.perMin ? `: ${num(u.perMin)}/min` : u.n ? `: ${u.n}` : ""}`)),
        !it.sources.length ? h("div", { class: "warn-line" }, "Nobody produces it") : null,
      );
      const light = (on: boolean) => {
        const set = on ? related(ctx, it.id) : null;
        for (const [id, el] of cards) el.classList.toggle("dim", !!set && !set.has(id));
      };
      card.addEventListener("mouseenter", () => light(true));
      card.addEventListener("mouseleave", () => light(false));
      card.addEventListener("focus", () => light(true));
      card.addEventListener("blur", () => light(false));
      card.addEventListener("click", () => onItem(it.id));
      cards.set(it.id, card);
      col.append(card);
    }
    cols.append(col);
  }
  root.append(cols);

  // rapports
  const rep = h("section", { class: "chain-block" }, h("h3", {}, "How many producers are needed"));
  if (!ctx.chain.ratios.length) rep.append(h("p", { class: "hint" }, "No workshop in the rules: nothing to compare."));
  for (const q of ctx.chain.ratios) {
    rep.append(h("p", { class: "ratio" },
      h("b", {}, q.workshopName), ": ", iconImg(q.item, 22), `${num(q.needPerMin)} ${itemName(ctx, q.item)}/min = `,
      h("b", {}, `${fixed(q.exact)} × ${q.supplier}`), ` (${num(q.supplierPerMin)}/min each) → needed: `, h("b", { class: q.fromPost && q.count > 4 ? "bad" : "" }, String(q.count))));
  }
  root.append(rep);

  // porteur
  const car = h("section", { class: "chain-block" }, h("h3", {}, "A carrier"),
    h("p", { class: "hint" }, `Carries ${ctx.rules.settings.carry} pieces and walks ${ctx.rules.settings.citizenSpeed} tiles per second. The farther the depot, the less it brings back.`));
  const t = h("table", { class: "rows small" }, h("thead", {}, h("tr", {}, h("th", {}, "Distance"), h("th", {}, "Pieces per minute"))));
  const tb = h("tbody", {});
  for (const r of ctx.chain.carrier) tb.append(h("tr", {}, h("td", {}, `${r.distance} tiles`), h("td", {}, String(r.perMin))));
  t.append(tb);
  car.append(t);
  root.append(car);

  // coût complet
  const cost = h("section", { class: "chain-block" }, h("h3", {}, "Full cost in raw materials"));
  const ct = h("table", { class: "rows small" }, h("thead", {}, h("tr", {}, h("th", {}, "What"), h("th", {}, "Written cost"), h("th", {}, "In raw materials"))));
  const cb = h("tbody", {});
  for (const [kind, list] of [["Building", ctx.chain.builds], ["Research", ctx.chain.unlocks]] as const) {
    for (const c of list) cb.append(h("tr", {}, h("td", {}, h("small", {}, `${kind} `), h("b", {}, c.name)), h("td", {}, stackLine(ctx, c.cost)), h("td", {}, stackLine(ctx, c.raw))));
  }
  ct.append(cb);
  cost.append(ct);
  root.append(cost);
  return root;
}
