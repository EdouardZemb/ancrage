# Le lot « signaler » : une erreur de contenu, depuis une question

> **Pour les agents :** ce plan s'exécute tâche par tâche ; les étapes se cochent (`- [ ]`). La
> méthode du dépôt (`docs/modele/methode.md`) l'emporte là où une compétence diffère.

**Issue :** `ancrage#36` (la mini-spec), et sa réflexion, EdouardZemb/ancrage-donnees#92.
**Décision :** `docs/decisions/0016-le-signalement-sans-auteur.md`.

**Objectif.** Depuis une question répondue, la personne signale une erreur par un motif. Le
propriétaire lit les signalements par élément, avec leur nombre, sans savoir de qui ils viennent.

**Exécution :** une tâche à la fois, le test d'abord, par la session ; une PR de plan, une PR
d'implémentation (tâches 1 à 6, relue en tâche 7), une PR de clôture.

## Les décisions

- **SIG-D1. Le domaine** (`src/domaine/signalements.ts`, nouveau, muté). `MOTIFS` ;
  `schemaSignalement`, un `strictObject` `{ id: UUID version 4, element: identifiant, motif }` ;
  `elementsSignalables(cours)`, une table de l'identifiant vers `{ fichier, texte }` : les cartes, les
  mots, les points, les textes annotés, leurs jetons et leurs questions, les exercices, les éléments
  des feuilles. Ni les modules, ni les morphèmes, ni les fiches à venir. `elementDeQuestion` rend
  l'élément d'une question de Prüfung, pour chacun des six genres : un jeton est le sien, une carte
  inverse est sa carte.
- **SIG-D2. La table** `signalement` (migration 0004, `WITHOUT ROWID`, écrit à la main dans la migration générée :
  l'ordre d'arrivée ne se lit pas) et son dépôt
  (`src/serveur/signalements/depot-signalements.ts`) : ajouter (un `id` déjà reçu est ignoré),
  compter par cours, élément et motif, effacer ceux d'un élément.
- **SIG-D3. Les routes** (`src/serveur/routes-signalements.ts`). `POST /api/cours/:id/signalements`,
  classée `cours`, exige `x-ancrage-personne` comme le journal, rend 204, que l'élément soit connu ou
  non, et n'écrit aucune ligne au journal technique d'un envoi réussi (`logLevel: 'warn'`). `GET /api/admin/signalements` et `DELETE /api/admin/signalements/:cours/:element`, classées
  `proprietaire`. La liste va du plus signalé au moins signalé, et garde un élément qui n'est plus au
  cours, `texte` et `fichier` nuls, pour qu'on puisse l'effacer.
- **SIG-D4. La purge** : `DUREE_SIGNALEMENT_JOURS = 180`, un compte de plus au bilan.
- **SIG-D5. Le téléphone** (`src/client/stockage/signalements-locaux.ts`). Une clé par personne et
  cours ; chaque geste lit puis écrit dans une transaction. L'envoi va un par un : un 204 ou un 400
  retire le signalement (un 400 ne passera jamais) ; tout autre échec arrête et garde le reste.
  `oublierCours`, quand le droit est retiré, efface aussi la clé du cours.
- **SIG-D6. Le contexte du cours** : un membre `signalements`, `{ faits, signaler(element, motif) }`,
  fourni par `useSignalements`, qui envoie au montage, après un signalement, et par
  `installerDeclencheurs`.
- **SIG-D7. Le bouton** (`src/client/cours/questions/Signaler.tsx`), un seul composant : « Fehler
  melden », puis les cinq motifs et « Abbrechen », puis « Danke, gemeldet. ». Il paraît une fois la
  question répondue, jamais avant : il ne détourne pas de la réponse. Une carte inverse signale sa
  carte. Trois cas : une carte à retourner l'a dès qu'elle est retournée, car elle disparaît au
  jugement ; une question ouverte l'a dès que la réponse est montrée ; « Ergebnis » l'a sur chaque
  ligne, même jamais répondue, puisqu'il en montre la solution.
