/** Types of the actions the player sends and the events the rules answer (moved from types.ts). */

import type { GroundBack, GroundTool } from "../terraform.ts";
import type { GrowAnswer, GrowAsk } from "../growTypes.ts";
import type { RailOp } from "../trainTypes.ts";
// life systems (difficulty, weather, night, needs, ghosts)
import type { LifeAction, LifeEvent } from "../lifeTypes.ts";
import type { WorldAction, WorldEvent } from "../worldTypes.ts";
import type { MayorAction } from "../cityMayor/types.ts";
import type { RoadBack, RoadEvent } from "../roadWorks.ts";
import type { PathKind, Point, Stack } from "./shared.ts";
import type { BuildConfSet, Dweller, Why } from "./state.ts";

// ---------- actions and events ----------

export type Action =
  | { type: "calm"; on: boolean }
  | { type: "stock"; id: number; how: "catch" | "buy" }
  | { type: "search"; n: number } // on the spot of an outing (outings.ts)
  | { type: "visit"; n: number } // says yes to a visitor (visits.ts)
  | { type: "declineVisit"; n: number } // says no: the visitor goes at once
  /** Take a boat at the shore, leave it (sailing.ts). */
  | { type: "embark" }
  | { type: "land" }
  | WorldAction // fog, parts, villages, towns, launch (worldTypes.ts)
  | LifeAction
  | MayorAction // the mayor who lays the streets (cityMayor/)
  | { type: "move"; x: number; y: number }
  /** A road laid as works, tile after tile (roadWorks.ts). `tiles`: its line. */
  | { type: "road"; tiles: Point[]; kind?: PathKind; width?: 1 | 2; flat: boolean }
  | { type: "roadCancel"; id: number; back?: RoadBack }
  /** A growing building: its whole order anew, and the generator's answer to `growReady` (growing.ts). */
  | { type: "growOrder"; id: number; units: { kind: string; n: number }[] }
  | { type: "grown"; id: number; answer: GrowAnswer }
  /** The flag of a growing building: the tile it rather grows toward (null: none) (quarterWays.ts). */
  | { type: "growFlag"; id: number; at: Point | null }
  /** The units to take back together, by their places in the list of units grown (none: those not taken out yet stay). */
  | { type: "growRemove"; id: number; units: number[] }
  /** One gesture of a ground tool (terraform.ts), and its undo. */
  | { type: "ground"; tool: GroundTool; tiles: Point[]; level?: number; coat?: number }
  | ({ type: "groundBack" } & GroundBack)
  | { type: "harvest"; x: number; y: number; sheet: string; label: string; near?: { x: number; y: number; sheet: string; label: string }[] }
  | { type: "equip"; id: number }
  /** The bag gives what it can to a building site (siteStatus.ts). */
  | { type: "siteBring"; id: number }
  /** The site comes before the others, or no more (`Placed.first`). */
  | { type: "siteFirst"; id: number; on: boolean }
  /** An improvement that waits for its materials (rise.ts): the bag gives, or it is taken back. */
  | { type: "riseBring"; id: number }
  | { type: "riseCancel"; id: number }
  | { type: "levelUp"; id: number }
  | { type: "levelUpAll"; build: string }
  | { type: "craft"; recipe: string; n?: number }
  | { type: "cancel"; index: number }
  | { type: "place"; build: string; x: number; y: number; r: number; cells: Point[]; plan?: boolean }
  | { type: "work"; id: number; dt: number }
  /** Sets a building: see BuildConfSet. A setting that does not fit the building is refused. */
  | { type: "configure"; id: number; set: BuildConfSet }
  /** Sends this citizen to work at `post` (a post, a workshop, a school, a relay): it keeps that job (`pinned`). */
  | { type: "assign"; citizen: number; post: number }
  /** Takes the citizen off its job; it goes home and the automatic choice may give it another. */
  | { type: "free"; citizen: number }
  /** `n` (1) inhabitants of the home `id`, of this kind or any, move elsewhere or leave; their beds close (homes.ts). */
  | { type: "sendAway"; id: number; kind?: Dweller; n?: number }
  /** Takes a building back: its cost and what it holds return to the bag. */
  | { type: "dismantle"; id: number; earth?: [number, number, number | null][]; remote?: boolean; lose?: boolean } // earth: ground given back (undo); remote, lose: takeDown.ts
  /** `kind` (when laying): the dirt track by default; a better one improves the tiles that are worse. */
  | ({ type: "rail" } & RailOp)
  | { type: "path"; tiles: Point[]; on: boolean; kind?: PathKind; high?: boolean; earth?: [number, number, number | null][] } // high: on a high bridge; earth: ground given back (undo)
  | { type: "repave"; tiles: Point[]; kind: PathKind; back?: PathKind[] } // a better kind over roads that stand (streets/repave.ts); back: undo
  | { type: "canal"; tiles: Point[]; on: boolean; high?: boolean } // digs or fills; high: the lines crossed rise on high bridges
  | { type: "research"; unlock: string }
  /** Puts a research in the line of the next ones (at most 5). */
  | { type: "study"; unlock: string }
  /** Takes the research at `index` out of the line (nothing is lost: it had used nothing). */
  | { type: "unstudy"; index: number }
  /** Moves a research of the line to another place of the line. */
  | { type: "restudy"; from: number; to: number }
  /** Stops the research running: the vials it had used come back to the bag. */
  | { type: "stopResearch" }
  | { type: "deposit"; id: number; item: string; n: number }
  | { type: "take"; id: number; item: string; n: number }
  | { type: "tick"; dt: number }
  /** Takes an order of the capsule (one at a time). */
  | { type: "takeOrder"; order: string }
  /** Puts the order aside: the time held is lost, nothing else. */
  | { type: "dropOrder" }
  /** Keeps one of the plans offered. */
  | { type: "choosePlan"; plan: string }
  /** Turns down all the plans offered: the order stays fulfilled, nothing is given. */
  | { type: "refusePlans" }
  // machines (`cells`: the new footprint, when the building needs another one)
  | { type: "growth"; on: boolean }
  /** The bonus of a finished monument (choices.ts). */
  | { type: "chooseBonus"; build: string; option: string }
  /** Quarter plans (quarterPlans.ts): the blocks of the quarter `id` kept as a plan; a plan given to a quarter (null: taken back); deleted. */
  | { type: "planSave"; id: number; name: string }
  | { type: "planUse"; id: number; plan: number | null }
  | { type: "planDrop"; plan: number }
  | { type: "city"; give: boolean }
  /** Exchanges people of `id` with others whose home is of the age of its trade: no place is left empty, and those the player sent stay (jobs.ts). */
  | { type: "bestCrew"; id: number }
  | { type: "upgrade"; id: number; build: string; cells?: Point[] }
  /** A movable monument, set elsewhere. `back`: undone, with the earth to give back. */
  | { type: "moveMonument"; id: number; x: number; y: number; r: number; cells: Point[]; back?: boolean; earth?: [number, number, number | null][] }
  | { type: "reconvert"; id: number; into: string; cells?: Point[] };

