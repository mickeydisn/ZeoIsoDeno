---
name: refresh-big-plan
description: Refreshes "The big plan" (/home/big-plan.html), the full backlog dashboard of the ZeoIsoDeno indie game - which tools, engine parts, menus, interactions and actions to build, what is done and what comes next - split by area (libs, iso-game, apps, game-iso, game-3d, project), each section with its tasks (sub-sections, todo/doing/done) and the dependencies between sections. Reads what the owner wrote on the page (VALIDATE / TO REFINE / REJECTED, comments, order, new ideas), refreshes the module docs and explores the code through Haiku sub agents, then rewrites apps/home/.agent/big-plan/plan.json. Use it when someone says "refresh the big plan", "update the plan", "what is next?", "grand plan", after the owner reviewed the page, or after a big feature landed.
---

# Refresh the big plan

The page `/home/big-plan.html` is the **full backlog dashboard** of the
project: progress per area, the next tasks ready to start, then every
section with its **tasks** (sub-sections). It must be detailed: every open
item the explorers find (plans, reviews, TODOs, missing tests, gaps for a
playable game) is a task somewhere. Its interface
(titles, buttons, filters, area and tag labels) is **English**, like every
app of the project. Only the **text of the plan** (`plan.json`: summary,
sections, `agentNote`) is **French**. Two files feed it:

| File | Written by | Holds |
|---|---|---|
| `apps/home/.agent/big-plan/plan.json` | **this skill** | the sections: area, dependencies, tasks, idea, tags, score, state, next step, agent's answer |
| `apps/home/.agent/big-plan/review.json` | the page (the owner) | per section and per task (`<section>/<task>`): status, comment; the owner's order; new ideas |

