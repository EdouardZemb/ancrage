# Lot M21 : naviguer librement dans les fiches (ancrage#224)

Le lot M21 laisse aller d'une étape à l'autre dans une fiche ouverte, avant comme après sa
correction, sans perdre ce qui est saisi. Avant lui, une fiche à venir n'avançait que par « Weiter »,
et une fiche corrigée n'avançait qu'une fois l'étape finie. Constat :
EdouardZemb/ancrage-donnees#303.

Le lot a tenu en une PR, ancrage#225, sans plan ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.**

## Les décisions

- **M21-D1. Une seule navigation** pour la fiche à venir et la fiche corrigée
  (`src/client/cours/feuilles/Etapes.tsx`) : une barre qui mène à chaque étape et au dernier écran, et
  un pied « Zurück » et « Weiter », que l'étape soit finie ou non.
- **M21-D2. L'état d'une étape** (ouverte, entamée, faite) se dérive de ses éléments
  (`src/domaine/feuilles/avancement.ts`), sans rien de neuf de gardé : des saisies pour une fiche à
  venir, des réponses jugées pour une fiche corrigée.
- **M21-D3. Une tâche garde son état jusqu'à la sortie de la fiche**, un mot tapé sans « Prüfen »
  compris. Une réponse jugée le reste, et n'entre pas deux fois au journal.
- **M21-D4. Le dernier écran nomme les étapes encore ouvertes**, et n'empêche ni « Abgeben » ni de
  quitter. « Weiter ausfüllen » rouvre la première étape qui n'est pas finie.
- **M21-D5. La mise à jour de l'application attend** tant qu'une saisie n'est pas vérifiée, même dans
  une étape quittée ; une tâche faite ne la retient plus.

## Ce qui a été essayé

- **Au staging**, dans un navigateur de bureau : une fiche à venir et une fiche corrigée, aller,
  retour, saut et dernier écran.
- **En local**, sur un Pixel 7 simulé et le cours de l'instance : toutes les étapes de toutes les
  fiches, dans les deux sens, et la barre la plus longue défilée au doigt.
- Pas sur un vrai téléphone. Le lot est en prod depuis la `v0.28.0`, le 26/12/2026.

## Les limites

- Sur une fiche corrigée, une étape remplie sans « Prüfen » reste marquée « ouverte ».
- Quitter une fiche corrigée oublie ce qui n'a pas été vérifié ; une fiche à venir garde tout.
- Le bouton « retour » du téléphone ferme la fiche, il ne remonte pas d'une étape.
