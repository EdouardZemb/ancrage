# Lot G1 : une porte refuse un survivant de Stryker sans raison écrite (ancrage#113)

**Issue :** ancrage#113, milestone « Le parcours et la mémoire ». La porte du 3e constat du motif
« valeur gardée sans test ni mutant » (LE-29, LE-30, LE-35, `docs/registre.md`).

**Objectif.** Dans les fichiers que mute Stryker, un mutant que rien ne tue est tué par un test,
rendu impossible par un code plus simple, ou annoté sur sa ligne avec sa raison. Une étape de
`mutation.yml` lit le rapport JSON de Stryker et refuse le reste, en nommant le fichier, la ligne et
le mutateur.

**Le constat.** La passe de `main` du 21/12/2026 laisse 34 mutants : 33 survivants (29 dans
`src/domaine`, 4 dans `src/serveur/acces/index.ts`) et un mutant sans couverture. Dix annotations
`Stryker disable next-line` existent déjà, chacune avec sa raison.

**Exécution.** La compétence *superpowers* manque dans cette session : le plan s'écrit et s'exécute
à la main, une tâche à la fois, le test d'abord. Trois PR : ce plan ; l'implémentation, que la revue
finale relit avant sa fusion, ses corrections dans la même PR ; la clôture.

## Écarts à l'issue

Aucun écart à un critère. La règle de méthode du cinquième critère va dans `CLAUDE.md` (« Méthode »)
et non dans `docs/modele/methode.md`, qui est géré par le modèle.

## Les décisions

- **G1-D1. Ce que la porte refuse.** Un mutant `Survived` ou `NoCoverage`. Un mutant `Ignored`
  dont la raison ne se retrouve pas dans une annotation `next-line` de la source, au-dessus de lui,
  qui nomme son mutateur : c'est le cas d'une raison absente (Stryker écrit « Ignored using a
  comment »), et d'un mutant tu par la configuration (`excludedMutations`, `ignoreStatic`, un
  greffon). Une annotation sans `next-line`, ou qui nomme `all` : elle tairait plus que sa ligne ou
  que son mutateur, survivants à venir compris.
- **G1-D2. Ce qui n'est pas un rapport refuse.** Un fichier absent, un JSON illisible, une forme
  inattendue, un rapport sans aucun mutant, un état inconnu ou `Pending` : code 1. `Killed`,
  `Timeout`, `RuntimeError` et `CompileError` passent, comme dans le score de Stryker.
- **G1-D3. Où elle vit.** `scripts/survivants.ts`, lancé par `node` (Node 24 lit le TypeScript),
  comme `scripts/cours-absent.ts` ; son chemin de rapport par défaut est
  `reports/mutation/mutation.json`, un argument en nomme un autre. Le rapporteur `json` s'ajoute à
  `stryker.config.json`. Chaque groupe de `mutation.yml` contrôle le rapport qu'il vient d'écrire.
- **G1-D4. Tuer avant d'annoter.** Un mutant qui nie une promesse écrite (un commentaire, une
  décision, un coût) se tue, même s'il ne change pas le résultat. Un repli que seul le typage
  demande se retire quand le code reste aussi clair. Le reste s'annote. Une annotation couvre tous
  les mutants du même mutateur sur la ligne : l'expression visée est mise seule sur sa ligne quand
  elle voisine avec des mutants tués, et sinon la raison dit lequel est équivalent et quel test tient
  l'autre. Stryker compare la ligne où commence l'expression : l'opérande de gauche commence avec la
  condition entière, et ne s'isole pas. Il passe à droite avant d'être annoté.
- **G1-D5. Le comportement ne change pas.** Aucun fichier de `src/` ne change de résultat ; aucune
  version n'est à étiqueter pour ce lot, et rien n'est à essayer sur un téléphone.

### Les 34 mutants

| Lieu | Mutants | Sort |
|---|---|---|
| `cartes/saisie.ts` 58 | 1 | annoté, le repli `?? []` seul sur sa ligne |
| `feuilles/deroulement.ts` 91 | 2 | tués : un genre inconnu en modes `erreurs` et `nouveaux` |
| `feuilles/saisies.ts` 51 | 1 | tué : un `saisiA` qui ne se convertit pas en texte est ignoré, sans lever |
| `feuilles/saisies.ts` 129 | 1 | tué : avec une liste, l'option exacte (F1-D4) |
| `feuilles/saisies.ts` 134 | 1 | annoté : sortir du `switch` rend aussi `undefined` |
| `journal/evenement.ts` 105, 113 | 2 | tués : un examen qui porterait un `mode` |
| `journal/evenement.ts` 340 | 1 | annoté : à égalité, `egal` est posé et la place sautée |
| `progression/etat-tenu.ts` 135 | 1 | annoté : `NaN` et 0 laissent la même place au départage |
| `progression/etat.ts` 107 | 1 | annoté, seul sur sa ligne : `null <= jour` est faux |
| `progression/fsrs.ts` 99 | 2 | `at(-1) ?? local` remplace le test d'`undefined` ; `>=` annoté |
| `progression/fsrs.ts` 135 | 1 | tué : la carte neuve naît au jour de la réponse |
| `progression/ordonnanceur.ts` 75 | 1 | un `Set<string \| undefined>` remplace le test |
| `progression/reglages.ts` 39 | 5 | `typeof` retiré ; tués par un espion sur la bibliothèque |
| `seances/feuilles.ts` 72 à 74 | 4 | annotés : le défaut rend la même liste vide |
| `seances/heute.ts` 137, 138 | 5 | tués : le comparateur, exporté, éprouvé dans les deux sens |
| `acces/index.ts` 116 | 1 | le repli `''` retiré : `split` rend au moins un morceau |
| `acces/index.ts` 135 | 1 | tué : sans en-tête, le registre n'est pas interrogé |
| `acces/index.ts` 170 | 1 | une garde de type remplace les deux tests |
| `acces/index.ts` 205 | 1 | le `typeof` retiré : `Map.get(undefined)` ne trouve rien |
| `acces/index.ts` 207 | 1 | annoté, passé à droite de `peut`, qui refuse déjà un cours absent |