There are three plans (`PLANS` in `model.ts`): `big-plan`, the whole project;
`big-plan-iso`, the full game in 2D iso (`apps/game-iso2`), in
`apps/home/.agent/big-plan-iso/`; and `big-plan-equilibre` ("the big plan
balance"), which brings the rules of `documents/refonte-ages/` into the game, in
`apps/home/.agent/big-plan-equilibre/`. Same page, same rules: refresh the one the
owner names ("refresh the big plan ISO"), never both at once, and pass its id to
`bigPlanReport.ts`. The analysis behind the ISO plan: `ANALYSIS-2D.md` and
`ANALYSIS-3D.md`, in its folder.

Never edit `review.json` by hand, except to empty `newIdeas` in step 6.
Types and checks of both: `apps/home/web/big-plan/model.ts`.

**The main agent does not read the code.** Sub agents explore it and report
(step 3); the main agent reads only their reports, the review and the plan,
then decides and writes. This keeps the main context small.

## 0. Know the structure first

Read `.agent/cleaner/SKILL-clean-structure.md` (the Cleaner: who may import
whom, the layers, the 3D isolated on top of the 2D). The plan follows it:

| Area (`area`) | What lives there | Rank |
|---|---|---|
| `libs` | `libs/engine` (generic, pure), `libs/web`, `libs/server` | 0 |
| `iso-game` | `iso-game/`: the 2D game engine (worker, world, map, protocol) | 1 |
| `apps` | `apps/*` editors and generators (thin entry points) | 2 |
| `game-iso` | `apps/game-iso`: the 2D game page, what the player sees | 2 |
| `game-iso2` | `apps/game-iso2`: the full game in 2D (plan ISO) | 2 |
| `game-3d` | `apps/game-3d`, `apps/game-world3d`, `iso-game/3d/`, `libs/3d/`, `iso-config/3d-*` | 3 |
| `project` | game design, structure work, tests across apps, release | — |

Rules from the Cleaner that the plan must keep:

- A **code** section depends only on sections of the same or a **lower**
  rank (same direction as the imports). `libs` never waits for `iso-game`;
  the 2D never waits for the 3D; `apps` and `game-iso` never depend on each
  other (an app never imports another app). `project` may link to anything.
  The test refuses a dependency against this direction, and any cycle.
- A piece of work that spans areas becomes **one section per area**, linked
  by `dependsOn` (e.g. the pure model in `libs` ← the game feature in
  `iso-game` ← the HUD in `game-iso`). Never one section with files in three
  areas.
- A section never plans a link the Cleaner forbids (e.g. `libs/engine`
  importing `iso-game`, the 2D importing the 3D, an app holding code another
  app needs). Where a feature goes: `.agent/cleaner/STRUCTURE-GOAL.md`.
- Structure work (moves, cross links) is planned in
  `.agent/cleaner/REFACTOR-PLAN.md` and done with the Cleaner skill: a plan
  section points to its step, it does not copy it.

## 1. Start the doc refresh (sub agent, in background)

Launch one sub agent (model **Sonnet**, it edits code) with this brief:

> Follow `apps/home/.agent/doc/SKILL-refrech-doc.md` in d:\ZeoIsoDeno, all its
> steps, and report in 10 lines: modules updated, features added / changed /
> removed, open questions. Edit only apps/home/web/docs/catalog.ts, the stamp
> and header comments the skill asks for. Do not commit.

## 2. Read what the owner said

```sh
deno run --allow-read apps/home/.agent/big-plan/bigPlanReport.ts
```

It prints, area by area: each section with its status, comment (and whether
it is newer than the agent's last answer), its dependencies both ways, its
task progress, and the verdicts and comments on its tasks; then the new
ideas and the problems of `plan.json`. A verdict on a task works like on a
section (below), for that task only: `rejected` → remove the task or mark it
parked in its `detail`; `refine` → rewrite or split it. Rules for each status:

| Status | What to do |
|---|---|
| `validate` | The owner wants it. Keep it, sharpen the next step into something doable in one session, score +15. Its dependencies become urgent: raise them too. |
| `refine` | Rewrite the section with the comment: split, narrow, change the approach. Answer in `agentNote`. |
| `rejected` | Keep it (history), score 0, `nextStep` empty, one line in `agentNote` saying it is parked. Sections that depend on it show "blocked": drop that dependency or park them too, and say so. Never re-propose the same idea under another name. |
| none | Judge it yourself (step 5). |

Every comment newer than `agentNote.at` gets an answer in `agentNote.text`
(French, 1–3 sentences: what you changed, or why not). A new idea becomes a
section (`fromOwner: true`) in the right area, or joins an existing one (say
so in its `agentNote`).

## 3. Explore the code (Haiku sub agents, in parallel)

Launch **one `Explore` sub agent per area, model `haiku`, all in the same
message** (they run in parallel with step 1). Each one is read only. Give
each this brief, with its area, its folders and the sections of that area
from step 2:

> Read only, in d:\ZeoIsoDeno. Area: `<area>` (`<folders>`). Plan commit:
> `<plan.json gitHead>`. Sections of this area: `<id: title, nextStep>` ….
> 1. Run `git log --oneline <gitHead>..HEAD -- <folders>` and
>    `git status --short -- <folders>`: what changed since the last plan.
> 2. For each section and each of its tasks: done, doing or todo? Give the
>    facts and the paths that prove it (read headers, exports, tests, TODOs;
>    do not copy code). Propose concrete sub-tasks (3–8 per section), each
>    one session to a few days of work.
> 3. Read the plans and reviews of the area (`.agent/**/*.md` in it): open
>    items, with file and line.
> 4. New needs you see for a playable game in this area (missing menus,
>    actions, tools, engine parts), and what each one would depend on.
> 5. Cross links you notice that break `.agent/cleaner/SKILL-clean-structure.md`.
> Report in at most 700 words, grouped by topic, each item as
> `title | done/doing/todo | paths`. Facts only, no code.

Folders per area: `libs` → `libs/`; `iso-game` → `iso-game/`; `apps` →
`apps/` except `game-iso`, `game-3d`, `game-world3d`, `home`; `game-iso` →
`apps/game-iso/`; `game-3d` → `apps/game-3d/`, `apps/game-world3d/`, `iso-game/3d/`,
`libs/3d/`; `project` → `AGENT.md`, `.agent/cleaner/`, `deno.json`,
`Dockerfile`, `webServer.ts`, `git log --oneline -20`.

Skip an area with no change since `gitHead` and no owner input, and say so in
the report. If a report is unclear on one point, ask that sub agent again
(SendMessage) rather than reading the code yourself.

## 4. Use the doc report

When the step 1 sub agent reports: a feature that landed moves a section
forward or closes it; a new module may need a section.

## 5. Rewrite plan.json

Think as the lead developer of an indie game: what tools, engine parts,
menus, interactions and player actions the game needs to become a playable,
shippable game, in what order, and what blocks what.

Each section (`PlanSection` in `model.ts`):

- `id` kebab-case, **stable**: never rename the id of a section the owner
  touched (the review is keyed by it). When you split a section, keep the old
  id on the part closest to it;
- `area`: one of the table of step 0, where its files live;
- `dependsOn`: ids of the sections to finish first (only real blockers);
  check the direction rules of step 0;
- `title`, `why`, `state` (what exists today, with facts from the reports),
  `ideas` (2–6 bullets), `nextStep` (one concrete step), `where` (paths to
  open first, inside its area, they must exist);
- `tasks`: the sub-sections, **3 to 8 per section**, in the order to do them.
  Each task (`PlanTask`): `id` kebab-case, stable, unique in the section;
  `title` (one action, French); `state` `todo` / `doing` / `done` from the
  explorers' facts (keep done tasks: they show progress); optional `detail`
  (one sentence, the fact or the line that proves it), `effort` S/M/L,
  `where` (paths, must exist). A section with every task done is finished:
  keep it one refresh so the owner sees it, then remove it;
- `tags`: 0–3 topic tags of `TAGS` in `model.ts` (`interface`, `tools`,
  `gameplay`, `content`, `generators`, `infra`, `quality`, `business`). The
  area already says engine, iso-game or 3D;
- `effort`: `S` (a session), `M` (a few days), `L` (weeks);
- `score` 0–100, "to be next", with `scoreWhy` in one line:
  - impact on a playable game: 0–40
  - unblocks other sections (count "needed by", weight by their score): 0–25
  - ready to start (its dependencies done or validated, code and data exist): 0–20
  - owner signal: validate +15, refine +5, rejected → score 0
  A section whose dependencies are not done cannot score above its best
  dependency;
- `agentNote`: `{ at: ISO date, text }`, see step 2. Keep the old note when
  there is nothing new to say.

Also set the top fields: `refreshedAt` (ISO date), `gitHead`
(`git rev-parse --short HEAD`), `summary` (3–5 sentences: where the game is,
the top 3 next steps). 30 to 60 sections, 150 to 300 tasks: detailed, but a
task is never a single line of code. Merge sections before adding.

The plan is large: write it with a short script (in the scratchpad) that
builds the JSON from helper functions, rather than by hand, and keep the
ids of the previous `plan.json`.

All text of `plan.json` is **French**: the only French content of the
project. Simple words, short sentences. Ids, areas, tags and every label of
the page stay English (`model.ts`, `bigPlan.ts`, `big-plan.html`): never
translate the interface.

## 6. Check and close

```sh
deno test -A apps/home/tests/big_plan_test.ts
deno check apps/home/web/bigPlan.ts
deno run --allow-read apps/home/.agent/big-plan/bigPlanReport.ts
```

The tests must pass (valid plan, tasks valid, paths of sections and tasks
exist, no cycle, no dependency against the direction) and the report must end with "plan.json problems: none".
Then remove the handled entries from `newIdeas` in `review.json` (only those
you turned into or merged with a section).

Report in a few lines (French): sections and tasks added / changed / done /
parked per area, the task progress, the top 3 by score with what they wait
for, the doc sub agent's result, cross
links the explorers found (for the Cleaner), and questions for the owner.
