/** Ce que contient un gisement de chaque minerai, avec le vrai calcul de la carte. */
import { compileDeposits, depositAmount, depositAt } from "../../../libs/engine/generator/map/terrain/deposits.ts";
const ROOT = new URL("../../../", import.meta.url).pathname;
export function patches(deposits?: any): Record<string, { start: number; near: number }> {
  const items = JSON.parse(Deno.readTextFileSync(`${ROOT}iso-config/generator-map/bois-vallee/items.json`)), out: any = {};
  if (deposits) items.deposits = deposits;
  for (const k of items.deposits.kinds) {
    const c = compileDeposits({ ...items, deposits: { ...items.deposits, kinds: [{ ...k, chance: 1 }] } }, [k.b[0]], "vallee495")!, at = () => 0;
    const sum = (p: any) => {
      let n = 0;
      const r = Math.ceil(p.r * 1.6);
      for (let y = Math.floor(p.y) - r; y <= p.y + r; y++) for (let x = Math.floor(p.x) - r; x <= p.x + r; x++) n += depositAmount(c, x, y, 0, at);
      return n;
    };
    for (let y = -500; y <= 500; y += 40) for (let x = -500; x <= 500; x += 40) depositAt(c, x, y, 0, at);
    const near = [...c.patches.values()].filter((p) => p && Math.hypot(p.x, p.y) < 400).map(sum).sort((a, b) => a - b);
    out[k.ore.replace("vox_ore_", "")] = { start: sum(items.deposits.start.find((s: any) => s.ore === k.ore)), near: near[near.length >> 1] };
  }
  return out;
}