- **SIG-D8. Où il est** : les cinq questions partagées, donc les onglets et « Heute » ; les tâches
  d'une fiche ; chaque ligne d'« Ergebnis » ; le bilan d'un texte annoté (le texte, ses
  termes et ses questions) ; les fautes d'une Prüfung remise. Un pré-test est une question à choix : il l'a aussi. Une
  question réussie d'une Prüfung n'a pas de bouton : l'écran du résultat ne montre que les fautes.
- **SIG-D9. Le bouton dans la fiche** : une tâche à glisser montre ses paires jugées ensemble ; le
  bouton de chaque terme y serait de trop. Elle se signale dans « Ergebnis », dont chaque ligne a le
  sien.
- **SIG-D10. L'administration** (`src/client/ecrans/AdminSignalements.tsx`) : par élément, le cours,
  le texte, le fichier et l'identifiant, le nombre de chaque motif, et « Traité ». Un serveur sans la
  route (404) donne une liste vide, et le reste de l'écran s'affiche.
- **SIG-D11. La notice** : « Quelles données ? », « Combien de temps ? », « Sur ton téléphone » et
  « Tes droits », avec les phrases que le bouton rendrait fausses : « Rien d'autre » (« Pourquoi ? »),
  « Les données de la liste ci-dessus sont nécessaires », « Deux choses n'y sont pas » ; en français et en allemand ; `NOTICE_VERSION` prend la date de fusion.
