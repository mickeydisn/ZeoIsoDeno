/**
 * The dialogs of the screen and the town window, made once and wired to the actions (actions.ts).
 */
import { stockOf } from "@iso-engine/game/roads/roads.ts";
import type { PinnedGoal } from "../../../../../libs/web/gameUi/windows/pinned.ts";
import { installMover } from "../../../../../libs/web/gameUi/windows/moveGoods.ts";
import { guardClicks } from "../../../../../libs/web/gameUi/kit/secondClick.ts";
import { listen } from "../../../../../libs/web/gameUi/events.ts";
import type { HudActions } from "./actions.ts";
import { TownWindow } from "./town/townWindow.ts";
import { BagDialog } from "./bag/bagDialog.ts";
import { BuildingDialog } from "./building/buildingDialog.ts";
import { GrowDialog } from "./quarter/growDialog.ts";
import { OutpostDialog } from "./outpost/outpostDialog.ts";
import { ChoiceWindow } from "./story/choiceWindow.ts";
import { MonoWindow } from "./trains/trainsWindow.ts";

export function makeDialogs(s: HudActions, pinned: PinnedGoal) {
  const { frames, rules, say, on } = s;
  const look = (x: number, y: number) => s.shell.look?.(x, y);
  const bag = new BagDialog(frames, rules, say, on, () => s.building.id ?? s.grow.id);
  const building = new BuildingDialog(frames, rules, say, on);
  building.onBuilt = (id) => s.openDepot(id);
  building.openTown = () => s.openTown("apercu");
  const grow = new GrowDialog(frames, rules, say, on);
  grow.look = look;
  grow.openTrains = (at) => s.openTrains(at);
  const choices = new ChoiceWindow(frames, rules, (a) => on.act(a));
  const trains = new MonoWindow(frames, rules, on, () => grow.station, look);
  const outpost = new OutpostDialog(frames, rules, say, on);
  outpost.station = () => grow.station;
  outpost.look = look;
  outpost.openTrains = (at) => s.openTrains(at);
  const town = new TownWindow({
    say,
    fixer: on,
    act: (a) => on.act(a),
    pin: (item, name) => pinned.pin(item, name, stockOf(s.state!, rules, item)),
    open: (what) => (what === "bag" ? s.togglePanel() : s.toggleJournal()),
    others: () => s.townOthers(),
    send: (ids) => s.sendPeople(ids),
    close: () => void frames.close("city"),
  });
  // the small panel of a limit leaves before its window
  frames.escapes.push(() => {
    if (!frames.root.querySelector(".bw-pop")) return false;
    for (const dialog of [building, grow, outpost]) dialog.shutPop();
    return true;
  });
  guardClicks(".hud, .kn-place");
  installMover(frames.root, { state: () => s.state, rules, on, escapes: frames.escapes, open: (d) => d === "building" ? building.id : grow.id });
  listen("zeoiso-outpost", (id) => s.openOutpost(id, true));
  listen("zeoiso-choice", (build) => choices.open(build));
  listen("zeoiso-summary", () => s.openTown("apercu"));
  listen("zeoiso-monument", (build) => s.openMonument(build));
  listen("zeoiso-building", (id) => s.openDepot(id));
  listen("zeoiso-book", () => s.showJournal("trouvailles"));
  return { bag, building, grow, choices, trains, outpost, town };
}
