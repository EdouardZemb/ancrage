# Lot AD5 : l'usage de la classe, ce mois et le précédent (ancrage#474)

« Utilisation » (lot AD4) disait où en est la classe, pas si cela change. Pour chaque cours, elle compare
maintenant deux périodes de quatre semaines : de quoi décider, une fois par mois, ce qu'on garde, ce qu'on
corrige et ce qu'on retire. Le lot tient en une PR, sans plan à part. **Le comportement est fixé par le code et
les tests** ; le calcul est dans `src/domaine/utilisation-comparee.ts`.

## Les décisions

- **AD5-D1. Des semaines entières, du lundi au dimanche**, sans celle en cours. Les chiffres changent une fois par
  semaine : lus d'un jour à l'autre, leur écart ne montre pas ce qu'une personne vient de faire. Les dates ne se
  choisissent pas, pour la même raison.
- **AD5-D2. Les mêmes personnes des deux côtés.** Une moyenne porte sur celles qui ont répondu dans les deux
  périodes : une arrivée ou un départ ne passe pas pour un progrès. Chacune compte autant (AD4-D3). À moins de cinq,
  la moyenne ne sort pas du serveur ; une mesure qui manque à une personne ne compte pas cette personne, et
  redemande cinq personnes pour elle seule.
- **AD5-D3. La réussite est celle de la mémoire** : la première réponse du jour à une question vue un jour d'avant. Une
  reprise du même jour suit la lecture de la réponse, et ne dit rien de la mémoire.
- **AD5-D4. Une question difficile est manquée trois fois ou plus dans la période.** Ce n'est pas la carte difficile
  d'une élève (`rebelles`), qui demande de rejouer chaque journal.
- **AD5-D5. La part vue du programme se compte sur ce qui se pose seul** (`modulesDesPosables`), dans les étapes de
  cours ouvertes à la fin de la période. Elle peut donc baisser quand une étape s'ouvre. Un programme compté en
  semaines s'ouvre à un jour propre à chaque personne : il n'a pas de part.
- **AD5-D6. Les jours et les réponses comptent tout ce qui est répondu**, pré-test compris, comme l'activité ; la
  réussite et les questions difficiles, les seules révisions (AD4-D3). Les fonctions comptent toutes les personnes de
  chaque période, sous le masque de une à quatre.
- **AD5-D7. Le temps passé ne se montre pas** : la notice le promet. Elle dit maintenant que les chiffres d'ensemble se
  comparent d'un mois à l'autre.

## Ce qui a été mesuré

Au conteneur, sur une copie du cours de l'instance, avec douze personnes et 50 040 réponses inventées : la route répond
en 0,38 à 0,44 s, et en 0,52 s au premier appel ; elle en prenait 0,26 à 0,32 avant le lot. À 320 et 412 px, les
tableaux tiennent dans l'écran.

## Les limites

- Le tableau ne dit pas pourquoi un chiffre change : plusieurs lots, des vacances ou une étape neuve peuvent
  l'expliquer. Le bilan le lit avec ce contexte.
- Une petite classe qui révise par moments peut passer sous cinq personnes : l'écran le dit, et ne montre alors que
  les fonctions.
- L'essai sur un téléphone Android, au staging, reste à faire. Le staging n'a que le propriétaire : il y montre le
  tableau masqué, pas des chiffres.
