# Le commerce avec les villages voisins : règle commune

> Remplacé le 31/12/2026 par les avant-postes : la route s'ouvre et se paie chez le village. Voir `agent-tools/mayor/outposts/notes.md`.

Demande du propriétaire (28 décembre 2026). Remplace les cadeaux gratuits des villages (`stepVillages`, settlers.ts).
Lire aussi `contrat.md`. Âges 2 à 5 seulement ; ne rien toucher des âges 6 et 7.

## Ce que voit le joueur
1. À chaque âge, des villages apparaissent autour (`rules.neighbours`, déjà bâtis sur la carte, avec leur maison de commerce, `role: "trade"`).
2. Dans la fenêtre de la mairie, chaque village connu a un bouton « Tracer un chemin ». Le jeu trace un chemin de terre de 1 case de large, de la ville jusqu'à la porte de la maison de commerce. Il pose des nœuds réguliers, pour que la ville puisse plus tard l'élargir à 2 cases et construire le long.
3. Dans un quartier de stockage, un bloc nouveau : le **Comptoir**. Un seul par quartier de stockage. Il ouvre l'onglet « Commerce » dans la fenêtre du quartier.
4. Dans cet onglet, le joueur ouvre des routes vers les villages reliés par un chemin. Une route demande au moins un travailleur ; on peut en mettre plusieurs. Les limites se règlent ici.
5. Le marchand part du comptoir, va à la maison de commerce, revient avec les marchandises. Quand l'onglet est ouvert, le chemin parcouru se voit sur la carte.

## La mécanique
- Un voyage : le marchand prend au départ ce que le village veut (`wants`) dans les réserves reliées, et rapporte ce qu'il donne (`gives`) × le rang du village (au moins 1). « Envoyer du monde » reste, et fait monter ce rang.
- La route attend, sans rien perdre, si : pas de chemin, pas de travailleur, `wants` manquant, toutes les marchandises à leur limite, réserves pleines.
- Limite par marchandise et par route : `null` = automatique (`pileLimit`, limits.ts). Une limite réglée à la main n'est jamais écrasée. Au-delà, la marchandise reste au village.
- Garde : le marchand ne prend jamais `wants` sous une réserve de sécurité de 20 pièces de chaque (réglable).
- Places : 1 marchand par route au départ, `TRADERS_MOST` = 4 par route, 6 par comptoir.
- Optimisation : le chemin est calculé UNE fois, gardé tant que les chemins ne changent pas ; on n'en garde que la longueur et la durée. La simulation ne déplace pas le marchand case par case : elle connaît l'heure de départ et de retour. Sa place à l'écran se calcule depuis l'heure, comme dans roadTrips.ts.
- Plus aucun cadeau gratuit quand la règle du commerce est là (`settings.trade`). Absente : le jeu se comporte comme avant.

## Les noms (à respecter à la lettre)
- Bloc : id `trade`, nom « Comptoir », dans `grow_store2`, `grow_stone`, `grow_store4`, `grow_store5` ; `most: 1`. Bâtiment de la partie : `tradepost`, `role: "trade"`.
- Module : `libs/engine/game/tradeRoutes.ts` (pur). État : `Placed.trade?: TradeRoute[]` sur le comptoir.
```ts
interface TradeRoute { village: string; workers: number; limits?: Record<string, number>; keep?: number; trips?: { out: number; back: number; load: Stack[] }[] }
interface RouteView { village: string; name: string; at: Point; linked: boolean; tiles: number; seconds: number; wants: Stack[]; gives: Stack[]; workers: number; most: number; limits: { item: string; limit: number; auto: boolean; have: number }[]; perMin: Stack[]; why: Why | null }
tradeViews(s, rules, post, view): RouteView[]     // tous les villages connus, ouverts ou non
tradePath(s, rules, post, village, view): Point[] | null   // le chemin gardé, pour le dessin
tradersAt(s, rules, view): { x; y; turn; loaded: boolean; post: number; village: string }[]   // d'après l'heure
canTrace(s, rules, village, view): Why | null
```
- Actions : `{ type: "traceRoad"; id: string }` (id du village), `{ type: "tradeRoute"; id: number; village: string; workers: number; limits?: Record<string, number | null>; keep?: number }` (workers 0 : la route est fermée).
- Événements : `roadTraced { id, tiles }`, `tradeBack { id, village, got }`.

## Qui fait quoi (jamais le fichier d'un autre)
- **Moteur** : `libs/engine/game/**` (sauf `mayor/`, `cityMayor/` avant la 2e étape), `agent-tools/archive/seven-ages/`, `iso-config/game-rules/` par les outils.
- **Dessin** : `voxelBuilding/kits/`, `building/grow/families/storeKinds.ts`, `storeGraph.ts` et les fichiers du dessin seulement.
- **Fenêtre** : `apps/game-iso2/web/**`, `libs/web/gameUi/**`.
