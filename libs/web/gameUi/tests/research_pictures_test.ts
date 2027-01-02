import { assert, assertEquals } from "@std/assert";
import { assetSrcPath } from "@iso-engine/asset/sheetConfig.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { ASSET_IMG_ABS, readAssetConfFiles, REPO_ROOT } from "../../../server/asset/assetConfigFiles.ts";
import { readBuildings } from "../../../server/building/buildings.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { kindLayout } from "../pictures/growPictures.ts";
import { hasPicture } from "../../itemIcons.ts";
import { homeOf, isYard, pieceOf, quarterPieces, researchPiece, sameKind } from "../research/pieces.ts";
import { ABOUT, IN_WORLD, pieceBuild } from "../research/pictures.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

Deno.test("every piece shown has a picture: of the building it works as, else of its tiles in the kit", async () => {
  const groups = (await readAssetConfFiles()).map((f) => f.config);
  const sheets = new Map(groups.flatMap((g) => g.images.map((im) => [im.label, im.file ? `${g.src}/${im.file}` : g.src] as const)));
  const there = async (src: string) => !!await Deno.stat(src.startsWith("/") ? src : `${REPO_ROOT}/${assetSrcPath(src)}`).catch(() => null);
  const { configs } = await readBuildings();
  assert(ASSET_IMG_ABS && sheets.size > 0);
  const bare: string[] = [];
  const researched = rules.unlocks.flatMap((u) => {
    const home = homeOf(rules, u.id), kind = home?.build.grows!.kinds.find((k) => k.unlock === u.id);
    return kind && !u.effects.builds?.length && !u.effects.ores?.length && !hasPicture(u.id) ? [{ id: u.id, build: home!.build, kind, quarter: home!.quarter }] : [];
  });
  for (const p of [...quarterPieces(rules), ...researched]) {
    const b = pieceBuild(rules, p), model = b && modelOf(b, 0, b.age);
    if (!researched.some((r) => r.id === p.id) && b && (b.grows || hasPicture(`build_${b.id}`) || model && groups.some((g) => g.group === `Single_${model}`))) continue;
    // as the window draws it: every item of the unit found in a sheet that is there
    const keys = kindLayout(normalizeConfig(structuredClone(configs[p.build.grows!.config])), p.kind.target).flatMap((t) => t.items.map((i) => i.key.split("#")[0]));
    const found = keys.map((k) => sheets.get(k) ?? sheets.get(k.replace(/_(NE|NW|SE|SW)$/, "")));
    if (!found.some((src) => src) || !(await Promise.all(found.filter((src) => src !== undefined).map(there))).every(Boolean)) bare.push(`${p.id} ${p.kind.name}`);
  }
  assertEquals(bare, []);
});

Deno.test("a research that opens no building shows what it is about, never a bare sign", async () => {
  const labels = new Set((await readAssetConfFiles()).flatMap((f) => f.config.images.map((im) => im.label)));
  for (const u of rules.unlocks) {
    if (researchPiece(rules, u.id) || u.effects.builds?.length || u.effects.ores?.length || hasPicture(u.id)) continue;
    const item = ABOUT[u.id] ?? u.effects.fed?.item;
    if (item) assert(hasPicture(item), `${u.id}: ${item}`);
    else assert(IN_WORLD[u.id]?.every((t) => labels.has(t.label)), u.id);
  }
});

Deno.test("two pieces are one when name and work are the same, whatever they are grown on", () => {
  for (const p of quarterPieces(rules)) {
    assert(pieceOf(rules, p.id));
    // no later quarter repeats it; a court is every quarter's own
    if (isYard(p.kind)) continue;
    assertEquals(quarterPieces(rules).filter((q) => q.quarter !== p.quarter && sameKind(q.kind) === sameKind(p.kind)).map((q) => q.id), [], p.id);
  }
  const farm = { name: "Jardin", gives: { work: { build: "jardin" } } } as GrowKind, drier = { ...farm, name: "Séchoir à herbes" };
  assert(sameKind(farm) !== sameKind(drier) && sameKind(farm) === sameKind({ ...farm, name: "JARDIN" }));
});
