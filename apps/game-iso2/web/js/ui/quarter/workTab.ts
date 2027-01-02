/// <reference lib="dom" />
/** A single workshop, post or relay: its people and its switch, then a line for each thing it makes. */
import { wantedOf } from "@iso-engine/game/conf.ts";
import { grow, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { statusLine } from "../../../../../../libs/web/gameUi/windows/machine.ts";
import { crewClick } from "./growOrder.ts";
import { columns, partBody, partModel } from "./recipeLine.ts";
import type { Win } from "../parts/win.ts";
import { canStop, crew, priorityButton, runSwitch } from "./workControls.ts";

export function workTab(v: Win, lines: HTMLElement[] = []): HTMLElement[] {
  const { s, rules, p, def } = v, m = partModel(v, p), wanted = wantedOf(def, p);
  const people = crew(v, p, (k) => ({ crew: String(crewClick(wanted, k)) }));
  return [
    // a shop says what it gives, or why it is closed
    ...(def.shop ? [statusLine(s, rules, v.say, p)] : []),
    columns([m], [row(people, grow(), priorityButton(v, p, true), canStop(v, p) ? runSwitch(p, def.name) : null), ...partBody(v, m)]),
    ...lines,
  ];
}
