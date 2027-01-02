# Les commandes

Le détail des commandes que `CLAUDE.md` nomme, dans sa section « Commandes » : leurs options, leurs
cas et leurs codes de sortie. Le code fait foi ; un écart est un bug à corriger dans la même PR.

Sur le poste, `pnpm` s'appelle par `corepack pnpm …` ; en CI, `corepack enable` suffit.

## Tests et contrôles

- `corepack pnpm test` : tests unitaires et d'intégration (vitest). Les fichiers du domaine, du
  serveur et des outils partagent leurs processus (projet `partage`) ; ceux du client et de
  `scripts/` ont chacun le leur (projet `isole`), et un fichier qui appelle `vi.mock` se nomme dans
  `vitest.config.ts` pour l'avoir aussi : un test le refuse sinon.
- `corepack pnpm test:deploiement [fichier.bats]` : tests bats des scripts de déploiement, dans une
  image Docker de test (Docker est requis). C'est `sh tests/deploiement/lancer.sh`, le banc du
  modèle, que l'on peut aussi lancer tel quel dans Git Bash ; la CI lance la même commande.
- `corepack pnpm lint` : Biome.
- `corepack pnpm types` : TypeScript, client, service worker et serveur.
- `corepack pnpm duplication` : jscpd sur `src/`, `e2e/` et `scripts/`, tests compris (réglages dans
  `.jscpd.json`). Il refuse toute copie de 10 lignes ou plus (et d'au moins 50 jetons, le seuil par
  défaut de jscpd). Les déclarations `import` ne comptent pas : deux fichiers voisins peuvent avoir
  les mêmes. Une autre copie voulue se marque `// jscpd:ignore-start — <raison>` …
  `// jscpd:ignore-end` ; sinon, on la retire (fixture ou aide partagée).
