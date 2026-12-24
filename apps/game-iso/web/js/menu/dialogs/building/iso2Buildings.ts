/**
 * The buildings of Iso game 2 as a list to pick from (their pictures are its sheets `Single_<id>`): decor in this
 * game, four turns, one click to place, the Remove tool to take a whole one away.
 */
import { ASSET_CONFIG_URL, ASSET_DIRECTORY_PATH } from "@iso-engine/config/paths.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { msgToWorker } from "@iso-game/protocol/index.ts";
import type { ScreenMessageHandler } from "@iso-web/js/screen/index.ts";
import { dialogs } from "../../dialog.ts";

interface Iso2Building {
  label: string;
  name: string;
  age: number;
  w: number;
  h: number;
  src: string;
  cw: number;
  ch: number;
}

let handler: ScreenMessageHandler;
let chosen: Iso2Building | null = null;
let turn = 0;
let known: Promise<Iso2Building[]> | null = null;

export const initIso2Buildings = (h: ScreenMessageHandler) => void (handler = h);

async function fetchList(): Promise<Iso2Building[]> {
  const response = await fetch(ASSET_CONFIG_URL);
  if (!response.ok) throw new Error(`status ${response.status}`);
  const groups = await response.json() as TypeAssetGroupConfig[];
  return groups.flatMap((g) => {
    const image = g.images.find((i) => i.label.startsWith("bld_") && i.footprint && i.anchor);
    if (!g.group.startsWith("Single_") || !image) return [];
    const words = image.label.slice(4).replaceAll("_", " ");
    const [w, h] = image.footprint!;
    return [{ label: image.label, name: words[0].toUpperCase() + words.slice(1), age: Number(/Age(\d+)/.exec(g.mgroup)?.[1] ?? 0), w, h, src: `/${ASSET_DIRECTORY_PATH.replace(/\/$/, "")}/${g.src}`, cw: g.imgWidth ?? 192, ch: g.imgHeight ?? 224 }];
  }).sort((a, b) => a.age - b.age || a.name.localeCompare(b.name));
}

export const iso2ChosenText = () => chosen ? `${chosen.name} (${chosen.w}×${chosen.h}) · turn ${turn + 1}` : "None";

const refresh = () => {
  const chip = document.getElementById("iso2-building-name");
  if (chip) chip.textContent = iso2ChosenText();
};

/** Tells the worker what is in hand, and takes the placing tool. */
export async function sendIso2Building(): Promise<void> {
  refresh();
  if (!chosen) return;
  await handler.sendMessageWithResponse(msgToWorker.setIso2Building({ label: chosen.label, w: chosen.w, h: chosen.h, turn }));
}

export function turnIso2Building(): void {
  if (!chosen) return;
  // a footprint that is not square only makes half turns
  turn = (turn + (chosen.w === chosen.h ? 1 : 2)) % 4;
  void sendIso2Building();
}

/** The front picture (the last column) of the building, cut from its sheet by the browser. */
function thumbnail(b: Iso2Building, seen: IntersectionObserver): HTMLElement {
  const box = document.createElement("span");
  const k = 56 / b.cw;
  box.style.cssText = `flex:none;width:56px;height:${Math.round(b.ch * k)}px;background-repeat:no-repeat;background-size:${56 * 4}px auto;background-position:-${56 * 3}px 0;`;
  box.dataset.src = b.src;
  seen.observe(box);
  return box;
}

export async function openIso2Buildings(): Promise<void> {
  const { body } = dialogs.setPanel("Iso game 2 buildings");
  dialogs.open();
  let list: Iso2Building[];
  try {
    list = await (known ??= fetchList());
  } catch (e) {
    known = null;
    body.textContent = `The list could not be read: ${(e as Error).message}`;
    return;
  }
  // a sheet is fetched only when its row comes into view
  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      (target as HTMLElement).style.backgroundImage = `url("${(target as HTMLElement).dataset.src}")`;
      seen.unobserve(target);
    }
  }, { root: body });
  const rows: HTMLElement[] = [];
  let age = -1;
  for (const b of list) {
    if (b.age !== age) {
      age = b.age;
      const head = document.createElement("div");
      head.className = "dlg-label";
      head.textContent = `Age ${age}`;
      rows.push(head);
    }
    const row = document.createElement("button");
    row.type = "button";
    row.dataset.iso2 = b.label;
    row.style.cssText = "flex:none;display:flex;align-items:center;gap:12px;padding:2px 10px;border:2px solid transparent;border-radius:.6rem;background:#333;color:#fff;font:inherit;text-align:left;cursor:pointer;";
    const name = document.createElement("span");
    name.textContent = b.name;
    name.style.flex = "1";
    const size = document.createElement("span");
    size.textContent = `${b.w}×${b.h}`;
    size.style.opacity = ".7";
    row.append(thumbnail(b, seen), name, size);
    if (b.label === chosen?.label) row.style.borderColor = "#6c9";
    row.addEventListener("click", () => {
      chosen = b;
      turn = 0;
      void sendIso2Building();
      dialogs.close();
    });
    rows.push(row);
  }
  body.replaceChildren(...rows);
}
