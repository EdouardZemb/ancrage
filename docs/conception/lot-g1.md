# Lot G1 : une porte refuse un survivant de Stryker sans raison écrite (ancrage#113)

Le lot G1 (issue ancrage#113) pose la porte du 3e constat du motif « valeur gardée sans test ni
mutant » (LE-29, LE-30, LE-35, `docs/registre.md`). Le seuil de 90 % laissait passer des survivants
sans que personne les juge ; la passe de `main` du 21/12/2026 en laissait 33, et un mutant sans
couverture. Une étape de `mutation.yml` refuse désormais tout mutant que rien ne tue et qu'aucune
raison n'accompagne sur sa ligne.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** Aucun résultat de l'application ne change : le lot
n'appelle ni étiquette, ni essai sur un téléphone. Le plan est ancrage#137, l'implémentation et la
revue finale ancrage#142.

## Les décisions

- **G1-D1. Ce que la porte refuse** (`scripts/survivants.ts`). Un mutant `Survived` ou `NoCoverage`.
  Un mutant `Ignored` dont la raison ne se retrouve pas dans une annotation `next-line` de la source
  qui nomme son mutateur : une raison absente (Stryker écrit « Ignored using a comment »), ou un
  mutant tu par la configuration (`excludedMutations`, `ignoreStatic`, un greffon). Une annotation
  sans `next-line`, ou qui nomme `all` : elle tairait plus que sa ligne ou que son mutateur.
- **G1-D2. Ce qui n'est pas un rapport refuse.** Un fichier absent, un JSON illisible, une forme
  inattendue, un rapport sans aucun mutant, un état inconnu ou `Pending`. `Killed`, `Timeout`,
  `RuntimeError` et `CompileError` passent.
- **G1-D3. Où elle vit.** Un script que `node` lance tel quel, comme `scripts/cours-absent.ts`, sur
  le rapport que le rapporteur `json` de Stryker écrit. Chaque groupe contrôle le sien.
- **G1-D4. Tuer avant d'annoter.** Un mutant qui nie une promesse écrite (un commentaire, une
  décision, un coût) se tue, même s'il ne change pas le résultat. Un repli que seul le typage demande
  se retire quand le code reste aussi clair. Le reste s'annote. Une annotation tait tous les mutants
  de son mutateur qui commencent sur la ligne : l'expression visée se met seule sur la sienne, ou la
  raison dit lequel est équivalent et quel test tue l'autre. L'opérande de gauche commence avec la
  condition entière et ne s'isole pas : il passe à droite avant d'être annoté.

La règle de méthode (une promesse « ne fait que… » ou de coût se garde par un test qui observe le
travail) est dans `CLAUDE.md`, « Méthode » : `docs/modele/methode.md` est géré par le modèle.

## Ce que les revues ont trouvé

- **La revue du plan** (huit constats) : l'annotation prévue dans `src/serveur/acces/index.ts`
  aurait aussi tu la suppression du contrôle des droits ; la porte admettait un mutant tu par la
  configuration ; un test annoncé ne tuait pas son mutant.
- **Les mutants posés dans la porte** (17, à la main) : deux survivaient, le refus tenait mais son
  message devenait faux.
- **La revue finale** (cinq constats) : l'annotation de `horizonDuRythme`, d'avant le lot, taisait
  onze mutants pour deux équivalents.

## Les limites

- La porte vérifie qu'une raison existe, pas qu'elle est vraie : la revue finale la juge.
- Une PR qui ne touche que `src/client/` ne lance pas la mutation. Un mutant du domaine que seul un
  test du client tue ne se verrait qu'à la passe du lundi.
- Le client, la mesure et le rapport de suivi restent hors de Stryker : leurs mutants se posent à la
  main.
- L'annotation de `src/domaine/cartes/saisie.ts` tient au texte que Stryker 10 met dans un tableau
  vide.
