# Économie du jeu (`/game-economy/`)

Lecture seule des règles du jeu : ce que chaque objet coûte à faire et à utiliser, combien de maisons, de postes et
d'ateliers tiennent un âge, et ce que coûte la science. Les règles se lisent au chargement de la page : on modifie
dans Game Rules, puis on recharge.

## Ouvrir
`deno task start`, puis `/game-economy/`. Seul : `deno run -A apps/game-economy/serve.ts` (port 8101, `PORT` change le port).

## Onglets
- **Ressources** : un objet par ligne (âge, qui le fait, usages suivis et une fois, signaux). Filtre par âge et
  signal, recherche. Un clic ouvre « Comment l'obtenir » (jusqu'aux ressources brutes) et « À quoi ça sert ».
- **Âges** : le village d'un âge (bâtiments modifiables, paramètres), ses chiffres, les flux par minute et les usages
  payés une fois. « village par défaut » et « village équilibré » (`balanceVillage`).
- **Maisons** : lits par maison, coût par lit, lits contre places de travail par âge.
- **Science** : les vials par couleur, leur chaîne, enseignement contre production, effet des bonus.

## Code
- `web/model/` : le calcul pur (`resources`, `trees`, `homes`, `village`, `science`, `bonuses`, `load`).
- `web/view/` : le HTML en chaînes, échappé (`html.ts`). Les tests rendent chaque onglet pour chaque âge.
- Tests : `deno test -A --no-check --reporter=dot apps/game-economy/tests`.
