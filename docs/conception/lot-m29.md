# Lot M29 : un examen laissé vide ne compte pas (ancrage#455)

Un examen commencé puis oublié se rendait tout seul à la fin de son temps, sans une réponse : il donnait la
note la plus basse, et toutes ses questions entraient au journal comme des fautes, donc dans les révisions.
Demande : EdouardZemb/ancrage-donnees#403.

Le lot tient en une PR, sans plan à part. **Le comportement est fixé par le code et les tests.**

## Les décisions

- **M29-D1. Vide veut dire : aucune réponse du tout.** `sansAucuneReponse` (`src/domaine/seances/examen.ts`) :
  ni option choisie, ni saisie. Un champ vide ou fait d'espaces n'est pas une réponse ; une saisie en cours
  quand le temps finit en est une. Alors rien ne va au journal, ni réponses, ni examen, que la personne rende
  ou que son temps finisse : aucune note, aucun palier jugé, et l'invitation à un examen blanc (M27) n'est pas
  repoussée. Une seule réponse suffit pour que tout compte comme avant.
- **M29-D2. L'écran le dit.** Avant de rendre, la liste des questions prévient que l'examen ne comptera pas.
  Après, une phrase le rappelle au-dessus des réglages, et l'on commence le suivant de là. Un palier se
  propose encore, sauf si l'on venait en passer un autre (M26).
- **M29-D3. L'étape d'historique se défait comme à une remise** (U3-D4) : une fois si l'examen est ouvert,
  jamais s'il était déjà quitté. Un second toucher, ou le chrono pendant la remise, ne fait rien de plus.
- **M29-D4. Les examens vides d'avant restent** : le journal ne fait que s'allonger (invariant du journal), et
  leurs questions sont déjà revenues dans « Heute ».

## Les limites

- Un examen où une seule question a reçu une réponse compte entier, les autres comme fausses.
- L'essai sur un téléphone Android, au staging, reste à faire.
