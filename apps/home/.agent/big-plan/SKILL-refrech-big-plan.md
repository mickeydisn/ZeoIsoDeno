---
name: refresh-big-plan
description: Refreshes "Le grand plan" (/home/big-plan.html), the master plan of the ZeoIsoDeno indie game - which tools, engine parts, menus, interactions and actions to build, and what comes next. Reads what the owner wrote on the page (VALIDATE / TO REFINE / REJECTED, comments, order, new ideas), refreshes the module docs through a sub agent, checks the project, then rewrites apps/home/.agent/big-plan/plan.json with tags and a "next" score per section. Use it when someone says "refresh the big plan", "update the plan", "what is next?", "grand plan", after the owner reviewed the page, or after a big feature landed.
---

# Refresh the big plan

The page `/home/big-plan.html` shows the master plan. Its interface
(titles, buttons, filters, tag labels) is **English**, like every app of the
project. Only the **text of the plan** (`plan.json`: summary, sections,
`agentNote`) is **French**. Two files feed it:

| File | Written by | Holds |
|---|---|---|
| `apps/home/.agent/big-plan/plan.json` | **this skill** | the sections: idea, tags, score, state, next step, agent's answer |
| `apps/home/.agent/big-plan/review.json` | the page (the owner) | per section: status, comment; the owner's order; new ideas |

Never edit `review.json` by hand, except to empty `newIdeas` in step 5.
Types and checks of both: `apps/home/web/big-plan/model.ts`.

## 1. Start the doc refresh (sub agent, in parallel)

Launch one sub agent (model Sonnet, it edits code) with this brief:

> Follow `apps/home/.agent/doc/SKILL-refrech-doc.md` in d:\ZeoIsoDeno, all its
> steps, and report in 10 lines: modules updated, features added / changed /
> removed, open questions.

Do steps 2–4 while it runs. Use its report in step 4 (a feature that landed
moves a section forward or closes it).

## 2. Read what the owner said

```sh
deno run --allow-read apps/home/.agent/big-plan/bigPlanReport.ts
```

It prints, per section: status, comment (and whether it is newer than the
agent's last answer), position in the owner's order; then the new ideas.
Rules for each status:

| Status | What to do |
|---|---|
| `validate` | The owner wants it. Keep it, sharpen the next step into something doable in one session, score +15. |
| `refine` | Rewrite the section with the comment: split, narrow, change the approach. Answer in `agentNote`. |
| `rejected` | Keep it (history), score 0, `nextStep` empty, one line in `agentNote` saying it is parked. Never re-propose the same idea under another name. |
| none | Judge it yourself (step 4). |

Every comment newer than `agentNote.at` gets an answer in `agentNote.text`
(French, 1–3 sentences: what you changed, or why not). A new idea becomes a
section (`fromOwner: true`), or joins an existing one (say so in its
`agentNote`).

## 3. Check the project

Read only what tells you the state, not the code itself:

- `apps/home/web/docs/catalog.ts` (after the sub agent) — what libs/ and iso-game/ can do;
- `AGENT.md`, `.agent/cleaner/STRUCTURE-GOAL.md`, `.agent/cleaner/REFACTOR-PLAN.md`;
- every `apps/*/.agent/*.md` and `iso-game/.agent/**/*.md` (plans, reviews);
- `libs/web/appNav.ts` (the apps that exist);
- `git log --oneline -30` and `git status --short | head -50` (what moved since `plan.json` `gitHead`).

For a deeper look at many files, use an `Explore` sub agent and ask for a
short summary with paths.

## 4. Rewrite plan.json

Think as the lead developer of an indie game: what tools, engine parts,
menus, interactions and player actions the game needs to become a playable,
shippable game, and in what order.

Each section (`PlanSection` in `model.ts`):

- `id` kebab-case, **stable**: never rename the id of a section the owner
  touched (the review is keyed by it);
- `title`, `why`, `state` (what exists today, with facts), `ideas` (2–6
  bullets), `nextStep` (one concrete step), `where` (paths to open first);
- `tags`: 1–3 of the `TAGS` of `model.ts` (`interface`, `tools`, `engine`,
  `iso-game-engine`, `gameplay`, `content`, `generators`, `3d`, `infra`,
  `quality`, `business`). Add a tag to `TAGS` only if none fits;
- `effort`: `S` (a session), `M` (a few days), `L` (weeks);
- `score` 0–100, "to be next", with `scoreWhy` in one line:
  - impact on a playable game: 0–40
  - unblocks other sections: 0–25
  - ready to start (code and data exist): 0–20
  - owner signal: validate +15, refine +5, rejected → score 0
- `agentNote`: `{ at: ISO date, text }`, see step 2. Keep the old note when
  there is nothing new to say.

Also set the top fields: `refreshedAt` (ISO date), `gitHead`
(`git rev-parse --short HEAD`), `summary` (3–5 sentences: where the game is,
the top 3 next steps). 8 to 20 sections; merge before adding.

All text of `plan.json` is **French**: the only French content of the
project. Simple words, short sentences. Ids, tags and every label of the page
stay English (`model.ts`, `bigPlan.ts`, `big-plan.html`): never translate the
interface.

## 5. Check and close

```sh
deno test -A apps/home/tests/big_plan_test.ts
deno check apps/home/web/bigPlan.ts
```

Both must pass. Then remove the handled entries from `newIdeas` in
`review.json` (only those you turned into or merged with a section).

Report in a few lines (French): sections added / changed / parked, the top 3
by score, the doc sub agent's result, and questions for the owner.
