/**
 * What the head menu means for the game: which tool is active and with which settings. The menu only says
 * "this was chosen" (`onSelect`) and "this setting has this value" (`onParam`); the worker is told here.
 */
import { msgToWorker } from "@iso-game/protocol/index.ts";
import type { MenuTab, ParamConfig, ParamEvent, SelectEvent, SubTool } from "../menu/head/types.ts";
import type { BrushMemory } from "./brushMemory.ts";

export type Post = (message: { action: string }) => void;

/** The brush size setting of a tab, and where it is (the tab's, or the chosen tool's). */
function sizeSetting(tab: MenuTab, sub: SubTool | null): { scope: string; param: ParamConfig } | null {
  const own = sub?.params?.find((p) => p.id === "brushSize");
  if (own) return { scope: sub!.id, param: own };
  const shared = tab.params?.find((p) => p.id === "brushSize");
  return shared ? { scope: "tab", param: shared } : null;
}

const hexToRgb = (hex: string) => (hex.match(/[0-9a-f]{2}/gi) ?? ["ff", "00", "00"]).map((c) => parseInt(c, 16));

export function toolController(post: Post, memory: BrushMemory, onToolChange: () => void = () => {}) {
  return {
    onSelect({ tab, sub, menu }: SelectEvent) {
      onToolChange(); // e.g. close the dialog
      post(msgToWorker.setActiveTool({ toolId: sub?.toolId ?? "" }));
      const size = sizeSetting(tab, sub);
      if (size) {
        const value = sub?.usesBrushSize ? memory.get(sub.id, "size") ?? Number(size.param.default ?? 1) : 1;
        menu.setParam(tab.id, size.scope, "brushSize", value);
        post(msgToWorker.setBrushSize({ size: value }));
      }
      const strength = sub?.params?.find((p) => p.id === "brushStrength");
      if (strength) {
        menu.setParam(tab.id, sub!.id, "brushStrength", memory.get(sub!.id, "strength") ?? Number(strength.default ?? 0.5));
      }
    },

    onParam({ sub, id, value }: ParamEvent) {
      if (id === "brushSize") {
        if (sub?.usesBrushSize) memory.set(sub.id, "size", Number(value));
        post(msgToWorker.setBrushSize({ size: Number(value) })); // ranges send a number
      } else if (id === "brushStrength") {
        if (sub) memory.set(sub.id, "strength", Number(value));
        post(msgToWorker.setBrushStrength({ strength: Number(value) }));
      } else if (id === "colorPicker") {
        const [r, g, b] = hexToRgb(String(value));
        post(msgToWorker.setColor({ r, g, b }));
      } else if (id === "growSize") {
        post(msgToWorker.setBuildingParams({ growLoop: Number(value) }));
      }
    },
  };
}
