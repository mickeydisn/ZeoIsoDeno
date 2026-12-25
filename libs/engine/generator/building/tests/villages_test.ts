/**
 * The buildings of the neighbour villages (`neighbours[].buildings` of iso-config/game-rules): their configs
 * exist, one trading house, small footprints, no overlap, a way to walk to the trading house, pictures known.
 */
import { assert, assertEquals } from "@std/assert";
import { assetLabelsOf, itemAsset } from "../../../asset/assetLabel.ts";
import type { NeighbourDef } from "../../../game/worldTypes.ts";
import { reachable, type SiteTile } from "../../map/villageSite.ts";
import { normalizeConfig } from "../config/normalize.ts";
import { villageLayout } from "../villageLayout.ts";
import { BUILDINGS, readConf } from "./buildings.ts";

/** Widest trading house, house and village, in tiles. */
const TRADE = 14, HOUSE = 6, VILLAGE = 32;
/** Free tiles between two buildings, at least. */
const GAP = 2;

const villages = Object.values(readConf("game-rules")).flatMap((r) => (r as { neighbours?: NeighbourDef[] }).neighbours ?? []);
const labels = new Set(Object.values(readConf("asset-manager")).flatMap((c) => assetLabelsOf(c)));
const span = (v: number[]) => Math.max(...v) - Math.min(...v) + 1;

Deno.test("villages: every neighbour has its buildings, small, apart, with known pictures", () => {
  assert(villages.length);
  for (const v of villages) {
    const specs = v.buildings ?? [];
    assertEquals(specs.filter((b) => b.role === "trade").length, 1, `${v.id}: one trading house`);
    const tiles: SiteTile[] = [];
    specs.forEach((spec, part) => {
      const who = `${v.id}: ${spec.config} ${spec.seed}`;
      const cfg = BUILDINGS[spec.config];
      assert(cfg, `${who}: no such building config`);
      assert(!spec.size || cfg.sizes?.some((s) => s.name === spec.size), `${who}: no size ${spec.size}`);
      const layout = villageLayout(normalizeConfig(structuredClone(cfg)), spec);
      assert(layout.some((t) => t.solid === "house"), `${who}: no house`);
      const max = spec.role === "trade" ? TRADE : HOUSE;
      assert(span(layout.map((t) => t.x)) <= max && span(layout.map((t) => t.y)) <= max, `${who}: wider than ${max}`);
      for (const t of layout) {
        for (const i of t.items) assert(labels.has(itemAsset(i.key)), `${who}: unknown picture ${i.key}`);
        tiles.push({ ...t, x: t.x + spec.dx, y: t.y + spec.dy, part });
      }
    });
    for (const a of tiles) {
      const near = tiles.find((b) => b.part !== a.part && Math.abs(a.x - b.x) <= GAP && Math.abs(a.y - b.y) <= GAP);
      assert(!near, `${v.id}: ${specs[a.part].config} and ${specs[near?.part ?? 0].config} too close at ${a.x},${a.y}`);
    }
    assert(span(tiles.map((t) => t.x)) <= VILLAGE && span(tiles.map((t) => t.y)) <= VILLAGE, `${v.id}: village too wide`);
    assert(!tiles.some((t) => t.x === 0 && t.y === 0), `${v.id}: the centre is not free`);
    const walls = tiles.filter((t) => specs[t.part].role === "trade" && t.solid === "house");
    assert(reachable(tiles, walls), `${v.id}: no way to the trading house`);
  }
});