- **SIG-D12. L'ordre de mise en ligne.** Une seule version suffit : la route est neuve, et rien n'est
  obligatoire. Mais la notice change : les personnes sont prévenues avant l'étiquette, et
  l'étiquette attend l'essai d'Edouard au staging. Sa place par rapport à l'ouverture
  (EdouardZemb/ancrage-donnees#9) est à lui.

## Mécanismes annoncés

- `src/serveur/entete-personne.ts:46` — `export function refusDeLaPersonne` — refuse la requête sans
  l'en-tête, ou qui nomme une autre personne que celle de la session.
- `src/serveur/acces/index.ts:244` — `export function coursAutorise` — rend le cours que le contrôle
  des droits a déjà accepté.
- `src/serveur/comptes/purge.ts:53` — `export function purger` — efface dans une transaction, au
  démarrage puis toutes les 6 heures ; les dates se comparent comme du texte.
- `src/client/stockage/base-locale.ts:20` — `const VERSION = 1;` — la version de la base ne change
  pas : les signalements vont dans `etat`.
- `src/client/stockage/base-locale.ts:186` — `const siennes` — `reserverA` n'efface d'`etat` que les
  clés des saisies d'une autre personne : il doit apprendre celles des signalements.
- `src/client/stockage/base-locale.ts:149` — `export async function viderSaufLesFiles` — la
  déconnexion vide `etat` en entier, signalements compris.
- `src/client/declencheurs.ts:27` — `export function installerDeclencheurs` — appelle la fonction au
  retour du réseau et au passage en arrière-plan ; plusieurs s'installent sans se gêner.
- `src/client/cours/clavier.ts:41` — `CIBLES_D_ACTIVATION.has(cible.tagName)` — Espace et Enter sur un
  bouton restent au navigateur ; un chiffre, lui, reste un raccourci de la question.
- `src/serveur/base/schema.fixture.ts:350` — `table vide avant de migrer` — une table que
  `peuplerLaBase` ne remplit pas fait échouer le test d'additivité de la migration suivante.

## Outils et cas limites

- SQLite, la comparaison de dates en texte — un jour `AAAA-MM-JJ` précède une date ISO du même jour —
  un test de la purge range un signalement d'il y a 180 jours exactement (effacé) et un d'il y a 179
  (gardé), la limite étant écrite au même format.
- Preact, un clic dans une carte à retourner — il remonte à la carte — le bouton est hors de la
  carte ; un test signale et trouve l'état de la carte inchangé.

## Effets cherchés

- La table `signalement` — un retour arrière vers la `v0.26.0` — l'ancien serveur l'ignore ; le test
  d'additivité tient la migration.
- La route neuve — le client neuf devant un serveur d'avant — 404 : le signalement attend, et
  l'administration s'affiche ; un test de chacun.
- La clé `signalements/…` d'`etat` — le client de la version précédente — il l'ignore, et sa
  déconnexion la vide avec le reste. Son `reserverA`, lui, ne la retire pas : après un retour arrière
  et un changement de personne sans déconnexion, elle reste sous l'identifiant de la première, que
  personne n'envoie. Accepté.
- La notice composée — l'instantané du dépôt de données — sa CI le compare : une PR de données suit
  la fusion, avant la prochaine étiquette de données.
- Le bilan de la purge gagne un nombre — `docs/exploitation.md`, « La purge » — relu et corrigé dans
  la même PR.
- Le bouton sous les questions — les bouts en bouts et la mise en page du téléphone — la suite `e2e`
  passe, et un parcours signale puis lit la liste.

## Revues

- revue du plan, avant son exécution : Tâche 0
- revue finale du lot, et relecture de ses corrections : Tâche 7

---

### Tâche 0 : la revue du plan

- [ ] Une relecture du plan et de l'ADR par un agent qui ne les a pas écrits, contre le code ; ses
  remarques intégrées avant la PR du plan.

### Tâche 1 : le domaine

- [ ] Tests d'abord, sans `describe` : le schéma accepte chaque motif, refuse un champ de plus, un
  `id` qui n'est pas un UUID, un motif inconnu ; `elementsSignalables` rend chaque sorte d'élément du
  cours de test, avec son fichier et son texte, et ni module ni morphème.
- [ ] Écrire SIG-D1 ; ajouter le fichier à `mutate`.

### Tâche 2 : la base, le dépôt et la purge

- [ ] Tests d'abord : la migration 0004 (colonnes, aucune clé étrangère) ; `peuplerLaBase` remplit la
  table ; le dépôt ; la purge à 180 et à 179 jours ; la suppression d'un compte ne touche à rien.
- [ ] Écrire SIG-D2 et SIG-D4, la migration par `corepack pnpm base:generer`.

### Tâche 3 : les routes

- [ ] Tests d'abord : ranger, le second envoi, l'élément inconnu, le corps faux, sans droit, sans
  en-tête, sous une autre personne ; la liste, son ordre, ses clés exactes ; l'effacement ; 404 pour
  qui n'est pas propriétaire.
- [ ] Écrire SIG-D3.

### Tâche 4 : le téléphone

- [ ] Tests d'abord : ranger, envoyer, garder sur panne et sur 404, retirer sur 400 ; un signalement
  donné pendant un envoi n'est pas perdu ; `reserverA` et la déconnexion les effacent.
- [ ] Écrire SIG-D5 et SIG-D6.

### Tâche 5 : le bouton, l'administration et la notice

- [ ] Tests d'abord : le bouton absent avant la réponse, présent après, dans chaque lieu de SIG-D8 ;
  le motif envoyé ; « Abbrechen » ; l'échec dit ; la section de l'administration ; la notice.
- [ ] Écrire SIG-D7 à SIG-D11, et `docs/exploitation.md`.

### Tâche 6 : le bout en bout et la mutation

- [ ] Un parcours Pixel 7 : répondre, signaler, lire la liste comme propriétaire, « Traité ».
- [ ] `test`, `types`, `lint`, `duplication`, `mutation`, `build`, `e2e`, `e2e:mise-a-jour`.

### Tâche 7 : la revue finale, puis la PR

- [ ] Une relecture par un agent neuf : l'issue, l'ADR, les invariants 1, 2, 3, 6, 7 et 8.
- [ ] Des mutants à la main sur ce que Stryker ne mute pas ; chacun fait échouer un test.
- [ ] Les corrections relues, puis la PR, « Partie de `ancrage#36` ».

### Tâche 8 : la clôture

- [ ] Après l'essai d'Edouard au staging : le plan supprimé, l'« État » de `CLAUDE.md` et le
  `CHANGELOG.md`, `docs/conception/lot-signaler.md`, le README relu, les leçons du lot au registre.
- [ ] La PR porte `Closes` pour l'issue du lot, et `Tête relue`.
