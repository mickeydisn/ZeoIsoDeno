/** The day and season, top right; a short banner when a new day starts. The time is remembered. */
import { el } from "../menu/head/dom.ts";
import { load, save } from "./storage.ts";

let shownDay: number | null = null;

export const savedTime = (): number => Number(load("time", 0)) || 0;

export function showDay(day: number, time: number, text: string): void {
  save("time", time);
  let label = document.getElementById("dayLabel");
  if (!label) {
    label = el("div", { id: "dayLabel" });
    document.body.appendChild(label);
  }
  label.textContent = text;
  if (shownDay !== null && day !== shownDay) {
    const banner = el("div", { class: "hud-banner", role: "status" }, `Un nouveau jour : ${text}`);
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 3500);
  }
  shownDay = day;
}
