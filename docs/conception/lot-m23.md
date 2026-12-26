# Lot M23 : remplir la fiche en entier avant de voir sa correction (ancrage#241)

Le lot M23 cache la correction d'une fiche tant que la personne ne l'a pas remplie une fois en entier.
Avant lui, une fiche corrigée se jugeait question par question dès le premier geste. Demande :
EdouardZemb/ancrage-donnees#303.

Le lot a tenu en deux PR, ancrage#244 et ancrage#247, sans plan ; ce document en garde les décisions.
**Le comportement est fixé par le code et les tests.**

## Les décisions

- **M23-D1. La correction est fermée** tant qu'aucun élément de la fiche n'a de réponse au journal, et
  que la fiche n'est pas rendue sur ce téléphone (`src/domaine/feuilles/premier-passage.ts`). Rien de
  neuf n'est gardé : une fiche entamée avant ce lot a donc sa correction ouverte.
- **M23-D2. Le premier passage prend l'écran de la fiche à venir** (`RemplirFiche.tsx`), sur une copie
  de la fiche sans ses réponses. Les choix y sont mélangés, toujours de la même façon.
- **M23-D3. « Weiss ich nicht » remplit un élément**, et se juge faux. Il s'offre seulement là, car une
  fiche à venir peut se rendre incomplète.
- **M23-D4. « Abgeben » s'offre une fois tout rempli**, et range une réponse ordinaire par élément, à
  l'heure du geste : elles comptent dans les révisions, au contraire du mode `anticipee`. Une question
  ouverte se juge ensuite, depuis « Ergebnis », la réponse sous les yeux.
- **M23-D5. Une fiche à venir commencée, pas rendue** n'est plus jugée à l'arrivée de sa correction : on
  la finit d'abord. Rendue, elle l'est comme avant (ADR-0015).
- **M23-D6. Le Quiz et la Prüfung** ne tirent que des fiches dont la correction est ouverte : ils en
  donneraient sinon la réponse.
- **M23-D7. Les saisies restent sur le téléphone** jusqu'à « Abgeben » ; la notice le dit. « Ergebnis »
  montre ce qui vient d'être rendu, de mémoire : rouvert plus tard, il ne l'a plus.

## Ce qui a été essayé

- **En local**, sur un Pixel 7 simulé et le cours de l'instance : les douze fiches corrigées, remplies de
  « Weiss ich nicht » et rendues ; chacune donne une faute par élément, et aucune réponse juste.
- **Au staging**, dans un navigateur de bureau : une fiche corrigée ouverte, commencée, quittée, reprise,
  puis vidée. « Abgeben » n'y a pas été touché : ses réponses seraient restées au journal du compte.
- Pas sur un vrai téléphone.

## Les limites

- Le cours part au téléphone avec ses corrections : l'écran les cache, il ne les protège pas.
- Une fiche commencée ne se reprend pas sur un autre appareil.
- Le premier passage est long : les fiches de l'instance ont de 64 à 157 éléments.
- « Neu beginnen » et « Fehler wiederholen » corrigent toujours question par question.
