# Lot V2 : l'ordre libre et la graphie exacte des trous (ancrage#433)

Le lot V2 finit ce que le lot V1 ([`lot-v1.md`](lot-v1.md)) a commencé : une phrase à trous ne refuse
plus une réponse juste donnée dans un autre ordre, et ne confond plus deux lettres quand la question
porte sur elles. **Le comportement est fixé par le code et les tests.** Le lot n'a pas eu de plan :
une seule PR, sans écran, route ni dépendance.

## Les décisions

- **V2-D1. La clé `ordre_libre`**, sur une phrase d'au moins deux trous, avec ou sans `liste` : chaque
  réponse doit être donnée quelque part, une fois, et une variante suit sa réponse. L'analyse refuse
  deux trous qui admettent la même réponse, à la forme où les saisies se comparent (à l'identique avec
  une `liste`) : aucune saisie n'en vaut alors deux, et le jugement n'a pas d'appariement à chercher. La clé vaut pour toute la phrase.
- **V2-D2. La clé `exacte`**, sur une phrase qui se tape : ses trous se comparent par
  `egalOrthographe`, la règle du genre `orthographe`, au lieu de `formeDuTrou`. Une seule règle stricte,
  donc : la casse y compte, et une majuscule admise s'écrit dans `variantes`. Refusée avec une `liste`.
- **V2-D3. Les deux clés** ne valent que `true`, et le client les lit sans rigueur. Elles vont au cours
  servi, à l'instantané de référence et à la liste à relire. Le cours d'exemple porte chacune.

## Les limites

- Un ordre libre entre une partie seulement des trous d'une phrase n'existe pas.
- La correction montre les réponses dans l'ordre de la fiche, sans dire que l'ordre est libre.
- Un cours monté ne reçoit ces clés qu'à la version qui suit celle qui les connaît (invariant 8).
