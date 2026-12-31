/// <reference lib="dom" />
/**
 * One row for each work part of a composed building: its picture, its people, its switch and place in line, then its
 * recipes and a line for each thing it makes (recipeLine.ts).
 */
import { isOff } from "@iso-engine/game/conf.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { grow, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { GrowView } from "./growView.ts";
import { columns, partBody, type PartModel, partModel } from "./recipeLine.ts";
import { stoppedWhy } from "./headLine.ts";
import { canStop, crew, priorityButton, runSwitch } from "./workControls.ts";

function partRow(v: GrowView, m: PartModel): HTMLElement {
  const { q, def } = m, id = q.part!.kind, off = isOff(q);
  const act = (a: Parameters<GrowView["on"]["act"]>[0]) => v.on.act(a);
  const kind = v.g.kinds.find((k) => k.id === id), name = kind?.name ?? def.name;
  return h("div", { class: `bw-part${off ? " off" : ""}`, dataset: { part: String(q.id), kind: id } },
    h("div", { class: `bw-row ui-well ui-stack${v.picked === id ? " on" : ""}`, dataset: { kind: id } },
      row(
        picture(buildPicture(def, v.s.age)),
        grow(h("b", { title: kind?.text ?? name }, name, q.part!.n > 1 ? h("em", { class: "gold" }, ` ×${q.part!.n}`) : null)),
        crew(v, q, (k) => ({ do: `crew:${k}` }), off),
        priorityButton(v, q),
        canStop(v, q) ? runSwitch(q, name) : null),
      ...partBody(v, m),
      ...beastRows(v.s, v.rules, q, act),
      ...buildingExtras(v.s, v.rules, q, act)));
}

/** The rows of these parts, in the same columns, the stopped ones first. */
export function partRows(v: GrowView, parts: GrowView["parts"]): HTMLElement[] {
  if (!parts.length) return [];
  const stopped = (m: PartModel) => Number(!isOff(m.q) && !!stoppedWhy(m));
  const models = parts.map((q) => partModel(v, q)).toSorted((a, b) => stopped(b) - stopped(a));
  return [columns(models, models.map((m) => partRow(v, m)))];
}
