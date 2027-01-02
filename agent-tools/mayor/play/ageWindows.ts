/**
 * A short trial of a change: each town of a played round is taken up again from its saves at the start of the ages, each age played alone to its end, all at once.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/play/ageWindows.ts <round> <folder> [--ages=3,4,5,6] [--most=180] [--against=<folder>] [--mayor=builder] [--set=<habit>=<n>,...] [--atOnce=12] | --read <folder> [--against=<folder>]
 * Writes one folder `<town>-h<age>` a window (longGame.ts) and `fenetres.json`; prints the minutes of each age by town, and those gained on `--against`. Rules of another folder: REGLES=<folder> before the command.
 */
import { exists, flag, mdTable, mean, positional, readState, townFolders } from "../common.ts";

const REPO = new URL("../../../", import.meta.url).pathname, KEPT = "fenetres.json";
type Windows = Record<string, number | null>;
const load = (folder: string): Windows => JSON.parse(Deno.readTextFileSync(`${folder}/${KEPT}`));

function table(folder: string) {
  const now = load(folder), other = flag("against"), was = other ? load(other) : undefined, say = (n?: number | null) => n === null || n === undefined ? "–" : String(Math.round(n));
  const towns = [...new Set(Object.keys(now).map((k) => k.split("-h")[0]))], ages = [...new Set(Object.keys(now).map((k) => k.split("-h")[1]))].sort();
  const cell = (key: string) => was ? `${say(was[key])} → ${say(now[key])}` : say(now[key]);
  // (only the windows both have finished are added up)
  const sum = (of: Windows, town: string) => ages.reduce((n, a) => n + (now[`${town}-h${a}`] && (!was || was[`${town}-h${a}`]) ? of[`${town}-h${a}`] ?? 0 : 0), 0);
  console.log(mdTable(["Âge", ...towns], [...ages.map((a) => [`Âge ${a}`, ...towns.map((t) => cell(`${t}-h${a}`))]), ["Total", ...towns.map((t) => was ? `${say(sum(was, t))} → ${say(sum(now, t))}` : say(sum(now, t)))]]));
  if (was) console.log(`Gain moyen : ${(100 * (1 - mean(towns.map((t) => sum(now, t) / Math.max(1, sum(was, t)))))).toFixed(1)} %`);
}

const [round, out] = Deno.args.includes("--read") ? [undefined, positional()[0]] : positional();
if (round) {
  const lands: Record<string, string> = JSON.parse(Deno.readTextFileSync(`${round}/cartes.json`)), ages = (flag("ages") ?? "3,4,5,6").split(",");
  const todo = ages.toReversed().flatMap((a) => townFolders(round).filter((t) => exists(`${round}/${t}/age${a}.json`)).map((t) => ({ t, a }))), done: Windows = {};
  Deno.mkdirSync(out, { recursive: true });
  if (exists(`${out}/${KEPT}`)) throw new Error(`${out} is already played: another folder`);
  const worker = async () => {
    for (let w = todo.shift(); w; w = todo.shift()) {
      const dir = `${out}/${w.t}-h${w.a}`, from = `${round}/${w.t}/age${w.a}.json`, set = flag("set");
      const run = await new Deno.Command("nice", {
        args: ["deno", "run", "-A", "--no-check", "agent-tools/mayor/play/longGame.ts", lands[w.t], dir, `--from=${from}`, `--mayor=${flag("mayor") ?? "builder"}`, "--blocked=0", "--stuck=3", `--lastAge=${w.a}`, `--minutes=${flag("most") ?? 180}`, ...(set ? [`--set=${set}`] : [])],
        cwd: REPO,
        stdout: "null",
        stderr: "piped",
      }).output();
      if (!run.success) console.log(`${dir} : ${new TextDecoder().decode(run.stderr).slice(-400)}`);
      const s = run.success ? readState(`${dir}/fin.json`) : null, at = s?.ageAt?.[Number(w.a) + 1], began = readState(from)!;
      done[`${w.t}-h${w.a}`] = at === undefined ? null : (at - (began.ageAt?.[began.age] ?? began.time)) / 60;
    }
  };
  await Promise.all(Array.from({ length: Math.min(Number(flag("atOnce") ?? 12), todo.length) }, worker));
  Deno.writeTextFileSync(`${out}/${KEPT}`, JSON.stringify(done));
}
table(out);
