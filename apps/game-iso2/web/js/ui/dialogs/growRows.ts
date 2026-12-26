/// <reference lib="dom" />
/**
 * One row for each work part of a composed building: its picture, its people, its switch and place in line, then its
 * recipes and a line for each thing it makes (recipeLine.ts).
 */
import { isOff } from "@iso-engine/game/conf.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { picture } from "../icons.ts";
import type { GrowView } from "./growView.ts";
import { columns, partBody, type PartModel, partModel } from "./recipeLine.ts";
import { canStop, crew, priorityButton, runSwitch } from "./workControls.ts";

function partRow(v: GrowView, m: PartModel): HTMLElement {
  const { q, def } = m, id = q.part!.kind, off = isOff(q);
  const act = (a: Parameters<GrowView["on"]["act"]>[0]) => v.on.act(a);
  const extra = [...beastRows(v.s, v.rules, q, act), ...buildingExtras(v.s, v.rules, q, act).filter((e) => !e.classList.contains("bx-level") && !e.dataset.change)];
  const kind = v.g.kinds.find((k) => k.id === id), name = kind?.name ?? def.name;
  return h("div", { class: `i2-grow-part${off ? " off" : ""}`, dataset: { part: String(q.id), kind: id } },
    h("div", { class: `i2-grow-row${v.picked === id ? " on" : ""}`, dataset: { kind: id } },
      h("div", { class: "i2-head" },
        picture(buildPicture(def, v.s.age)),
        h("div", { class: "i2-grow-name", title: kind?.text ?? name }, h("b", {}, name, q.part!.n > 1 ? h("em", {}, ` ×${q.part!.n}`) : null)),
        crew(v, q, (k) => ({ do: `crew:${k}` }), off),
        priorityButton(v, q),
        canStop(v, q) ? runSwitch(q, name) : null),
      ...partBody(v, m),
      ...(extra.length ? [h("div", { class: "iso-skin i2-grow-extra" }, ...extra)] : [])));
}

/** The rows of these parts, in the same columns. */
export function partRows(v: GrowView, parts: GrowView["parts"]): HTMLElement[] {
  if (!parts.length) return [];
  const models = parts.map((q) => partModel(v, q));
  return [columns(models, models.map((m) => partRow(v, m)))];
}
