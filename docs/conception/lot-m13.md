# Lot M13 : l'application suit la classe (ancrage#188)

« Heute » sert d'abord l'étape que la classe étudie, le Lernplan devient un point de départ, et la
Prüfung n'interroge au départ que sur ce qui est ouvert.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#189, l'implémentation ancrage#190.

## Les décisions

- **M13-D1. L'ordre des cartes neuves** (`unitesDuPlanning`). Les étapes ouvertes, de la plus récente
  à la plus ancienne ; le même jour, la dernière du planning d'abord, celle qu'`etapeEnCours` rend.
  Un module cité deux fois prend le rang de l'étape la plus récente. Puis les modules qu'aucune
  étape ne nomme. Cela remplace l'ordre de B-D2, et « le retard passe en tête » de B-D5 (lot M4) ; le
  rythme, le plafond et l'horizon (B-D3, B-D4) ne changent pas. Une simulation sur un gros cours,
  dix cartes par jour, a comparé trois ordres. L'étape en cours puis le retard le plus ancien laisse
  tomber une étape courte dès que la suivante s'ouvre ; la plus récente d'abord finit la dernière
  étape de cours en deux semaines, contre 0 % avec l'ordre d'avant. Le nombre de cartes jamais vues à
  l'examen est le même dans les trois : il tient au plafond.
- **M13-D2. Le Lernplan.** À l'ouverture, l'étape en cours vient au milieu de l'écran si elle n'y est
  pas en entier, une seule fois, par le défilement de la page : `scrollIntoView` et `focus()`
  déplaceraient le point de départ du clavier. « Lernen » ouvre les Karteikarten sur le premier
  chapitre de l'étape qui a une carte neuve au sens choisi, sinon sur le premier ; une étape sans
  carte n'a pas de bouton ; une étape à venir en a un, car rien n'est bloqué.
- **M13-D3. Le retard d'avant l'arrivée.** Une étape déjà dépassée au départ du planning (le jour du
  premier événement, ou aujourd'hui sans journal) ne chiffre plus son retard : « Vor deinem Start:
  kommt nach und nach in «Heute» ». Les autres le chiffrent comme avant.
  Depuis le lot M22, au but « à jour », elle dit que ses cartes viennent quand on rattrape aussi le reste ;
  M25-D11 (lot M25) ne garde cette phrase que là où ces cartes attendent vraiment ce choix.
- **M13-D4. Les chapitres de la Prüfung.** Au départ, ceux qui ne sont pas fermés, tous avant la
  première ouverture ou sans planning, et ils suivent le planning. Un choix de la personne se marque
  par `chapitresChoisis`, comme `saisieChoisie` (M5-D6). Une liste gardée sans marque n'est pas un
  choix : une version d'avant la gardait en entier dès qu'un autre réglage changeait. « Bisher
  behandelt » revient au départ.
- **M13-D5. Les autres modules de la Prüfung.** Les schémas, les textes, les exercices et les fiches
  d'une étape à venir sortent du tirage, et du libellé de la case, tant qu'aucun chapitre à venir
  n'est coché. `composerExamen` ne change pas : il reçoit un cours sans eux.
- **M13-D6. L'accueil.** Tant que le journal du cours est vide, une phrase au-dessus de la première
  question. Rien n'est gardé.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
