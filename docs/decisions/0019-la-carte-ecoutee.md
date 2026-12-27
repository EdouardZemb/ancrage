# ADR-0019 — La carte écoutée : un mode au journal

- **Statut** : accepté le 2026-12-27
- **Contexte amont** : lot AD4, l'utilisation vue de l'administration ; ADR-0013 (le mode d'une
  réponse) ; lot E1, dont il amende la décision E1-D8 (une carte jugée à l'écoute est une carte
  retournée).

## Contexte

L'administration dit combien de personnes se servent de chaque fonction, pour savoir quoi améliorer ou
retirer. Le journal suffit pour toutes, sauf une : une carte révisée à l'écoute y entre comme une carte
retournée, et rien ne les distingue.

## Options

1. **Un mode de plus, `ecoutee`**, sur la réponse que l'écoute range déjà.
2. **Un compteur à part**, sans personne. Il ne dirait pas combien de personnes écoutent, seulement
   combien de fois, et demanderait une table, une route et une file hors ligne de plus.
3. **Ne pas mesurer l'écoute.** C'est la fonction dont l'usage est le moins connu.

## Décision

**Option 1.** `ecoutee` est un geste, et rejoint `MODES_DE_REVISION`
(`src/domaine/journal/evenement.ts`) : la réponse compte comme une révision, exactement comme une carte
retournée.

- **Deux versions** (invariant 8, comme les ADR-0013, 0014, 0015 et 0018). La version N l'accepte et la
  compte ; l'écoute range encore `retournee`. La version suivante l'émet, et ne se pose qu'une fois N en
  service en prod.
- **`v` reste à 1**, le mode reste facultatif, et les réponses d'avant restent `retournee`.

## Conséquences

- **Le seuil du retour arrière.** Une fois la version suivante en ligne, le serveur ne redescend plus
  sous la version N : un serveur d'avant refuserait tout lot qui porte ce mode. La version suivante écrit
  ce seuil dans `docs/exploitation.md`.
- **La notice change à la version suivante** : elle ajoute la carte écoutée aux manières de répondre.
- L'écran ne montre l'écoute qu'une fois une réponse de ce mode reçue.
- **Difficile à changer** : la valeur `ecoutee`, une fois émise.

## Confirmation

- `src/domaine/journal/evenement.test.ts` : la liste fermée des modes, et ce qui est hors des révisions.
- `src/domaine/utilisation.test.ts` : l'écoute se compte à part des cartes.

## Révision

À rouvrir si l'écoute gagne un autre geste que « je savais » et « à revoir ».