export type GameEvent =
  | RoadEvent
  | { type: "wolvesNear"; id: number }
  | { type: "wolvesCame"; id: number; lost: boolean }
  | { type: "beastsIn" | "beastBorn"; id: number; heads: number }
  | { type: "outingDone"; kind: "wreck" | "hunt" | "lost" | "storm" | "seam" | "star"; item: string; n: number; plan?: string }
  | { type: "visitDone"; kind: "wish" | "trade" | "gift"; item: string; n: number }
  | WorldEvent // worldTypes.ts
  | LifeEvent
  | { type: "refused"; action: Action["type"]; reason: string; text: string }
  /** One gesture on a plant: what it gave, and whether the plant is now gone. */
  | { type: "found"; item: string }
  | { type: "gesture"; x: number; y: number; item: string; n: number; done: boolean; regrow: number | null }
  /** Plants that came back. */
  | { type: "regrown"; tiles: Point[] }
  /** A nursery put a seed in the ground at (x, y): the plant can be cut from the game time `t`. */
  | { type: "planted"; x: number; y: number; sheet: string; label: string; t: number }
  /** A post took one piece from a plant (the plant is `done`: gone until `regrow`). */
  | { type: "plantTaken"; post: number; x: number; y: number; item: string; done: boolean; regrow: number | null }
  | { type: "gain"; item: string; n: number }
  /** The place rose to a new rank (city.ts). */
  | { type: "rankUp"; rank: number }
  | { type: "queued"; recipe: string; n: number }
  | { type: "crafted"; recipe: string; item: string; n: number }
  | { type: "cancelled"; recipe: string }
  | { type: "placed"; id: number; build: string }
  | { type: "built"; id: number; build: string }
  | { type: "dismantled"; id: number; build: string }
  | { type: "moved"; id: number; build: string }
  | { type: "groundChanged"; n: number }
  | { type: "partOpened"; id: number; of: number; kind: string }
  | { type: "partGrown"; id: number; of: number; kind: string; n: number }
  | { type: "growOrdered"; id: number }
  | { type: "growReady"; id: number; ask: GrowAsk }
  | { type: "grown"; id: number; refunded: { kind: string; n: number }[] }
  /** `units`: taken off the order, their price given back; the others go on. */
  | { type: "growFailed"; id: number; why: "no_room" | "config"; units: { kind: string; n: number }[] }
  /** Units were taken out (`moved`: how many were built again for it), or could not be (a text code). */
  | { type: "growCut"; id: number; kinds: string[]; moved: number }
  | { type: "growCutFailed"; id: number; code: string; vars?: Record<string, string | number> }
  | { type: "pathChanged"; on: boolean; n: number; water?: number }
  | { type: "canalChanged"; on: boolean; n: number }
  | { type: "deposited"; id: number; item: string; n: number }
  | { type: "taken"; id: number; item: string; n: number }
  | { type: "citizenArrived"; id: number; x: number; y: number }
  | { type: "citizenWorks"; id: number; post: number }
  | { type: "delivered"; id: number; item: string; n: number; depot: number }
  /** A workshop finished a batch: `n` of `item` are in its output stock. */
  | { type: "workshopMade"; id: number; item: string; n: number }
  | { type: "byproductNear"; id: number; item: string }
  /** A carrier put `n` of `item` in the input stock of a workshop. */
  | { type: "fed"; id: number; workshop: number; item: string; n: number }
  /** A carrier brought `n` of `item` made by a workshop to a reserve. */
  | { type: "stored"; id: number; depot: number; item: string; n: number }
  | { type: "researchStarted"; unlock: string }
  | { type: "unlocked"; unlock: string; builds: string[] }
  | { type: "objectiveDone"; id: string; line: string; next: string | null }
  | { type: "ageUp"; age: number; builds: string[] }
  /** A stage of a monument is paid and the work goes on (`stage` of `of`). */
  | { type: "stage"; id: number; build: string; stage: number; of: number }
  /** A monument holds its rite. */
  | { type: "rite"; id: number; build: string }
  /** An order is fulfilled; `plans`: the choice now waiting (empty: there was no plan left to give). */
  | { type: "orderDone"; order: string; plans: string[] }
  /** The village ate: `n` of `item`. */
  | { type: "ate"; item: string; n: number }
  /** The settings of a building changed. */
  | { type: "configured"; id: number }
  | { type: "assigned"; citizen: number; post: number }
  | { type: "upgraded"; id: number; build: string }
  | { type: "leveled"; id: number; level: number }
  | { type: "graded"; id: number; grade: number; build: string }
  | { type: "reconverted"; id: number; build: string }
  /** The grass wore into a dirt path. */
  | { type: "trail"; x: number; y: number }
  | { type: "freed"; citizen: number }
  | { type: "chosenBonus"; build: string; option: string }
  | { type: "planSaved"; plan: number };

/** An improvement that waits for its materials: what is still due, and what was brought, held apart (rise.ts). */
export interface Rise {
  kind: "level" | "upgrade" | "reconvert" | "equip";
  level?: number;
  into?: string;
  /** A change on other tiles. */
  cells?: Point[];
  tool?: string;
  /** What the old building gives back once changed. */
  back?: Stack[];
  due: Stack[];
  got: Stack[];
  /** All is there and it still waits. */
  why?: Why;
}
