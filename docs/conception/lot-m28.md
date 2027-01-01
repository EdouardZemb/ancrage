# Lot M28 : choisir jusqu'à deux heures par jour (ancrage#454)

Le temps au plus par jour s'arrêtait à 45 minutes : une personne qui révise davantage ne pouvait ni
fixer une journée d'une heure, ni en décider une plus longue. Demande : EdouardZemb/ancrage-donnees#403.

Le lot tient en une PR, sans plan à part. **Le comportement est fixé par le code et les tests.**

## Les décisions

- **M28-D1. Les durées** sont 15, 30, 45, 60, 75, 90 et 120 minutes (`MINUTES_PAR_JOUR`), dans tous les
  cours, au même panneau de « Heute » et sous l'estimation de l'examen. Au départ, rien n'est choisi : la
  journée garde sa taille habituelle (M22-D9). Revoit M22-D4.
- **M28-D2. Un maximum, jamais un objectif.** Une journée qui a moins à donner finit plus tôt. Un jour
  libre ou de pause ne donne rien de neuf, quelle que soit la durée.
- **M28-D3. Dès le jour même.** Une durée plus longue que l'habitude ouvre sa place aussitôt.
- **M28-D4. Le choix reste sur l'appareil**, comme avant. Une version qui ne connaît pas une durée reprend
  « Wie gewohnt », sans erreur : le retour arrière ne demande rien.
- **M28-D5. Les durées se rangent côte à côte**, « Wie gewohnt » seul sur sa ligne : huit lignes
  auraient repoussé le bas du panneau hors de l'écran.

## Les limites

- L'essai sur un téléphone Android, au staging, reste à faire.
- La règle qui choisit quoi garder quand tout ne tient pas est celle du lot M25, inchangée.
