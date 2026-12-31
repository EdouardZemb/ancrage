# Lot M27 : voir venir l'examen (ancrage#449)

Le lot M27 vient d'une étude de la mémoire et de l'endurance (ancrage-donnees#335, propositions 6 et 8). Une
personne qui révise des mois pour un examen ne savait ni si son rythme suffisait, ni quelles semaines seraient
chargées, et rien ne l'invitait à un examen blanc. Rien ne change au journal, à l'API ni au format.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#450 ;
l'implémentation, ancrage#452.

## Les décisions

- **M27-D1. L'estimation mène les journées une à une**, de ce jour à la veille de l'examen, par les fonctions que
  « Heute » et les sept jours emploient déjà : la taille d'une journée, la part gardée à l'étape, les plus fragiles
  d'abord, la dernière révision. Elle compte tout ce qui revient dans « Heute », schémas et exercices compris,
  car ils prennent de la place ; mais la part sue ne se lit que sur les cartes, au sens choisi.
- **M27-D2. Une révision réussit avec la probabilité que donne FSRS ce jour-là** ; une carte neuve, comme les
  premières réponses de la personne. Une faute se reprend le jour même. Le hasard part toujours de la même graine :
  le même journal, les mêmes réglages et le même jour rendent la même estimation.
- **M27-D3. Ce qui est déjà fait aujourd'hui compte.** Le premier jour, la journée ne garde que la place qui lui reste.
- **M27-D4. Les deux parts, aujourd'hui et à l'examen, s'arrondissent vers le bas, de 5 en 5** : une annonce trop
  haute coûte plus qu'une annonce prudente.
- **M27-D5. La charge est la même simulation, sans limite de temps** : ce qui est dû se fait le jour même. Une
  semaine va du lundi au dimanche ; sa barre est la moyenne de ses jours de révision, jours libres exclus. Elle se
  compare au temps de la personne dans l'unité affichée : des minutes, ou des éléments sans rythme connu.
- **M27-D6. Le détail suit les paliers du programme** (M26), par les modules que leurs étapes citent. Une carte
  d'aucun palier ne compte qu'au total. Sans palier, le total seul.
- **M27-D7. Les réglages du but et du temps sont sous l'estimation**, dans « Fortschritt » : le panneau de
  « Heute », tel quel. Un choix y change l'estimation sous les yeux ; celle d'avant reste, le temps du calcul.
- **M27-D8. Le calcul se fait par morceaux de quelques millisecondes**, après l'affichage. Quitter l'onglet
  l'arrête ; fini, il se garde pour le cours ouvert (H2-D6).
- **M27-D9. L'invitation est une suite de séance de plus** (U2-D31), avant la fiche et le programme. Une étape de
  révision sans examen rendu depuis son ouverture l'appelle ; sinon, 28 jours depuis le dernier examen ou la
  première réponse. Un examen de palier compte comme un examen. L'examen du cours passé, elle ne vient plus.
- **M27-D10. « Pas maintenant » se range avec les préférences du cours**, sur l'appareil, pour sept jours. Le
  bouton de l'invitation remet au départ les chapitres de l'examen : ceux qui sont abordés.

## L'essai à rebours

Une élève inventée, sur un cours de quelque 5 000 questions de cartes, révise de la rentrée à l'examen. À quatre
dates, l'estimation avant arrondi se compare à la part qu'elle sait le jour venu, en pour cent.

| Sa mémoire | Par jour | Six mois avant | Quatre mois | Deux mois | Trois semaines | Le jour venu |
| --- | --- | --- | --- | --- | --- | --- |
| Celle du modèle | 30 min | 73,3 | 74,4 | 74,3 | 74,4 | 74,3 |
| Celle du modèle | 45 min | 92,7 | 93,6 | 93,7 | 93,6 | 93,7 |
| 30 % plus courte | 30 min | 72,7 | 73,7 | 72,9 | 72,7 | 70,5 |
| 30 % plus courte | 45 min | 89,4 | 87,8 | 87,6 | 87,5 | 85,3 |

L'écart est d'un point au plus si sa mémoire suit le modèle, et de deux à quatre points trop haut sinon.

Au processeur ralenti quatre fois, sur 15 273 réponses inventées, l'estimation arrive en trois secondes, et aucun
morceau ne bloque l'écran plus de 50 ms.

## Les limites

- L'estimation vaut ce que valent les réglages de FSRS du cours : ceux qu'on ajuste sur de vraies réponses
  (`memoire:ajuster`) la rendent plus juste, sans changer le code.
- Elle suppose que la personne fait sa journée, sans plus ni moins, chaque jour qui n'est pas libre.
- Les schémas, les mots et les exercices n'y entrent pas, et ce n'est pas une note.
