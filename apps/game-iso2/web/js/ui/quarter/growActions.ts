/// <reference lib="dom" />
/** What the clicks of the window of a composed building ask of the game, and what its tab of trains asks of the page. */
import type { Placed } from "@iso-engine/game/types.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import type { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import type { GrowChoice } from "../../play/growing/growChoice.ts";
import type { StationPlace } from "../../play/things/stationPlace.ts";
import { buttonClick, type ClickHost } from "../parts/clicks.ts";
import { addUnit, dropUnit } from "./growOrder.ts";
import { monoSend } from "../trains/shared.ts";
import type { TrainsHost } from "./trainsTab.ts";

export interface GrowClick {
  host: ClickHost;
  p: Placed;
  on: HudHandlers;
  choice: GrowChoice | null;
  flag: GrowFlag | null;
}

/** "drawn": draw at once; "stale": the next drawing is not to be skipped. */
export function growClick({ host, p, on, choice, flag }: GrowClick, b: HTMLElement, e: MouseEvent): "drawn" | "stale" | null {
  const right = e.type === "contextmenu";
  if (right) e.preventDefault();
  const [what, arg] = b.dataset.do?.split(":") ?? [];
  if (buttonClick(host, p, b, e)) return "stale";
  if (!what || what === "fold" || right) return null;
  if (what === "flag") {
    if (flag) flag.send = (a) => void on.act(a);
    if (arg === "put") flag?.take(p.id);
    else if (arg === "keep") flag?.drop();
    else on.act({ type: "growFlag", id: p.id, at: null });
  } else if (what === "minus") choice?.less(arg);
  else if (what === "unpick") choice?.clear();
  else if (what === "undemolish") choice?.clear(), on.act({ type: "growRemove", id: p.id, units: [] });
  // only these change the order: any other button of the window has its own `press`
  else if (!["add", "less", "cancel"].includes(what)) return null;
  else {
    const units = p.grow!.order?.units ?? [];
    // a lot: several blocks in one gesture
    const more = Array.from({ length: Number(b.dataset.n ?? 1) }).reduce<typeof units>((list) => addUnit(list, arg), units);
    on.act({ type: "growOrder", id: p.id, units: what === "add" ? more : what === "less" ? dropUnit(units, Number(arg)) : [] });
  }
  return "drawn";
}

export function trainsHost(o: {
  station: StationPlace | null;
  on: HudHandlers;
  look: TrainsHost["look"];
  trains: TrainsHost["trains"];
  close(): void;
  /** The refusal in words, or "". */
  refused(no: string): void;
}): TrainsHost {
  return {
    send: (op) => {
      const no = monoSend(o.station, o.on, op);
      o.refused(no);
      return !no;
    },
    arm: (of, kind, two) => {
      o.close();
      o.station?.take(of, kind, two);
    },
    look: o.look,
    trains: o.trains,
  };
}
