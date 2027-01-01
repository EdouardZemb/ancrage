# Lot M30 : une carte difficile à côté de sa jumelle (ancrage#456)

Quelques cartes qui ne rentrent pas prennent une grande part des réponses. Souvent, elles se confondent avec une
autre : la correction la nommait en une ligne, sous l'aide, facile à passer. Demande :
EdouardZemb/ancrage-donnees#403.

Le lot tient en une PR, sans plan à part. **Le comportement est fixé par le code et les tests.**

## Les décisions

- **M30-D1. Côte à côte, pour une carte difficile seulement.** Une « rebelle » (M6) dont le cours déclare la
  jumelle (`confondu_avec`) montre les deux cartes en deux colonnes, le terme puis sa définition, quel que soit
  le sens posé : après une saisie fausse, et au verso d'une carte retournée, que la personne juge ensuite, points
  à cocher compris. L'aide de la carte, qui dit ce qui les distingue quand le cours l'écrit, reste au-dessus.
- **M30-D2. Ailleurs, rien ne change** : une carte qui n'est pas difficile, ou juste à la saisie, garde la ligne
  « À ne pas confondre avec » ; une carte sans jumelle garde sa correction. Le format des contenus est le même.
- **M30-D3. Pas de limite par jour.** La fiche demandait au plus vingt cartes difficiles par jour, si une
  simulation y gagnait. Elle n'y gagne pas assez ; décidé le 01/01/2027.

## La simulation

Une élève inventée, calée sur l'écart entre FSRS et les vraies réponses de la classe, à 45 minutes par jour
jusqu'à l'examen : 91 % des cartes sues ce jour-là sans limite, et un point de plus au mieux avec vingt cartes
difficiles par jour. Un premier calcul donnait de quatre à sept points ; son élève oubliait bien plus vite que la
classe. Une limite aurait retenu des cartes dues, avec une phrase de plus à l'écran, pour ce seul point.

## Les limites

- Seule une jumelle déclarée dans le cours se montre : deux cartes confondues sans ce lien ne se voient pas.
- L'essai sur un téléphone Android, au staging, reste à faire.
