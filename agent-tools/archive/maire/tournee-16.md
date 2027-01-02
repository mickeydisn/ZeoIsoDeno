# Tournée 16 : suivi (2026-12-31)

But : appliquer les nouvelles règles (`propositions/`), une tournée de 12 terrains, voir si le maire et les règles tiennent.

## Fait
- Règles appliquées avec le changement de moteur (commit « Nouvelles règles d'équilibre appliquées »). Pour annuler : `git revert` de ce commit.
- Corrigé dans les règles AVANT de jouer (vu par `rules_reach_test`, `research_costs_test`, `objectives_test`, pas par `controle.ts`) :
  batterie retirée des blocs `power6`, `lab6` et de l'agrandissement de l'âge 6 (la batterie vient après eux : cercle, âge 6 impossible) ;
  traverses retirées de la centrale ; bronze du beffroi redevenu cuivre (son foyer n'est demandé par aucune quête) ;
  `chambre_froide`, `piece_cinema6`, `piece_brain6` attendent `batteries` (leurs bandes en demandent).
- La fenêtre « Envoyer du monde » montre les quantités d'un voyage (elle montrait l'ancien multiplicateur).
- Villes figées : 2 alertes de plus (corde, résine fermées à un seul relevé) ; passager, la demande a changé.
- `rules_test` (texte de la fixture, `history`) échouait déjà avant.

- Essai court (4 terrains, âges 1 à 4 finis, maire d'avant) : rien de cassé. Âge 2 : 86 à 136 min, âge 3 : 96 à 146.
- Deux corrections du maire avant la tournée : ce qui dort ne coûte que le trajet ; pas de recherche sur un bien fait main sans ses matières.
- Journal ajouté : `echanges.jsonl` (agent-tools/mayor/play/longGame/trade.ts), lu par `roundTrade.ts` ; `villageWeights.ts` montre comment le maire pèse un échange.

## Résultat
- Tournée telle que jouée : 0 ville sur 12 à l'âge 7, toutes arrêtées à l'âge 5. Cause : la première halle (`hall5`) coûtait une caisse, la caisserie est dedans.
- Règle corrigée (bf6510fe2), puis les 12 villes reprises (5 de leur arrêt, 7 du début de l'âge 5) : 12 sur 12 à l'âge 7.
- Îles 2, seconde panne à l'âge 6 (résine sans place) : règle générale du maire, `mayor/act/giveWay.ts`. La récolte à la main a été essayée et retirée, sur demande.
- Radio et batterie (âge 6) : 30 à 45 min d'attente dans plusieurs villes, qui passent seules ; connu avant ces règles, non touché.

## Où sont les parties (local)
`parties/runs/tournee-16` : la tournée. `parties/runs/tournee-16-reprises` : les mêmes villes, bout à bout jusqu'à l'âge 7 (`LISEZ.md`).
`roundTrade.ts` compte mal les âges 4 et 5 des reprises (départ au changement d'âge) : les durées du rapport sont recomptées depuis `etapes.jsonl`.
Tables : `parties/tables/tournee-16.md`, `ressources-tournee-16.md`, `ressources-tournee-16-reprises.md`.

## Reste
Une deuxième tournée neuve, au choix du propriétaire. Avant : batterie et radio commencées plus tôt ; charnières de l'âge 3 ; dépêches de l'âge 6.