## Mécanismes annoncés

- `stryker.config.json:37` — `"reporters"` — la liste des rapporteurs, où `json` s'ajoute ; son
  fichier par défaut est `reports/mutation/mutation.json`
- `.github/workflows/mutation.yml:83` — `pnpm mutation --mutate` — écrit le rapport d'un seul
  groupe, que l'étape suivante lit dans le même job
- `src/domaine/acces.ts:70` — `cours === undefined` — `peut` refuse un cours absent, même au
  propriétaire
- `src/domaine/feuilles/correction.ts:32` — `avecListe ? saisie === attendue` — avec une liste, la
  comparaison est exacte, et tolérante sans elle

## Outils et cas limites

- Stryker — une annotation sans raison donne « Ignored using a comment » ; avec `: ` suivi de rien,
  la raison est vide et le mutant est éprouvé comme les autres — `une_annotation_sans_raison_est_refusee_sur_un_vrai_instrumenteur`
- Stryker — un mutant qu'aucun test n'atteint est `NoCoverage`, pas `Survived` —
  `un_mutant_sans_couverture_est_refuse`
- Stryker — une annotation sans `next-line` vaut jusqu'à la fin du fichier —
  `une_annotation_sans_next_line_est_refusee`
- Stryker — il lit une annotation dont le texte commence à la ligne qui suit `/*` —
  `une_annotation_sans_next_line_est_refusee`
- Stryker — il tait un mutant par sa configuration, avec une raison à lui —
  `un_mutant_ignore_sans_annotation_dans_la_source_est_refuse`

## Effets cherchés

- Tout survivant refuse — chaque PR qui touche un chemin de `mutation.yml`, Dependabot compris, et
  la passe du lundi — la passe de la PR d'implémentation est verte sur les deux groupes
- `scripts/survivants.ts` décide d'un contrôle — la liste `paths` de `mutation.yml` — le script y
  est ajouté avec les deux configurations de vitest, et la passe se relance quand ils changent
- Un test du client peut être le seul à tuer un mutant du domaine — une PR qui ne touche que
  `src/client/` ne lance pas la mutation — limite acceptée : la passe du lundi le montre, et la
  clôture l'écrit dans `docs/conception/lot-g1.md`
- Une promesse de coût se garde par un test qui observe le travail — `CLAUDE.md`, « Méthode » —
  relu à la revue finale, et `documentation.py --memoire` reste sous le budget
- Le rapport JSON s'écrit aussi au poste — `reports/`, déjà ignoré par git — `git status` reste
  propre après une passe

## Revues

- La revue finale : Tâche 3
- La relecture des corrections : Tâche 4

### Tâche 1 : la porte

- [ ] `scripts/survivants.test.ts` d'abord : sans survivant, chaque survivant annoté, un survivant,
  un mutant sans couverture, une raison absente ou vide, une annotation sans `next-line` ou `all`,
  un rapport absent, illisible, vide ou d'une autre forme, un état inconnu ; le code de sortie et le
  fichier, la ligne et le mutateur dans le message.
- [ ] `scripts/survivants.ts`, le rapporteur `json`, l'étape et les `paths` de `mutation.yml`,
  `tsconfig.json`, `docs/commandes.md`, la règle dans `CLAUDE.md`.
- [ ] Vérification : les tests, `types`, `lint`, `duplication` ; chaque condition de la porte
  retirée fait échouer un test.

### Tâche 2 : les 34 mutants

- [ ] Les tests qui tuent, chacun vu rouge sur son mutant ; les simplifications ; les annotations.
- [ ] Vérification : Stryker sur chaque fichier touché, puis la porte sur son rapport ; la suite
  entière.

### Tâche 3 : la revue finale

- [ ] Un agent qui n'a pas écrit le code relit la PR contre ancrage#113 : chaque annotation contre la
  promesse écrite, chaque simplification contre le comportement, la porte contre un rapport qui la
  tromperait.

### Tâche 4 : la relecture des corrections

- [ ] Les corrections relues sur la tête qui part ; les deux groupes de mutation verts en CI ;
  fusion.

### Tâche 5 : la clôture

- [ ] Le plan supprimé, ses décisions dans `docs/conception/lot-g1.md` ; `CHANGELOG.md` et
  l'« État » de `CLAUDE.md` ; le README relu ; les leçons du lot et l'état de LE-29, LE-30 et LE-35
  au registre ; les cases d'ancrage#11 que le lot règle, cochées.
- [ ] La PR porte « Closes #113 » et la ligne `Tête relue`.
