/// <reference lib="dom" />
/** The last fold of « Bâtir ici », « Le quartier »: its families of trades, its zones on the map, its plans, its flag. */
import { counted } from "../../../../../../libs/engine/game/growing/free.ts";
import { followsGround } from "@iso-engine/game/quarters/heights.ts";
import { planLeft, plansOpen } from "@iso-engine/game/quarters/plans.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { apart, button, row, say, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import { foldBlock } from "./foldBlock.ts";
import type { GrowView } from "./growView.ts";
import { branches, zones } from "./quarterModel.ts";

function trades(v: GrowView): HTMLElement[] {
  const b = v.room.quarter ? branches(v) : null;
  if (!b) return [];
  const line = say([h("b", {}, `Métiers du quartier : ${[...b.tags, ...(b.free ? ["Libre"] : [])].join(", ")}`), h("small", {}, b.note)]);
  if (b.limit) line.title = b.limit;
  return [line];
}

function lands(v: GrowView): HTMLElement[] {
  const list = v.room.quarter ? zones(v) : [];
  return list.length ? [title("Zones sur la carte"), ...list.map((z) => {
    const line = row(h("i", { class: "ui-dot", style: { "--c": z.color } }), h("b", {}, z.name), h("small", {}, z.text));
    line.dataset.zone = z.kind;
    return line;
  })] : [];
}

/** Keeping the blocks of a quarter, giving them to another, and what is left to do. */
function plans(v: GrowView): HTMLElement[] {
  const { s, rules, p, g } = v;
  if (!v.room.quarter || !g.family || !plansOpen(s, rules)) return [];
  const mine = (s.plans ?? []).filter((x) => x.family === g.family);
  const name = (kind: string) => g.kinds.find((k) => k.id === kind)?.name ?? kind;
  const small = (text: string, key: string, press: () => void, off = false) => button({ text, mini: true, data: { plan: key }, off: off && "aucun bâtiment à garder", press });
  return [
    title(mine.length ? `Plans de quartier (${mine.length})` : "Plans de quartier"),
    small("Enregistrer ce quartier comme plan", "save", () => v.on.act({ type: "planSave", id: p.id, name: `${v.def.name} ${mine.length + 1}` }), !p.grow!.done.length && !v.units.length),
    ...mine.map((plan) => {
      const on = p.plan === plan.id, left = on ? planLeft(rules, p, plan) : [];
      const todo = [...new Set(left)].map((k) => `${name(k)}${left.filter((x) => x === k).length > 1 ? ` ×${left.filter((x) => x === k).length}` : ""}`);
      return say([h("b", { class: on ? "gold" : "" }, plan.name), h("small", {}, on ? todo.length ? `Reste à faire : ${todo.join(", ")}` : "Terminé" : `${plan.blocks.length} bâtiments`)], "", {
        actions: [
          on ? small("Retirer", `off:${plan.id}`, () => v.on.act({ type: "planUse", id: p.id, plan: null }))
            : small("Donner", `use:${plan.id}`, () => v.on.act({ type: "planUse", id: p.id, plan: plan.id })),
          small("Oublier", `drop:${plan.id}`, () => v.on.act({ type: "planDrop", plan: plan.id })),
        ],
      });
    }),
  ];
}

const small = (what: string, text: string, said: string) => button({ text, mini: true, title: said, data: { do: `flag:${what}` } });

/** Only the buildings that lay out their own streets heed a flag. */
const flagged = (v: GrowView, flag: GrowFlag | null): flag is GrowFlag => !!flag && !v.starting && followsGround(v.g.config) && counted(v.g, v.p.grow!.done) < v.g.max;

/** The flag of the quarter: to plant, to move or to take away. */
function flagRow(v: GrowView): HTMLElement {
  const up = v.p.grow!.flag;
  return apart(h("small", {}, up ? "Drapeau planté." : "Il grandit où le terrain est le meilleur."),
    row(small("put", up ? "Déplacer le drapeau" : "Planter un drapeau", "Choisir sur la carte de quel côté il grandit"), up ? small("off", "Retirer", "Retirer le drapeau") : null));
}

export function quarterFold(v: GrowView, flag: GrowFlag | null): HTMLElement[] {
  const heeds = flagged(v, flag), out: HTMLElement[] = [];
  // while a place is chosen on the map, only this line stays (buildings.css)
  if (heeds && flag.waiting === v.p.id) {
    const line = apart(h("b", {}, "Touche la carte : le quartier grandira plutôt de ce côté."), small("keep", "Annuler", "Ne rien changer"));
    line.setAttribute("role", "status");
    line.classList.add("bw-flag");
    out.push(line);
  } else if (heeds && v.p.grow!.flag) out.push(h("small", { class: "bw-planted" }, "Il grandit plutôt vers son drapeau."));
  const content = [...trades(v), ...lands(v), ...plans(v), ...(heeds && flag.waiting !== v.p.id ? [flagRow(v)] : [])];
  return [...out, ...(content.length ? foldBlock(v, "quarter", "Le quartier", content) : [])];
}
