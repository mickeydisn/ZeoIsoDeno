/// <reference lib="dom" />
/** "Game land": the land of a game, shown from its code (lands.ts) over the open config. Nothing is written. */
import { byId } from "../../../libs/web/dom.ts";
import { drawCode, readCode, rich } from "@iso-engine/generator/map/lands/lands.ts";
import { traitsOf } from "@iso-engine/generator/map/lands/traits.ts";
import type { MapApp } from "./app.ts";

export function bindGameLand(app: MapApp): void {
  const code = byId<HTMLInputElement>("landCode"), note = byId("landNote");
  const show = (land: string) => {
    app.land = land;
    code.value = land;
    note.textContent = !land ? "The config alone." : rich(land) ? traitsOf(land).map((t) => t.name).join(", ") : "An older land.";
    app.scheduleGen(0);
  };
  const typed = () => {
    const land = readCode(code.value);
    if (land) show(land);
    else note.textContent = "This is not a game code.";
  };
  byId("btnLand").addEventListener("click", typed);
  code.addEventListener("change", typed);
  byId("btnLandOther").addEventListener("click", () => show(drawCode("?", Math.random)));
  byId("btnLandOff").addEventListener("click", () => show(""));
  // a link can give the code: /generator-map/?land=V-4K7M2XA
  const asked = readCode(new URLSearchParams(location.search).get("land") ?? "");
  if (asked) show(asked);
}
