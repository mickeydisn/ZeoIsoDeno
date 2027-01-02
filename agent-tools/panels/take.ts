/**
 * The pictures of one panel already open in a page, one for each tab, with what is cut on it. Needs look.js in the page.
 * Command: imported by shoot.ts (the game) and by ../dungeon/audit/panels.ts. Output: PNG files and a `Result`.
 */
export interface Picture {
  file: string;
  tab: string;
  label: string;
}
export interface Result {
  pictures: Picture[];
  /** Why it did not open. */
  failed?: string;
  errors: string[];
  cut: string[];
}
export interface Taken {
  id: string;
  /** What is photographed and checked. */
  sel: string;
  /** Selector of the tabs: one picture each. */
  tabs?: string;
}
interface Page {
  // deno-lint-ignore no-explicit-any
  page: any;
  // deno-lint-ignore no-explicit-any
  ask(code: string): Promise<any>;
}

/** Adds to `result`; throws when nothing is there to see. `pause`: ms a tab takes to show. */
export async function photograph(p: Page, { id, sel, tabs: strip }: Taken, dir: string, result: Result, pause = 400): Promise<void> {
  const take = async (tab: string, label: string) => {
    const clip = await p.ask(`Look.box(${JSON.stringify(sel)})`);
    if (!clip || clip.width < 2 || clip.height < 2) throw new Error(`rien de visible pour ${sel}`);
    const file = `${id}${tab && "-" + tab.replace(/\W/g, "")}.png`;
    await p.page.screenshot({ path: `${dir}${file}`, clip, captureBeyondViewport: false });
    result.pictures.push({ file, tab, label });
    result.cut.push(...(await p.ask(`Look.check(${JSON.stringify(sel)})`) as string[]).map((c) => (label ? `${label} : ${c}` : c)));
  };
  const tabs: { i: number; id: string; label: string }[] = strip ? await p.ask(`Look.tabs(${JSON.stringify(strip)})`) : [];
  if (!tabs.length) await take("", "");
  for (const t of tabs) {
    await p.ask(`Look.pick(${JSON.stringify(strip)}, ${t.i})`);
    await new Promise((r) => setTimeout(r, pause));
    await take(t.id, t.label);
  }
}
