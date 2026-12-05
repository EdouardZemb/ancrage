# Lot F4 : la fiche faite avant sa correction — plan maître

**Issue :** EdouardZemb/ancrage-donnees#176, milestone « Les fiches de la semaine ».

**Objectif :** l'apprenante remplit dans l'application la fiche de la semaine suivante avant sa
correction en classe ; aucune réponse n'est servie avant cette correction ; ses saisies restent sur
son téléphone, et l'application les juge quand la fiche corrigée arrive.

**Spec :** `docs/conception/spec-f4.md` (F4-S1 à F4-S11, § 4 et § 5), et les décisions d'Edouard du
03/11/2026 qu'elle reprend. Ses six questions (§ 8) suivent leur défaut tant qu'Edouard n'y a pas
répondu autrement :

- F4-C1. Un mode à lui, `anticipee`, écarté des dérivations comme le pré-test (question 1).
- F4-C2. « Abgeben » fige la fiche (question 2).
- F4-C3. La saisie d'une question ouverte reste après la correction, et s'affiche quand
  l'apprenante se juge (question 3).
- F4-C4. L'essai de la version N+1 sur le staging, sur la vraie fiche à venir fusionnée sur `main`
  des données, sans branche d'essai (question 4, réponse du 05/12/2026).
- F4-C5. Les textes allemands tels quels, relus ensuite avec EdouardZemb/ancrage-donnees#80
  (question 5).
- F4-C6. La méthode du modèle sans *superpowers* : une tâche à la fois, le test d'abord, la
  relecture d'un agent neuf avant chaque PR (question 6, réponse du 05/12/2026).

**Le découpage vient de l'invariant 8** (spec, § 4) : une version N accepte le type
`feuille-a-venir` et le mode `anticipee` sans rien montrer ; la version N+1, posée une fois N en
service en prod et après l'essai d'Edouard sur le staging, émet ; le contenu vient ensuite, au dépôt
de données.

## Mécanismes annoncés

- `src/domaine/cours/servi.ts:715` — `?? true` — un module d'un type que le client ne connaît pas ne
  rend pas le cours inutilisable : il est ignoré.
- `src/domaine/cours/servi.ts:277` — `export function moduleServi` — chaque type de module est servi
  champ par champ ; un type nouveau fait échouer la garde `never`.
- `src/domaine/contenu/schemas.ts:533` — `export const schemaDeModule = z.discriminatedUnion(` — les
  modules écrits forment une union stricte par `type`.
- `src/domaine/journal/evenement.ts:57` — `MODES_DE_REPONSE = ` — le mode est une énumération
  fermée, que le schéma strict d'un événement valide, au serveur comme au client.
- `src/domaine/progression/etat.ts:37` — `!horsDesRevisions(evenement)` — les dérivations écartent les
  réponses de pré-test et les réponses anticipées en un seul lieu.
- `src/domaine/feuilles/deroulement.ts:25` — `export function dernieresReponsesDatees` — la fiche lit
  les pré-tests avec les autres réponses.
- `src/client/stockage/base-locale.ts:20` — `const VERSION = 1;` — la base locale est à sa première
  version ; la monter ferait échouer l'ouverture par l'application précédente.
- `docs/format-des-contenus.md:979` — `Un cours monté ne reçoit ces clés qu'à partir de la version` —
  un cours monté ne reçoit une clé du format qu'une version après celle qui la connaît.

## Outils et cas limites

Aucun.

## Effets cherchés

- Le type `feuille-a-venir` entre au format — le retour arrière, qui remet l'image précédente devant
  le contenu du jour — `docs/format-des-contenus.md` dit la version qui le connaît, et la PR de
  données de la première fiche à venir attend que N+1 soit en service en prod.
- Le mode `anticipee` — un appareil de la version N+1 qui parle à un serveur de la version N, puis
  le serveur qui ne redescend plus sous N — N accepte le mode (test de la route du journal) ;
  `docs/exploitation.md` dit le seuil du retour arrière, à la tranche 2.
