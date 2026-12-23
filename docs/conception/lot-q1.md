# Lot Q1 : une question trop pauvre en choix se signale, et la Prüfung passe par la mutation (ancrage#164)

Le lot Q1 (issue ancrage#164) fait dire à `contenus:verifier` qu'une question se devine faute de
choix, et fait entrer dans la mutation le code qui compose et corrige la Prüfung. Un exercice à une
option, un chapitre de deux cartes ou une liste de deux mots passaient sans un mot ; dans `examen.ts`,
27 mutants vivaient sans qu'aucun test ne les voie.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** Rien ne change pour l'apprenante : le lot n'appelle
ni étiquette, ni essai sur un téléphone. L'implémentation et la revue finale sont ancrage#162.

## Les décisions

- **Q1-D1. Trois options au moins**, partout : c'est la règle du QCM d'une feuille, qui en a 3 ou 4.
  Un schéma de trois points, un article parmi trois ne sont donc pas signalés.
- **Q1-D2. Un avertissement, pas une erreur.** `contenus:verifier` l'écrit après ceux des notions
  (N1-D6), avec le nombre total, et rend 0. Il ne l'écrit que sur un contenu valide. Le démarrage du
  serveur et `verifier-contenu` n'en disent rien : un cours pauvre se met en ligne.
- **Q1-D3. Le compte vient des fonctions qui tirent les options**, sur le cours tel qu'il est servi
  (`src/domaine/seances/choix-pauvres.ts`). Le contrôle suit donc leurs règles quand elles changent.
- **Q1-D4. Une carte se juge dans son chapitre**, et dans chaque sens : le Quiz, et une Prüfung d'un
  seul chapitre, sont les cas les plus pauvres.
- **Q1-D5. Ce qui n'est pas jugé** : le vrai/faux, où deux options sont voulues ; le QCM d'une feuille
  et la question sur un texte, dont le schéma fixe les distracteurs ; un classement et un appariement,
  dont les catégories et les paires sont celles du papier ; une fiche à venir, que sa correction fera
  juger ; un morphème qu'aucun mot n'emploie, et un mot que la Prüfung ne tire jamais.
- **Q1-D6. Un message ne cite aucun texte du cours** : le fichier, le lieu, le sens et les comptes. Des
  options que toute une famille d'exercices partage se disent une fois.
- **Q1-D7. La mutation** prend `examen.ts`, `exercices.ts`, `poids.ts`, `schemas.ts`, `textes.ts` et
  `choix-pauvres.ts`. `quiz.ts` y est entré par le lot F2, qui l'a réécrit (ancrage#146).

## Ce que les revues ont trouvé

- **La revue finale** (sept constats) : une annotation de Stryker taisait un mutant que sa raison ne
  nommait pas (LE-44) ; le classement manquait à la liste de ce qui n'est pas jugé ; des questions
  jamais posées étaient signalées, et une famille l'était une fois par exercice.
- **La relecture automatique de la PR** : un mot était signalé dans un cours dont la Prüfung ne tire
  aucun mot. Corrigé à la clôture.

## Les limites

- Le contrôle compte les options ; il ne dit pas si elles sont plausibles. C'est l'objet du lot F2.
- Les écrans du Wortbaukasten (`mots.ts`) et la construction des séances de cartes (`cartes.ts`)
  restent hors de la mutation.
