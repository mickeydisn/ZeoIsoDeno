/// <reference lib="dom" />
/** A single workshop, post or relay: its people and its switch, then a line for each thing it makes. */
import { h } from "../../../../../../libs/web/dom.ts";
import { statusLine } from "../../../../../../libs/web/gameUi/machine.ts";
import { crewClick } from "./growOrder.ts";
import { wantedOf } from "@iso-engine/game/conf.ts";
import { columns, partBody, partModel } from "./recipeLine.ts";
import type { Win } from "./win.ts";
import { canStop, crew, priorityButton, runSwitch } from "./workControls.ts";

export function workTab(v: Win, lines: HTMLElement[] = []): HTMLElement[] {
  const { s, rules, p, def } = v, m = partModel(v, p), wanted = wantedOf(def, p);
  const people = crew(v, p, (k) => ({ crew: String(crewClick(wanted, k)) }));
  const head = [people, h("span", { class: "i2-gap" }), priorityButton(v, p), canStop(v, p) ? runSwitch(p, def.name) : null];
  return [
    // a shop says what it gives, or why it is closed
    ...(def.shop ? [h("div", { class: "iso-skin i2-building" }, statusLine(s, rules, v.say, p))] : []),
    columns([m], [h("div", { class: "i2-head" }, ...head), ...partBody(v, m)]),
    ...(lines.length ? [h("div", { class: "iso-skin i2-building" }, ...lines)] : []),
  ];
}