- `corepack pnpm mutation` : tests de mutation (Stryker) des fichiers que nomme `mutate` dans
  `stryker.config.json`, la liste qui fait foi (côté serveur, elle porte la moitié serveur du
  module `acces`, ADR-0001). Échoue sous un score de 90 % ; rapport dans
  `reports/mutation/`. Les tests de ces fichiers n'ont pas de `describe` (Stryker ne retrouve pas un
  test placé dans une suite). En CI, la passe se fait en quinze groupes parallèles, `domaine`,
  `progression`, `journee` (ce que « Heute » compose), `choix` (les propositions
  d'une question), `examen` (l'examen blanc et son estimation), `seances` (le reste de `seances/`, et `feuilles/`), `ecoute`, `voix`, `cartes` (`cartes/`
  et les notions), `manuels`, `textes` (le reste de `contenu/`, et `cours/`), `corrections`, `notation` (la lecture des notes), `musique` (le reste d'un extrait, et le tirage de notes) et `serveur`, tirés de la même liste (`mutation.yml`), et chacun échoue
  sous 90 %. Un seul groupe,
  au poste : `corepack pnpm mutation --mutate "$(node scripts/mutation-groupe.mjs domaine)"`.
- `node scripts/survivants.ts [rapport]` : la porte des survivants (lot G1), que `mutation.yml`
  lance après chaque groupe. Elle lit `reports/mutation/mutation.json`, que Stryker vient d'écrire,
  et refuse (code 1) tout mutant qui survit ou qu'aucun test n'atteint, en nommant le fichier, la
  ligne et le mutateur ; un rapport absent ou illisible refuse aussi. Un survivant se tue par un
  test, ou s'annote sur sa ligne : `// Stryker disable next-line <mutateur>: <raison>`, la raison
  sur la même ligne. Une annotation tait tous les mutants de ce mutateur qui commencent sur la ligne
  suivante : l'expression visée se met seule sur la sienne, à droite de l'opérateur, ou la raison dit
  lequel est équivalent et quel test tue l'autre. Sans `next-line`, avec `all`, ou pour un mutant tu
  par la configuration de Stryker, la porte refuse.
- `node scripts/nouveautes-publiees.ts` : la porte des nouveautés, que lance le job `verifier`. Elle
  compare `src/client/nouveautes.ts` à celui de la plus haute étiquette `vX.Y.Z`, et refuse (code 1)
  une entrée publiée qui change, commentaires compris : la suite va dans une entrée neuve. Sans
  étiquette dans le clone, elle refuse aussi (`git fetch --tags`).
- `deploiement/projet.env` : un test (`src/serveur/projet-env.test.ts`) tient le report et son
  titre dans le runbook, et `VERIFIER_CONTENU` ; le job `image` de `ci.yml` exerce le report dans
  l'image.

## Développer et construire

- `corepack pnpm dev:serveur` : serveur en rechargement automatique.
- `corepack pnpm dev:client` : client Vite.
- `corepack pnpm build` : client, serveur et migrations dans `dist/`.
- `corepack pnpm start` : sert `dist/` (après `build`).
- `dev:serveur` et `start` servent le cours d'exemple (`exemple-contenu/`), et le disent au
  démarrage, sauf si `ANCRAGE_CONTENUS` désigne un autre dossier, par exemple
  `ANCRAGE_CONTENUS=../ancrage-donnees/contenu` : le vrai cours n'est servi que s'il est désigné
  (S1-D3).
- `corepack pnpm base:generer` : génère une migration Drizzle.
- `node scripts/icones.mjs` : régénère les icônes PNG de l'application installée à partir de
  `src/client/public/icone.svg`, avec le Chromium de Playwright. Les PNG sont versionnés.

## Les tests de bout en bout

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
  `e2e/mise-a-jour/explication-apres-faute.spec.ts` (lot M10), chacun sur son compte et sa base, et
  `e2e/mise-a-jour/descente.spec.ts` (lot N2), qui coupe le réseau et mesure la halte à 360 × 640.
  Les parcours du lot U2 y mesurent une mise en page, chacun sur son compte neuf : l'aperçu d'un
  grand cours, la barre de réponse, le bord de la barre d'onglets, les champs sans correction, les
  zones de 44 px, l'invitation à installer, les noms de l'encart, la question qui se place, les
  repères, le schéma dans l'écran, la suite d'une séance et les textes lisibles. Ceux du lot U3
  mesurent de même la liste des questions d'un examen (née de sa confirmation), l'examen et la fiche
  ouverts. La plupart tournent sur trois écrans, 360 × 640 en allemand puis 320 × 568 en allemand et
  en français, aucune des deux langues n'étant la plus longue partout : `pourChaqueEcran`
  (`e2e/mise-a-jour/compte-neuf.ts`) déclare les tests d'un parcours sur chacun. La suite prend près
  de cinq minutes.

## Le contenu et la mémoire

- La CLI de contenu (`corepack pnpm contenus:…`) et `verifier-contenu`, dans l'image :
  [`docs/format-des-contenus.md`](format-des-contenus.md), « Commandes ».
- `corepack pnpm memoire:ajuster` et `corepack pnpm memoire:rapport`, outils du poste, hors de
  l'image, sur une copie de la base : [`docs/exploitation.md`](exploitation.md), « Ajuster les
  paramètres de FSRS d'un cours » et « Le rapport de suivi ».

## La recherche du cours : `scripts/cours-absent.ts`

`node scripts/cours-absent.ts [--donnees <dossier>] [--commit <réf>]` cherche les textes du cours de
`<donnees>/contenu` (par défaut `ANCRAGE_DONNEES`, sinon `ancrage-donnees` à côté du clone
principal, même depuis un worktree) dans les fichiers suivis de `<réf>` (`HEAD` par défaut), sauf
ceux de `<donnees>/textes-toleres.txt`. Codes : 0 aucun texte ; 1 la recherche n'a pas pu tourner ;
2 un texte du cours ; 64 usage.

**Le hook.** Avec `--hook`, il lit l'entrée JSON de `PreToolUse` et n'agit que sur un `git push`
(S3-D6). Il coupe la commande à la première redirection (`>`, `2>`, `<`…), au premier `|`, `;`,
`&&` ou `||`, et lit `/c/…` donné à `git -C` comme `C:/…`. Sans dépôt de données à l'endroit
attendu (une session à distance), il avertit et laisse passer.

**Une seule recherche par envoi.** Il rassemble les commits que l'envoi publie
(`git rev-list <réf> --not --remotes=<distant>`, la tête d'abord), puis fait **une seule**
recherche, sur les octets des blobs (`git ls-tree`, `git cat-file`), sans `git archive` : les
attributs de git (`export-ignore`, encodage, filtres) ne jouent pas. Son coût ne dépend presque plus
du nombre de commits, mais d'abord de la taille de l'arbre de la tête. Sous un dossier temporaire,
un dossier par commit, nommé par son SHA complet : la tête posée en entier, chaque autre commit avec
les seuls fichiers dont le blob n'a pas encore été posé. Au début de chaque recherche, il retire les
dossiers `cours-absent-*` de plus d'une heure du dossier temporaire.

**Ce qui fait refuser.** Un chemin que le disque ne sait pas écrire (`..`, un segment vide, un
caractère de contrôle ; sous Windows `\ : * ? " < > |` ou un point ou une espace final), ou deux
noms qui se confondent (la casse), fait échouer la recherche, donc refuse, comme un arbre de tête
vide. Le refus nomme le commit par le dossier de chaque fichier cité : le premier commit de l'envoi
qui porte ce contenu, la tête de la première référence d'abord ; des commits plus anciens peuvent le
porter aussi, et il faut retirer le texte de chacun (réécrire la branche). Le message dit « un texte
du cours » seulement quand la CLI en a trouvé un ; sinon, la recherche n'a pas pu tourner.

**Le délai.** Il bloque aussi à son délai de 120 s (`"onFailure": "block"` sur le hook,
`.claude/settings.json`) : sans ce champ, un hook qui atteint son délai laisse passer l'envoi. Avec
lui, le hook bloque aussi s'il ne peut pas démarrer ou s'il plante (sans `node` 24 sur le PATH, par
exemple), et alors toute commande Bash ou PowerShell : le remède passe par `!`, ou par
l'installation de Node 24.

## Le contrôle avant l'envoi : `scripts/avant-envoi.sh`

Le hook git `pre-push`, géré par le modèle, lance `scripts/avant-envoi.sh` avec le distant et les
références que git lui donne. Il ne dépend pas de l'endroit où la session Claude est ouverte, là où le
hook ci-dessus ne joue que dans une session ouverte dans le clone (ancrage#134). Les deux se
complètent : sur le poste, un envoi fait par une session est cherché deux fois, et le hook Claude voit
aussi un envoi qui saute les hooks git.

**Ce qu'il fait chercher.** Les commits que les branches de suivi du distant n'ont pas, par
`node scripts/cours-absent.ts --envoi <distant> <sha>…`. Pour un distant donné par son adresse, il lit
celles d'`origin`. Une suppression, ou une référence dont le distant a déjà tous les commits (une
étiquette posée sur un commit de `main`), passe sans recherche. Le message d'un commit ou d'une
étiquette n'est pas cherché.

**Ce qu'il refuse.** Un texte du cours dans un des commits, même retiré par un commit suivant ; une
recherche qui n'a pas tourné (dépôt de données, dépendances ou Node 24 absents) ; une référence qui
n'est pas un commit ; une référence locale écrite avec une espace (`HEAD@{1 day ago}`), à nommer
autrement. Dans une session cloud (`CLAUDE_CODE_REMOTE` à `true`), il refuse aussi une étiquette, qui
est à Edouard, et un envoi sans la liste privée (`MOTIFS_INTERDITS`, ou
`~/.config/modele-projet/motifs-interdits.txt`).

**La pose des hooks.** Le script `prepare` de `package.json`, que lance `corepack pnpm install`, règle
`core.hooksPath` sur `.githooks` dans le clone, worktrees compris. Il ne fait rien hors de la racine
d'un clone (la construction de l'image), et n'échoue jamais. Un clone où rien n'est installé n'a aucun
hook : installer avant le premier envoi. Un `--no-verify`, et une écriture par l'API de GitHub,
échappent à ce contrôle.
