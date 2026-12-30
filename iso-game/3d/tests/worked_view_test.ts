/** The worked buildings through all their states, without a browser: every fill and variant, split as the game draws them at work. */
import { assert, assertEquals } from "@std/assert";
import { movingOf } from "../../../libs/engine/generator/voxelBuilding/kits/village/hameau.ts";
import { footprintSize, placeable, variantOf } from "../../../iso-game/3d/placeable.ts";

const WORKED = ["mine_fer", "mine_cuivre", "mine_charbon", "poste_pierres", "bas_fourneau", "bas_fourneau_cuivre", "four_briques", "puits_petrole", "raffinerie", "four_chaux", "four_alliages", "serre_cristaux", "aimanterie", "atelier_dynamos", "fabrique_batteries", "chantier_traverses", "moulin_vapeur", "atelier_locomotives", "wagonnerie", "atelier_coques", "champ_solaire", "usine_carburant",
  "fonderie_vapeur", "scierie_vapeur", "tuyauterie", "taillerie_engrenages", "atelier_machines", "trefilerie", "usine_circuits", "plasturgie",
  "gare", "port", "caravanserail", "base_robots", "centre_calcul", "atelier_moteurs", "conserverie", "ferblanterie", "laboratoire_radio", "studio", "bureau_depeches", "lamperie", "fromagerie", "verger", "cartographe", "boussolier", "poulieur", "caisserie", "fabrique_encre", "conserverie_gres", "usine_rations", "aeroport"];

Deno.test("worked buildings: every fill and variant draws its moving parts, inside its cells", () => {
  for (const id of WORKED) {
    const { w, h } = footprintSize(id);
    for (const fill of [0, 25, 50, 100]) {
      for (let seed = 1; seed <= 6; seed++) {
        const mesh = placeable(id, { x: 0, y: 0, r: 0, seed, fill, split: true }), what = `${id} seed ${seed} fill ${fill}`;
        const movers = movingOf(id, variantOf(seed, id))!.parts, turning = movers.filter((m) => m.speed);
        assertEquals(mesh.moving?.length, movers.length, what);
        for (const part of mesh.moving!) assert(part.index.length > 0, `${what}: an empty moving part`);
        assert(turning.length || id === "four_briques", `${what}: nothing moves`);
        for (let i = 0; i < mesh.positions.length; i += 3) {
          const x = mesh.positions[i], z = mesh.positions[i + 2];
          assert(x >= -0.501 && x <= w - 0.499 && z >= -0.501 && z <= h - 0.499, `${what}: out of its cells at ${x}, ${z}`);
        }
      }
    }
  }
});
