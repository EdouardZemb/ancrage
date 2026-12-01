@docs/modele/essentiel.md

# ancrage

Application d'apprentissage **mobile d'abord** : des cours, des droits par cours, et une progression
par personne. Elle est auto-hébergée sur l'hôte de l'instance et publiée sur
`https://ancrage.<domaine>`. Le dépôt est public, tous droits réservés : il porte le code. Ce qui
fait d'une installation celle d'une personne (le cours, les valeurs, l'hôte) est dans un dépôt de
données privé, `ancrage-donnees`.

Premier cours : une terminologie médicale, pour une apprenante dont la classe et l'école sont propres à
l'instance (`CLAUDE.md` du dépôt de données). Son interface est en allemand. Le travail sur le projet se
fait en français.

## État

Ce dépôt porte le code d'ancrage depuis la scission (lot S3, ancrage-donnees#186) : il est né le
07/11/2026 d'un seul commit, d'après `modele-projet`, de nature `code` (M-0006). L'instance (le
cours, les valeurs, l'hôte, les secrets chiffrés) vit au dépôt de données, `ancrage-donnees`. Ce que
chaque lot a livré, du lot 1a au lot M10, est dans le journal, [`CHANGELOG.md`](CHANGELOG.md) ; ses
décisions numérotées, dans `docs/conception/lot-<n>.md`.

**Ce qui est en service.**
- La prod suit la plus haute étiquette `vX.Y.Z` d'ici et la plus haute `donnees-AAAA.MM.JJ.n` des
  données, sur `https://ancrage.<domaine>` ; la version en ligne se lit sur `/api/sante`.
- Le staging suit `main` d'ici et la branche des données que nomme son env, sur
  `https://ancrage-staging.<domaine>`.
- Le cours de l'instance est monté depuis le dépôt de données ; l'image ne porte que le cours
  d'exemple (ADR-0011).

**L'étape en cours** est la 2, la classe (milestone « Étape 2 — La classe »). L'accord de
l'enseignante est donné, et le cours s'ouvre sans relecture préalable, par la dérogation écrite dans
son manifeste (invariant 9). Reste l'ouverture, par les gestes d'ancrage-donnees#9.

**La dernière chose faite** est le lot M10 (ancrage#34), une explication après une faute, porté par
la `v0.22.0`. Les explications du cours de l'instance s'écrivent au dépôt de données, à partir de la
version qui suit la `v0.22.0`.

**La prochaine** est le lot M11, le rejeu d'une seule unité (ancrage#31), dans la milestone « Le
parcours et la mémoire ». À côté :
- la mesure de l'aide dès la faute (lot M9, la `v0.21.0`) : `memoire:rapport --depuis` le jour de
  sa mise en ligne, deux semaines après elle ;
- la milestone « Les fiches de la semaine » : la fiche faite avant sa correction (F4,
  ancrage-donnees#176), le quiz calibré (F2, ancrage-donnees#91), le bouton « signaler »
  (ancrage-donnees#92), les Units 7 à 22 (ancrage-donnees#93).

**Des règles des lots passés tiennent encore**, chacune écrite là où elle joue :
- une clé nouvelle du format n'entre dans un cours monté qu'à partir de la version qui suit celle
  qui la connaît (invariant 8) : `docs/format-des-contenus.md` donne la version de chaque clé ;
- le retour arrière ne redescend plus sous la `v0.17.0` (ADR-0014, `docs/exploitation.md`) ;
- Stryker reste en 10.0.x (2c-D4, `.github/dependabot.yml`).

La suite est dans les issues GitHub.

## Commandes

Sur le poste, `pnpm` s'appelle par `corepack pnpm …` ; en CI, `corepack enable` suffit.

- `corepack pnpm test` : tests unitaires et d'intégration (vitest).
- `corepack pnpm test:deploiement [fichier.bats]` : tests bats des scripts de déploiement, dans une
  image Docker de test (Docker est requis). C'est `sh tests/deploiement/lancer.sh`, le banc du
  modèle, que l'on peut aussi lancer tel quel dans Git Bash ; la CI lance la même commande.
- `corepack pnpm lint` : Biome.
- `corepack pnpm duplication` : jscpd sur `src/`, `e2e/` et `scripts/`, tests compris (réglages dans
  `.jscpd.json`). Il refuse toute copie de 10 lignes ou plus (et d'au moins 50 jetons, le seuil par
  défaut de jscpd). Les déclarations `import` ne comptent pas : deux fichiers voisins peuvent avoir
  les mêmes. Une autre copie voulue se marque `// jscpd:ignore-start — <raison>` …
  `// jscpd:ignore-end` ; sinon, on la retire (fixture ou aide partagée).
- `node scripts/cours-absent.ts [--donnees <dossier>] [--commit <réf>]` : cherche les textes du cours
  de `<donnees>/contenu` (par défaut `ANCRAGE_DONNEES`, sinon `ancrage-donnees` à côté du clone principal,
  même depuis un worktree) dans les fichiers
  suivis de `<réf>` (`HEAD` par défaut), sauf ceux de `<donnees>/textes-toleres.txt`. Codes : 0 aucun
  texte ; 1 la recherche n'a pas pu tourner ; 2 un texte du cours ; 64 usage. Avec `--hook`, il lit
  l'entrée JSON de `PreToolUse` et n'agit que sur un `git push` (S3-D6). Il rassemble les
  commits que l'envoi publie (`git rev-list <réf> --not --remotes=<distant>`, la tête d'abord),
  puis fait **une seule** recherche, sur les octets des blobs (`git ls-tree`, `git cat-file`),
  sans `git archive` : les attributs de git (`export-ignore`, encodage, filtres) ne jouent pas.
  Sous un dossier temporaire, un dossier par commit, nommé par son SHA complet : la tête posée
  en entier, chaque autre commit avec les seuls fichiers dont le blob n'a pas encore été posé.
  Un chemin que le disque ne sait pas écrire (`..`, un segment vide, un caractère de contrôle ;
  sous Windows `\ : * ? " < > |` ou un point ou une espace final), ou deux noms qui se
  confondent (la casse), fait échouer la recherche, donc refuse, comme un arbre de tête vide. Le
  refus nomme le commit par le dossier de chaque fichier cité : le premier commit de l'envoi qui
  porte ce contenu, la tête de la première référence d'abord ; des commits plus anciens peuvent le
  porter aussi, et il faut retirer le texte de chacun (réécrire la branche). Le message dit « un
  texte du cours » seulement quand la CLI en a trouvé un ; sinon, la recherche n'a pas pu tourner.
  Au début de chaque recherche, il retire les dossiers `cours-absent-*` de plus d'une heure du
  dossier temporaire. Il bloque aussi à son délai
  (`"onFailure": "block"` sur le hook, `.claude/settings.json`) : sans ce champ, un hook qui
  atteint son délai laisse passer l'envoi. Avec lui, le hook bloque aussi s'il ne peut pas
  démarrer ou s'il plante (sans `node` 24 sur le PATH, par exemple), et alors toute commande Bash
  ou PowerShell : le remède passe par `!`, ou par l'installation de Node 24. Il coupe la commande
  à la première redirection (`>`, `2>`, `<`…), au premier `|`, `;`, `&&` ou `||`, et lit `/c/…`
  donné à `git -C` comme `C:/…`.
- `corepack pnpm types` : TypeScript, client, service worker et serveur.
- `corepack pnpm dev:serveur` : serveur en rechargement automatique.
- `corepack pnpm dev:client` : client Vite.
- `corepack pnpm build` : client, serveur et migrations dans `dist/`.
- `corepack pnpm start` : sert `dist/` (après `build`).
- `dev:serveur` et `start` servent le cours d'exemple (`exemple-contenu/`), et le disent au
  démarrage, sauf si `ANCRAGE_CONTENUS` désigne un autre dossier, par exemple
  `ANCRAGE_CONTENUS=../ancrage-donnees/contenu` : le vrai cours n'est servi que s'il est désigné
  (S1-D3).
- `corepack pnpm e2e` : tests de bout en bout Playwright (Pixel 7), sur le serveur construit (après
  `build`) ou sur `E2E_URL`. Le lien du propriétaire, pour le parcours de compte, est créé par
  `cli.js` (`e2e/amorcage.ts`) ; avec `E2E_URL`, il est lu dans `E2E_LIEN_PROPRIETAIRE`.
- `corepack pnpm e2e:mise-a-jour` : le test des deux versions (2a-D8), après `build`. Il construit
  deux clients (`dist-e2e/a` et `dist-e2e/b`), puis les sert l'un après l'autre avec le serveur
  construit sur `http://localhost:3100`, hors séance et en séance. `pnpm e2e` ne le lance pas.
  La suite porte aussi le parcours de la séance du jour (`e2e/mise-a-jour/seance-du-jour.spec.ts`,
  lot M2), qui a besoin d'un compte neuf sur une base à lui : la suite principale n'a qu'un lien
  de propriétaire, que le parcours de compte consomme. Elle porte aussi
  `e2e/mise-a-jour/aide-apres-faute.spec.ts` (lot M9) et
  `e2e/mise-a-jour/explication-apres-faute.spec.ts` (lot M10), chacun sur son compte et sa base.
- `corepack pnpm mutation` : tests de mutation (Stryker) de `src/domaine/acces.ts`, de
  `src/domaine/journal/*.ts` (tests exclus), de `src/domaine/progression/etat.ts`, `etat-tenu.ts`, `fsrs.ts`, `ordonnanceur.ts`, `rebelles.ts` et `reglages.ts`, de
  `src/domaine/feuilles/deroulement.ts`, `explications.ts` et `correction.ts`, de
  `src/domaine/seances/feuilles.ts`, `heute.ts`, `planning.ts`, `rythme.ts`, `pretest.ts`,
  `semestre.ts` et `revisions.ts`, de
  `src/domaine/contenu/analyse-manuels.ts`, de `src/domaine/cours/manuels.ts`, de
  `src/domaine/cartes/saisie.ts`, de `src/domaine/notice.ts` et, côté serveur, de
  `src/serveur/acces/index.ts` (la moitié serveur du module `acces`, ADR-0001), de
  `src/serveur/comptes/export.ts`, `purge.ts` et `suppression.ts`.
  Échoue sous un score de 90 % ; rapport dans `reports/mutation/`. Les tests de ces fichiers n'ont
  pas de `describe` (Stryker ne retrouve pas un test placé dans une suite). En CI, la passe se fait
  en deux groupes parallèles, `domaine` et `serveur`, tirés de la même liste (`mutation.yml`), et
  chacun échoue sous 90 %. Un seul groupe, au poste :
  `corepack pnpm mutation --mutate "$(node scripts/mutation-groupe.mjs domaine)"`.
- `corepack pnpm base:generer` : génère une migration Drizzle.
- La CLI de contenu (`corepack pnpm contenus:…`) lit `exemple-contenu/` par défaut ; toute commande
  accepte `--contenu <dossier>`. Celle du vrai cours se lance depuis le clone du code, avec le dépôt
  de données à côté (S3-D4), par exemple
  `corepack pnpm contenus:verifier --contenu ../ancrage-donnees/contenu --base origin/main` (`../ancrage-donnees` est le clone
  principal des données ; pour une PR de contenu en worktree, `<clone ou worktree des
  données>/contenu`), où la base
  se lit dans le dépôt du contenu. Depuis le clone des données : `cd ../ancrage && corepack pnpm …`
  (`--dir` est refusé par corepack).
- `corepack pnpm contenus:verifier [--base <réf>]` : contrôle tout le dossier de contenu ; avec
  `--base`, compare aussi `ids.lock` à celui de `<réf>`, lu dans le dépôt du contenu (c'est ce que
  fait la CI du dépôt de données).
- `corepack pnpm contenus:id [n]` : tire `n` identifiants neufs (un par défaut).
- `corepack pnpm contenus:verrouiller` : ajoute à `ids.lock` les identifiants du contenu qui n'y
  sont pas.
- `corepack pnpm contenus:a-verifier [dossier]` : écrit la liste imprimable des éléments « à
  vérifier » de chaque cours, en HTML et en PDF (Chromium de Playwright), dans `dossier`
  (`dist/a-verifier` par défaut). Elle est en allemand, pour la relecture sur papier : les cartes et
  la morphologie en tableau, les autres éléments en cadres.
- `corepack pnpm memoire:ajuster --base <copie.sqlite> --cours <id> --contenu <dossier> [--chapitre <module de cartes>]…` :
  outil du poste, hors de l'image
  (`src/outillage/memoire/`, dépendance de développement `@open-spaced-repetition/binding`). Ajuste les 21
  poids de FSRS-6 sur les journaux du cours dans une copie de la base, ouverte en lecture seule, tous
  comptes confondus et sans rien qui nomme une personne. N'apprend que sur ce que le rejeu lit : les
  cartes des `--chapitre` donnés ; sinon celles de `chapitres` du manifeste en `par-chapitre` ; sinon,
  en `fsrs`, toutes les unités du cours ; sinon (Leitner) toutes les cartes. Dit combien de réponses il écarte (toute réponse de pré-test, ADR-0014, en est). Écrit le bloc
  `parametres:` du manifeste, puis la qualité de la prédiction avant et après, sur ce filtre. Refuse une
  copie brute en mode WAL (copier par `VACUUM INTO`). Codes : 0 ajusté ; 2 moins de 1 000 révisions
  exploitables ; 64 usage (sans `--contenu`, ou `--chapitre` qui n'est pas un module de cartes) ; 1 base
  ou contenu illisible, ou base en WAL. `docs/exploitation.md`, « Ajuster les paramètres de FSRS d'un cours ».
- `corepack pnpm memoire:rapport --base <copie.sqlite> --cours <id> --contenu <dossier> --sortie <fichier.html> [--personne <identifiant> --accord <JJ/MM/AAAA>] [--jusquau <AAAA-MM-JJ>] [--depuis <AAAA-MM-JJ>] [--ecraser]` :
  outil du poste, hors de l'image. Écrit le rapport de suivi d'un cours, une page HTML autonome et
  privée (charge par jour, réussite selon le délai et le mode, reprises du jour (rang, autres
  réponses entre les deux, mode, répartition des couples, première réponse d'un autre jour après une faute),
  part vue et sûre, éléments rebelles par chapitre, projection jusqu'à l'examen par algorithme ; les
  réponses de pré-test n'entrent dans aucune case). Sans `--personne`, rapport d'ensemble : il ne lit que les personnes actives (20
  réponses dans les 28 jours qui finissent au jour du rapport) ; sous trois il ne garde que le nombre
  d'éléments du cours ; toute case (jour, semaine, délai, mode, boîte, chapitre, reprise, minutes)
  n'est gardée qu'à 3 personnes, 20 réponses et aucune personne au-delà de 70 % ; ni compte exact ni total (des
  pourcentages entiers) ; limites déclarées (`caseAdmise`, `docs/exploitation.md`). Avec `--personne`, la date de
  l'accord est obligatoire, et c'est une déclaration que l'outil ne contrôle pas. La sortie est
  refusée dans un dépôt git, et une copie brute en mode WAL aussi (copier par `VACUUM INTO`).
  `--depuis` (lot M8) : les moments, les modes et les reprises du jour ne comptent que les réponses
  de ce jour local et des suivants (la projection lit la réussite de la fenêtre) ; l'état, la charge,
  les minutes et les personnes actives se lisent sur tout le journal ; une date mal formée ou
  future rend le code 64. Limite : deux rapports d'ensemble à deux fenêtres, ou avec et sans
  fenêtre, peuvent se comparer. Codes :
  0 écrit ; 64 usage ; 1 base, contenu, cours ou personne illisible, ou base en WAL. `docs/exploitation.md`, « Le rapport de suivi ».
- `corepack pnpm contenus:reference --references <dossier>` : régénère l'instantané
  `<cours>.reference.json` de chaque cours, et celui de la notice composée, `notice.json`, dans
  `<dossier>`. `--references` est obligatoire, sans défaut : sans lui, code 64. Au dépôt de données, ce
  dossier est `references/`. Avec `--verifier`, il compare sans écrire.
- `corepack pnpm contenus:client [dossier] [--exclure <nom>]… [--toleres <fichier>]` : cherche des
  textes de cours, bruts et sous leurs échappements JavaScript, avec les blancs ramenés à une espace
  et sans la ponctuation finale, dans le client construit `dist/client` (après `build`) par
  défaut, service worker compris, où il ne doit y en avoir aucun (invariant 3). Il y cherche aussi
  les valeurs de la notice (`notice.yaml` du contenu), qui ne sortent que par
  `GET /api/notice`. La CI de ce dépôt le lance sur l'exemple. Celle du dépôt de données le lance avec
  le cours de l'instance, sur le client construit et sur le `/app` de l'image `:main`, hors de
  `node_modules` (S1-D12, S3-D5).
- `node dist/serveur/cli.js verifier-contenu <dossier> [<en service>]`, dans l'image : charge un
  dossier de contenu comme le démarrage, et compare son `ids.lock` à celui de `<en service>` s'il en
  a un ; 0 conforme, 2 non conforme, 64 usage. C'est `VERIFIER_CONTENU` de `deploiement/projet.env`.
- `node scripts/icones.mjs` : régénère les icônes PNG de l'application installée à partir de
  `src/client/public/icone.svg`, avec le Chromium de Playwright. Les PNG sont versionnés.

## Ce qui fait foi

- **Le comportement** : le code et les tests. Un document qui contredit le code est un bug, à
  corriger dans la même PR.
- **Les décisions difficiles à défaire** : `docs/decisions/` (ADR). Un ADR ne se réécrit pas : un
  nouvel ADR le remplace ou l'amende (`docs/modele/documentation.md`, « Les ADR »).
- **Les décisions d'un lot**, auxquelles le code renvoie : `docs/conception/lot-<n>.md`, écrit à
  la clôture, quand le plan disparaît.
- **Ce que chaque lot a livré** : [`CHANGELOG.md`](CHANGELOG.md), une entrée par lot, la plus
  récente d'abord.
- **La feuille de route** : les issues GitHub, avec une milestone par étape. Celles d'avant la
  scission restent au dépôt de données, et une PR de ce dépôt les cite en
  `EdouardZemb/ancrage-donnees#NNN` (spec § 6.7). Les nouvelles issues de code s'ouvrent ici. Les
  pistes non engagées sont dans `docs/pistes.md`.
- **L'exploitation** : `docs/exploitation.md` ; pour le serveur et ses fichiers hors dépôt,
  `NOTICE.md` et `REGISTRE.md` du dépôt `serveur`. Les valeurs de l'instance sont dans le dépôt de
  données.
- **Le contenu des cours** : `contenu/` du dépôt de données, le contenu de l'instance, et
  `exemple-contenu/`, le cours d'exemple que porte ce dépôt (ADR-0011). Leur format est décrit dans `docs/format-des-contenus.md` ; si ce
  document et le code de `src/domaine/contenu/` divergent, le code fait foi.

## Invariants — ne jamais violer

1. Une personne ne reçoit **aucune** information sur un cours où elle n'a pas de droit : ni dans
   la liste, ni contenu, ni statistique, ni export, pas même son existence. (ADR-0001)
2. Le contrôle des droits se fait côté serveur, à chaque requête, dans le seul module `acces`.
   (ADR-0001)
3. Le contenu d'un cours ne sort que par l'API, après contrôle. Jamais comme fichier statique,
   jamais dans le code envoyé au navigateur. Le contenu de l'instance n'entre jamais dans l'image.
   (ADR-0001, ADR-0011)
4. Un identifiant de contenu n'est jamais tiré du texte, jamais modifié, jamais réutilisé ;
   `contenu/ids.lock`, du dépôt de données, le garantit. (ADR-0003)
5. La progression est un journal auquel on ne fait qu'ajouter. Tout état (boîtes, échéances,
   séries) en est dérivé. (ADR-0004) Deux exceptions, voulues : la suppression d'un compte efface
   son journal, et une déconnexion bloquée peut abandonner les réponses pas encore envoyées, après
   confirmation (lot 1e, 1e-D4 et 1e-D11).
6. Une personne est identifiée par un identifiant opaque. Aucune donnée personnelle ne sert de
   clé, et l'e-mail n'est pas collecté. (ADR-0002, ADR-0007)
7. Aucune donnée personnelle réelle dans le dépôt, les tests ou le staging : uniquement des
   données factices écrites à la main. (ADR-0010 de creche-planner, §3)
8. Une migration de base laisse fonctionner l'image précédente : on ajoute avant d'enlever. Il en va
   de même de `deploiement/compose.yml`, de `deploiement/compose.projet.yml` et de `env/*.env` du
   dépôt de données, que le retour arrière utilise avec l'image précédente : une variable nouvelle
   ne devient obligatoire (`${…:?}`) qu'une version plus tard. (ADR-0006, invariant 4 de
   `docs/modele/methode.md`)

   Il en va de même de l'API, que l'application précachée de la version précédente appelle encore.
   Une route ou un champ de réponse ne s'enlève qu'une version plus tard. Un en-tête ne devient
   obligatoire sur une route existante qu'une version plus tard. D'ici là, un contrôle nouveau ne
   joue que si l'en-tête est présent. (ADR-0008)
9. Un cours qui contient des éléments « à vérifier » n'est pas ouvert à un groupe sans dérogation
   écrite dans son manifeste. La règle joue à chaque contrôle : un droit de groupe déjà donné est
   suspendu tant que le cours en contient sans dérogation. (ADR-0001, ADR-0003)

## Contenus

Les règles du format sont dans `docs/format-des-contenus.md`.

- **Où vit le contenu** (ADR-0011) :
  - le vrai cours est au dépôt de données, dans `contenu/`, ses instantanés de référence dans
    `references/`. Il n'entre jamais dans l'image : la chaîne de déploiement monte
    l'instantané du commit de données (la tête de la branche des données en staging, la plus haute
    étiquette `donnees-…` en prod) en lecture seule sur `/contenu`,
    après l'avoir vérifié par `VERIFIER_CONTENU` dans un conteneur jetable ;
  - le cours d'exemple, inventé, est dans `exemple-contenu/`, que l'image porte. Hors de la prod,
    sans contenu monté (un dossier absent, ou qui ne porte que son `README.md`), le serveur le sert
    et l'écrit : `contenu : l'exemple (<chemin>), aucun contenu monté`. C'est le cas au poste, en
    CI et dans les tests de bout en bout ;
  - la prod ne sert jamais l'exemple : sans contenu monté, elle refuse de démarrer, code 1
    (`docs/exploitation.md`, « Voir ce qui est en ligne ») ;
  - aucun test vitest ne lit le cours de l'instance : ils lisent l'exemple, ou `exempleDeCours()`.
- **Les PR de contenu se font au dépôt de données**, et leurs commandes partent du clone du code,
  voisin (S3-D4) : voir « Commandes ». Ce dépôt ne reçoit que le cours d'exemple.
- **Avant de pousser une PR de contenu**, sur une branche du dépôt de données à jour de `origin/main`
  (après `git fetch` et un rebase), depuis le clone du code :
  `corepack pnpm contenus:verifier --contenu ../ancrage-donnees/contenu --base origin/main` (avec
  `<clone ou worktree des données>/contenu` à la place de `../ancrage-donnees/contenu` quand la PR
  vit dans un worktree des données). La CI du
  dépôt de données fait le même contrôle contre la base de la PR.
- **Ajouter un élément** : `contenus:id` tire son identifiant, puis `contenus:verrouiller`
  l'inscrit dans `ids.lock`.
- **Retirer un élément** : supprimer l'élément, et marquer sa ligne `<id> retiré` dans `ids.lock`.
  Ne jamais supprimer une ligne de `ids.lock`.
- **Conflit sur `ids.lock`** entre deux PR de contenu : garder les deux côtés, car le fichier ne
  fait que grandir. Puis relancer `contenus:verifier`.
- **Toute modification** : lancer `contenus:reference`, puis relire dans la PR la différence de
  l'instantané `references/terminologie.reference.json` du dépôt de données
  (`contenus:reference --references ../ancrage-donnees/references --contenu ../ancrage-donnees/contenu`,
  ces chemins visant le clone principal des données ou, pour une PR en worktree, ce worktree).
- **La fiche de la semaine** (les Arbeitsblätter d'une Unit, après sa correction en classe) :
  `/feuille <zip de la Unit>`, compétence du dépôt de données (`.claude/skills/feuille/`), qui ouvre
  sa PR là-bas. Le zip et les fichiers de l'enseignante restent hors des dépôts.
- **Relecture de l'enseignante** : la liste imprimable se génère par
  `corepack pnpm contenus:a-verifier`. Puis passer l'élément en `statut: "vérifié"`, avec
  `verifie_le` dans le même objet.

## Méthode

Le cycle d'un lot, la définition de « Fini », les commits et les questions groupées sont dans
`docs/modele/methode.md`, qui se lit à la demande ; l'essentiel, `docs/modele/essentiel.md`, importé
en tête de ce fichier, dit quelle section lire à quelle étape. Ce qui suit est propre à `ancrage`.

- **Une PR = un changement.**
- **La clôture d'un lot** ajoute son entrée en tête de [`CHANGELOG.md`](CHANGELOG.md)
  (`## Lot <n> — AAAA-MM-JJ`, le texte qui sort de l'« État », tel quel), et réécrit
  l'« État » au présent, en 40 lignes non vides au plus.
- **Les suites sans urgence d'un lot** vont dans une issue « Au prochain passage »
  (ancrage-donnees#81 est fermée ; celle des lots 2c, 2d, F3, S1 et S2 est ancrage-donnees#156 ;
  celle des lots M1 à M10 est ancrage#11). Une PR qui touche un fichier de cette liste regarde sa
  case, et la coche si elle la règle.
- **`main` est protégée par une règle de GitHub** (dépôt public), et le garde de Claude refuse toujours
  de pousser sur `main`. Ne fusionner qu'après avoir vérifié que `gh pr checks` est entièrement vert.
- **Fini**, pour `ancrage`, comprend en plus : vérifié sur un téléphone Android.
- **Les rôles** : un texte de ce dépôt, public, ne nomme ni l'apprenante, ni la classe, ni l'école,
  ni l'enseignante, ni l'hôte, ni le domaine (S2-D6). Il les appelle par leur rôle ; les noms vivent
  au dépôt de données.
- **Le cours** : un texte de ce dépôt ne cite aucun texte du cours (S2-R9). Un exemple ou
  une fixture prend le cours d'exemple, ou un texte inventé, jamais une variante d'un élément du
  cours. Le hook `PreToolUse` `scripts/cours-absent.ts` (`.claude/settings.json`) le tient à
  l'envoi : il refuse tout `git push` dont un commit publié porte un texte du cours du dépôt de données
  voisin, et refuse aussi quand la recherche ne peut pas tourner ou atteint son délai de 120 s
  (`onFailure`). Une seule recherche couvre tous les commits : son coût ne dépend presque plus de
  leur nombre, mais d'abord de la taille de l'arbre de la tête. Sans dépôt de données à cet
  endroit (une session à distance), il avertit et laisse passer (S3-D6).
- **Les renvois** : `ancrage-donnees#NNN` pour une issue ou une PR d'avant la scission, qui restent au
  dépôt de données, et `modele-projet#NNN` pour le modèle, jamais un `#NNN` nu dans un texte durable
  (S2-D8). Dans le texte d'une PR ou d'un commit, le renvoi au dépôt de données s'écrit
  `EdouardZemb/ancrage-donnees#NNN` en toutes lettres. La porte du socle, en régime code, refuse un nom
  de l'instance : la correction est un rôle, un renvoi complet ou un texte inventé, jamais un
  contournement.

## Serveur partagé

L'hôte héberge aussi d'autres projets. On n'y crée et on n'y modifie que ce qui appartient à ancrage,
et la liste complète de ce qui lui appartient, avec la façon de s'y connecter, est dans le `CLAUDE.md`
du dépôt de données : l'hôte, ses dossiers et ses clés y sont nommés. Tout le reste est en lecture
seule, sauf accord explicite d'Edouard. Lire `NOTICE.md` et `REGISTRE.md` du dépôt `serveur` avant
d'intervenir sur l'hôte. Personne n'écrit sur le serveur (invariant 3 de `docs/modele/methode.md`) :
tout y arrive par git.

## Exploitation

Le pas-à-pas est dans `docs/exploitation.md`. L'essentiel :

- **La mécanique est celle du modèle** (`modele-projet`, cible `serveur`) : `deploiement/` et
  `tests/deploiement/`, les deux actions `.github/actions/modele-image-*` et
  `.github/workflows/modele-version.yml` sont gérés, et ne se modifient pas ici (un défaut se
  corrige dans `modele-projet`, puis `copier update`). Ses décisions : M-0003 à M-0006, dans
  `docs/modele/decisions/`. Après chaque déploiement réussi, `deployer.sh` fait le ménage des
  images du projet (`docs/exploitation.md`, « Les images »), et refuse un dossier de données vide
  ou changé (« Débloquer un déploiement »). Ce qui est à ancrage :
  - `deploiement/projet.env` : les commandes de la CLI, `SAUVEGARDER`, `VERIFIER` et `REPORTER`
    (le rejeu du registre des suppressions), `REPORTER_SECTION`, et `VERIFIER_CONTENU` (le contenu
    de l'instance, monté sur `/contenu`, depuis le dépôt de données). Un test (`src/serveur/projet-env.test.ts`) tient le
    report et son titre dans le runbook, et `VERIFIER_CONTENU` ; le job `image` de `ci.yml` exerce
    le report dans l'image ;
  - `deploiement/compose.projet.yml` (l'ancien tunnel en est sorti à la version N+1), les `.cles` des
    secrets (`TUNNEL_TOKEN` en est sorti à la version N+2), les jobs `verifier`, `deploiement` et `image` de `ci.yml`.
  - La CLI (`src/serveur/cli.ts`) garde ses formes sur fichier tant qu'un instantané d'avant
    l'alignement peut servir : l'ancien `restaurer.sh` s'en sert.
- **Deux dépôts** (M-0004, § 8) : ce dépôt porte le code, `ancrage-donnees` l'instance (`env/`,
  `secrets/`, `.sops.yaml`, `cles/`, `contenu/`). Le serveur clone les deux.
- **Mise en ligne** :
  - le staging suit `main` ici et la branche des données que nomme son env : il se met à jour à chaque
    fusion sur l'un ou l'autre ;
  - la prod suit la plus haute étiquette annotée `vX.Y.Z` d'ici, **avec l'accord d'Edouard**
    (`modele-version.yml` publie l'image), et la plus haute étiquette `donnees-AAAA.MM.JJ.n` du dépôt
    de données, elle aussi à Edouard ;
  - dans les deux cas, la sonde déploie en 5 minutes au plus.
- **Version qui échoue** : la précédente est remise en service, et la version ratée n'est jamais
  retentée. On corrige, puis on pose une nouvelle étiquette. D'ici là, Healthchecks reste
  « down » : c'est voulu.
- **Retour arrière** : `bash ~/ancrage/deploiement/deployer.sh prod --retour`. Le retour vers le
  couple d'avant la scission (une image `v0.11.x` avec le commit d'un dépôt unique) n'est pas pris
  en charge : une étiquette de ce dépôt ne peut viser une version d'avant sa naissance. On corrige,
  puis on pose une nouvelle étiquette.
- **Restauration** : `bash ~/ancrage/deploiement/restaurer.sh prod <dossier> --oui`. Pour une
  archive du Drive, ajouter `--cle /dev/stdin` : la clé hors ligne ne touche jamais le disque du
  serveur.
  - Le report rejoue le registre des suppressions de la base remplacée sur l'instantané
    (`cli.js rejouer-suppressions --dossiers`), pour que les comptes supprimés depuis
    l'instantané ne reviennent pas.
  - Si le report échoue (base en service illisible, ou sans aucun compte, image qui ne connaît pas
    la commande), la restauration est abandonnée sans rien changer. `--sans-report`, qui remplace
    `--sans-registre`, la force : les comptes supprimés depuis l'instantané reviennent, et le rejeu
    à la main est alors obligatoire (`docs/exploitation.md`, « Rejouer le registre à la main »).
  - Données en service vides (serveur perdu) : rien à reporter, les comptes supprimés depuis
    l'instantané reviennent ; même rejeu à la main.
  - Un instantané d'avant l'alignement (un fichier `.sqlite`) se restaure par l'ancien
    `restaurer.sh`, tiré de l'historique du dépôt de données (`ceb8048`, qui n'existe pas dans ce
    dépôt public ; il demande l'historique complet du clone des données, sinon l'archive se tire du
    poste) : `docs/exploitation.md`, « Restaurer un instantané d'avant l'alignement ».
- **Secrets** : ils se refont sur le poste, depuis le clone du dépôt de données, par
  `scripts/modele/secrets.ps1 refaire`, puis une PR du dépôt de données ; leurs `.cles` restent ici.
  Un changement de secret n'entre en service en prod qu'avec l'étiquette de données suivante.
- **Comptes** :
  - le compte propriétaire se crée par `docker exec <conteneur> node dist/serveur/cli.js proprietaire` ;
  - un téléphone perdu se remplace par `secours-proprietaire` ;
  - les deux commandes écrivent un lien qui est un secret. Edouard les lance lui-même, et le lien
    ne passe jamais par une conversation.
- **Exercice de restauration distante** et **échéances** : propres à l'instance, voir le `CLAUDE.md` du dépôt de données.
