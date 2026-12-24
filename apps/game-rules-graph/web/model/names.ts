/** The analyzer speaks in rules ids; the panel shows the French names of the data. Pure. */
import type { Graph } from "./graph.ts";

const TYPES = "item|recipe|build|unlock|objective|order|age|planet";

export function frenchMessage(g: Graph, message: string): string {
  const name = (type: string | undefined, key: string): string | undefined => {
    const n = type
      ? g.byId.get(`${type}:${key}`)
      : ["item", "build", "unlock", "recipe", "objective", "order", "planet"].map((t) => g.byId.get(`${t}:${key}`)).find((x) => x);
    if (!n || n.label === key) return undefined;
    // objectives and orders are named by their sentence: the id stays, to find them
    return n.type === "objective" || n.type === "order" ? `« ${n.label} » (${key})` : `« ${n.label} »`;
  };
  return message
    // item "plank"
    .replace(new RegExp(`\\b(${TYPES}) "([\\w*]+)"`, "g"), (all, type, key) => name(type, key) ? `${type} ${name(type, key)}` : all)
    // item:plank
    .replace(new RegExp(`\\b(${TYPES}):(\\w+)`, "g"), (all, type, key) => name(type, key) ? `${type} ${name(type, key)}` : all)
    // item plank: ...
    .replace(new RegExp(`\\b(${TYPES}) (\\w+)(?=:)`, "g"), (all, type, key) => name(type, key) ? `${type} ${name(type, key)}` : all)
    .replace(/"(\w+)"/g, (all, key) => name(undefined, key) ?? all);
}
