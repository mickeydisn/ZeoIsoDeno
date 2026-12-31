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
- Journal ajouté : `echanges.jsonl` (longGame/trade.ts), lu par `roundTrade.ts` ; `villageWeights.ts` montre comment le maire pèse un échange.

## En cours
- Tournée de 12 terrains, 12 à la fois, `parties/runs/tournee-16`. Ne rien changer aux règles ni au code pendant ce temps.

## Reste
Lecture, corrections, `tournee-16.html`, mémoires.