- La notice change — l'apprenante et la classe — à la version N+1 seulement, prévenues avant
  l'étiquette, par Edouard.
- La compétence `/feuille` transcrit en deux temps — le dépôt de données — une PR de données, après
  la tranche 2, qui change `SKILL.md`.

## Revues

- revue du plan de chaque tranche, avant son exécution : Tranche 1, Tranche 2
- revue de chaque tâche, dans la tranche qui la porte : Tranche 1, Tranche 2
- revue finale du lot : Tranche 3
- relecture des corrections de la revue finale : Tranche 3

---

### Tranche 1 · La version N, qui accepte

Plan : `.claude/plans/2026-12-04-lot-f4-t1.md`.

- Le mode `anticipee`, accepté et écarté des dérivations ; l'ADR-0015.
- `reserverA` efface dès N les saisies d'une autre personne (spec, F4-S5).
- Le type `feuille-a-venir` : son schéma, son modèle, son analyse, ses textes du cours, sa forme
  servie et son contrôle par le client, qui l'ignore.
- Le cours d'exemple porte une fiche à venir ; `docs/format-des-contenus.md` la décrit.
- Sortie : la `vX.Y.Z` de N, à Edouard, après son essai sur le staging (rien n'y change à l'écran :
  le cours s'ouvre, et les fiches de la semaine s'affichent comme avant).

### Tranche 2 · La version N+1, qui émet

Plan : `.claude/plans/2026-12-05-lot-f4-t2.md`. N, la `v0.26.0`, est en service en prod depuis le
05/12/2026.

- Les saisies dans le magasin `etat`, par personne, sans montée de version (F4-S5).
- Le remplissage et « Abgeben » dans « Arbeitsblätter » (F4-S6, F4-C2).
- Le jugement à l'arrivée des réponses, fonction pure du domaine mutée, et son écriture d'un seul
  tenant (F4-S7) ; la tâche ouverte qui montre la saisie (F4-C3).
- La notice en français et en allemand, `NOTICE_VERSION` ; le seuil du retour arrière dans
  `docs/exploitation.md` ; les textes du rapport de suivi (`rapport.ts`) et de `cli-ajuster.ts`
  qui ne nomment que les pré-tests.
- `ajouterEvenements` n'ouvre que `evenements` et `file` : le jugement a sa propre fonction, qui
  ouvre aussi `etat`, pour une seule transaction.
- Un parcours bout en bout Pixel 7 : remplir, rendre, recevoir la correction, voir le score.
- Sortie : l'essai d'Edouard sur le staging, sur la vraie fiche à venir (F4-C4), puis la
  `vX.Y.Z` de N+1, puis l'étiquette de données ; la PR de données de `/feuille` en deux temps.

### Tranche 3 · La revue finale du lot et ses corrections

- Une revue de tout le lot par un agent qui n'a écrit aucune tranche, sur la tête de `main` :
  contre la spec, les invariants 1 à 9 et les décisions F4-C1 à F4-C6. Elle compare chaque critère
  du § 5 de la spec à ce qui est livré, pour que tout écart soit déclaré.
- Une PR de corrections, puis la relecture de ces corrections par le même agent.
- La mutation des fichiers de domaine du lot, à 90 % au moins.
- La vérification sur un téléphone Android, au staging, par Edouard.

### Tranche 4 · La clôture du lot

La PR de clôture, et elle seule :

- supprime ce plan maître et les plans de tranche de `.claude/plans/` ;
- fond la spec dans `docs/conception/lot-f4.md`, et reporte ce qui doit survivre dans « État » de
  `CLAUDE.md` ; l'ADR-0015 est écrit à la tranche 1 ;
- relit le README d'après `docs/modele/documentation.md` ;
- porte au registre (`docs/registre.md`) les leçons du lot encore sans ligne, et les suites sans
  urgence à l'issue ancrage#11 ;
- porte « Closes EdouardZemb/ancrage-donnees#176 », ce qui ferme l'issue ;
- nomme la tête qu'a lue sa dernière relecture, par la ligne `Tête relue : <SHA>`.
