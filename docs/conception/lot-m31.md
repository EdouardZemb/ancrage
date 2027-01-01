# Lot M31 : les schémas et l'écoute comptent dans la journée (ancrage#457)

Répondre à un schéma mettait tous ses points dans les révisions d'un coup, parfois une trentaine. L'écoute,
elle, prenait les plus anciennes échéances de tout le cours : elle raccourcissait peu la séance à l'écran.
Demande : EdouardZemb/ancrage-donnees#403.

Le lot tient en une PR, sans plan à part. **Le comportement est fixé par le code et les tests.**

## Les décisions

- **M31-D1. Dix points neufs par jour, tous schémas confondus** (`POINTS_NEUFS_PAR_JOUR`,
  `src/domaine/seances/points-etales.ts`). On répond à autant de points qu'on veut, et toute réponse va au
  journal comme avant ; c'est l'entrée dans les révisions qui s'étale. Un prétest et un examen n'y comptent pas.
- **M31-D2. La file suit l'ordre où les points ont été vus**, et ses jours se suivent : ceux d'hier passent
  avant ceux d'aujourd'hui. L'échéance d'un point en attente recule d'autant de jours que son entrée. Un point
  revu un autre jour est déjà en révision : il garde la sienne. Aucune échéance ne recule jusqu'au jour de
  l'examen. Rien au journal ni au serveur : la règle se recalcule depuis les réponses, la même sur deux
  appareils, et « Heute », l'état du matin et les sept jours à venir lisent les mêmes états
  (`src/client/cours/points-du-cours.ts`).
- **M31-D3. L'écran des schémas le dit** : combien de points sont entrés aujourd'hui, et combien viendront les
  jours suivants. Rien tant qu'il n'y a rien à dire, ni dans la vue d'étude, qui reste entière et muette.
- **M31-D4. L'écoute prend d'abord ce que pose la journée**, dans son ordre : la suite de la série ouverte,
  puis les dues du jour, puis les autres échéances, les plus anciennes d'abord.
- **M31-D5. Une carte jugée à l'écoute ne revient pas à l'écran le même jour**, même manquée : elle revient le
  lendemain, et la ligne du jour la compte. Au retour de l'écoute, la série commencée se recompose sans elle ;
  jugée sur un autre appareil, elle la quitte dès que la réponse arrive.
  Écoutée sans verdict, une carte ne compte pas, et la série reste telle quelle.

## Les limites

- L'élève simulée et les mesures de l'outillage (`memoire/projection`) n'étalent pas les points.
- Les points vus avant ce lot s'étalent aussi, s'ils n'ont été répondus qu'un seul jour : une grande file
  d'hier s'allège d'elle-même à la mise à jour.
- L'essai sur un téléphone Android, au staging, écoute écran verrouillé comprise, reste à faire.
