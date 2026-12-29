/// <reference lib="dom" />
/** The transporter of a mine or a harvest quarter (transport.ts): who, toward which reserve, how fast, what waits. */
import { transportOf } from "@iso-engine/game/transport.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { picture } from "../icons.ts";
import { card, cards, prices } from "./cards.ts";
import { closedWhy, type GrowView, man } from "./growView.ts";
import { line, note, square, squares, title } from "./squares.ts";

/** The pieces of this quarter that bring a transporter. */
const carterKinds = (v: GrowView): GrowKind[] => v.g.kinds.filter((k) => !!v.rules.builds.find((b) => b.id === k.gives?.work?.build)?.carry);

/** The tab is there once the age of the block is reached. */
export const hasTransport = (v: GrowView): boolean =>
  carterKinds(v).some((k) => v.rules.builds.find((b) => b.id === k.gives!.work!.build)!.age <= v.s.age);

/** The block to build, or the research that opens it. */
function offer(v: GrowView, k: GrowKind): HTMLElement {
  const at = v.room.kinds.find((x) => x.id === k.id)!, work = v.rules.builds.find((b) => b.id === k.gives!.work!.build)!;
  const why = at.locked ? closedWhy(v.rules, v.g, v.room, k.id) : v.blocked.get(k.id) ?? (at.can ? "" : closedWhy(v.rules, v.g, v.room, k.id) || "Plus de place");
  const shown = { name: k.name, picture: picture(buildPicture(work, v.s.age)), note: "Un transporteur, à pied deux fois plus vite", reason: why };
  if (at.locked) return card({ ...shown, locked: true, cls: "unsearched", data: { study: k.unlock!, kind: k.id } });
  return card({ ...shown, cost: prices(v.rules, k.cost, v.s, "Coût :"), disabled: !!why || v.starting, data: { do: `add:${k.id}`, kind: k.id } });
}

export function transportTab(v: GrowView): HTMLElement[] {
  const { seats, waiting } = transportOf(v.s, v.rules, v.p), kinds = carterKinds(v);
  const ordered = v.units.some((u) => kinds.some((k) => k.id === u.kind));
  const boxes = seats.map((c) =>
    h("div", { class: "i2-box", dataset: { carter: String(c.part.id) } },
      title("Transporteur", man(c.who ? "var(--i2-gold)" : null, c.who?.name ?? "Place libre")),
      line(c.who ? c.who.name : "Place libre", c.who ? "" : "Il faut un habitant sans travail"),
      line("Réserve", c.depot ? `${v.rules.builds.find((b) => b.id === c.depot!.build)!.name}, ${c.tiles} cases` : "Aucune : trace un chemin"),
      line("Vitesse", `×${Math.round(c.speed * 10) / 10} (bonus ×${c.bonus.speed})`),
      line("Charge", `${c.load} pièces (porteur ${c.base}${c.bonus.load === 1 ? "" : `, bonus ×${c.bonus.load}`})`)));
  const items = [...new Set(waiting.map((w) => w.item))];
  return [
    ...boxes,
    ...(seats.length ? [] : [note(ordered ? "Le bloc est en chantier." : "Personne ne transporte : les ouvriers portent eux-mêmes.")]),
    h("h3", {}, "À porter"),
    items.length ? squares(items.map((id) => {
      const n = waiting.filter((w) => w.item === id).reduce((a, w) => a + w.n, 0);
      return square({ id, n, title: `${nameOf(v.rules, id)} : ${n}` });
    })) : note("Rien n'attend."),
    ...(kinds.length ? [h("h3", {}, seats.length ? "Un transporteur de plus" : "À construire"), cards(kinds.map((k) => offer(v, k)))] : []),
  ];
}
