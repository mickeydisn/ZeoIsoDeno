/**
 * The source files of each dungeon game: what a scene or a panel is redrawn for when it changes.
 * Command: imported by run.ts. Output: paths from the root of the repository.
 */
export const APP = "apps/demo-dungeon/web/";
/** What every game uses: shared drawings and words, the scene, the screens, the styles. */
const COMMON = ["js/shared", "js/scene.ts", "js/ui.ts", "js/icons.ts", "styles"];
const OWN: Record<string, string[]> = {
  dungeon: ["js/beasts"], mission: ["js/stealth"], fire: ["js/fire"], feast: ["js/feast"], haul: ["js/haul"], city: ["js/city"],
  horde: ["js/horde", "js/others"], metro: ["js/metro", "js/others"], foundry: ["js/foundry", "js/others", "js/linked"],
  bigmap: ["js/bigmap", "js/linked", "js/others"], rempart: ["js/rempart", "js/linked", "js/others"], foyers: ["js/foyers", "js/linked", "js/others"], grand: ["js/grand", "js/beasts"], arena: ["js/decks"],
  /** The screens around the games. */
  menu: ["js/meta", "js/docs", "js/decks", "js/howto.ts", "js/main.ts"],
};
export const GAMES = Object.keys(OWN);

async function walk(root: string, path: string, out: string[]): Promise<void> {
  const info = await Deno.stat(root + path).catch(() => null);
  if (!info) return;
  if (info.isFile) return void out.push(path);
  for await (const e of Deno.readDir(root + path)) await walk(root, `${path}/${e.name}`, out);
}

export async function sourcesOf(root: string, game: string): Promise<string[]> {
  const out: string[] = [];
  for (const path of [...COMMON, ...OWN[game] ?? []]) await walk(root, APP + path, out);
  return [...new Set(out)].filter((f) => /\.(ts|css|html|json)$/.test(f)).sort();
}
