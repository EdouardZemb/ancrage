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
chaque lot a livré, du lot 1a au lot M19, est dans le journal, [`CHANGELOG.md`](CHANGELOG.md) ; ses
décisions numérotées, dans `docs/conception/lot-<n>.md`.

**Ce qui est en service.**
- La prod suit la plus haute étiquette `vX.Y.Z` d'ici et la plus haute `donnees-AAAA.MM.JJ.n` des
  données, sur `https://ancrage.<domaine>` ; la version en ligne se lit sur `/api/sante`.
- Le staging suit `main` d'ici et `main` des données, sur `https://ancrage-staging.<domaine>` : il
  est l'aperçu de la prochaine étiquette.
- Le cours de l'instance est monté depuis le dépôt de données ; l'image ne porte que le cours
  d'exemple (ADR-0011).

**L'étape en cours** est la 2, la classe (milestone « Étape 2 — La classe »). L'accord de
l'enseignante est donné, et le cours est ouvert à la classe sans relecture préalable, par la
dérogation écrite dans son manifeste (invariant 9). L'application sert sur Android et sur iPhone.

**La dernière chose faite** est le lot M19 (ancrage#230) : la dernière révision de chaque carte vue
s'étale sur les trois semaines d'avant l'examen, au lieu du mur de la veille. Avant lui, le lot A1
(ancrage#186) : la première ouverture après une mise à jour montre ce qui est nouveau, et dit si la
notice a changé. Un lot au changement visible complète la dernière entrée de
`src/client/nouveautes.ts`. Puis le lot P1 (ancrage#35) : l'accueil liste les cours d'une personne
qui en a plusieurs, avec ce qui est dû dans chacun ; son essai au téléphone, sur le staging, reste à
faire. Avant encore, le lot F4 (EdouardZemb/ancrage-donnees#176) : l'apprenante remplit la fiche de
la semaine suivante avant sa correction, ses saisies restent sur le téléphone, et l'application les
juge quand la fiche corrigée arrive. La `v0.26.0`, en prod, accepte le type et le mode ; la version
qui les montre est sur le staging. Avant son étiquette : l'essai de l'arrivée d'une correction
(`docs/conception/lot-f4.md`), et la dernière entrée des nouveautés relue. La classe n'a pas à être
prévenue à part : l'encart le fait.

**La prochaine** est à choisir dans la milestone « Les fiches de la semaine » : le quiz calibré (F2,
ancrage-donnees#91), le bouton « signaler » (ancrage-donnees#92), les Units 7 à 22
(ancrage-donnees#93), que la compétence `/feuille` du dépôt de données transcrit en deux temps, à
venir puis corrigées. À côté, la mesure de l'aide dès la faute (lot M9, la `v0.21.0`) :
`memoire:rapport --depuis` le jour de sa mise en ligne, deux semaines après elle.

**Des règles des lots passés tiennent encore**, chacune écrite là où elle joue :
- une clé nouvelle du format n'entre dans un cours monté qu'à partir de la version qui suit celle
  qui la connaît (invariant 8) : `docs/format-des-contenus.md` donne la version de chaque clé ;
- le retour arrière ne redescend plus sous la `v0.17.0` (ADR-0014), puis, une fois en ligne la
  version qui suit la `v0.26.0`, sous la `v0.26.0` (ADR-0015, `docs/exploitation.md`).

La suite est dans les issues GitHub.

## Commandes

Sur le poste, `pnpm` s'appelle par `corepack pnpm …` ; en CI, `corepack enable` suffit. Le détail
(options, cas, codes de sortie) est dans [`docs/commandes.md`](docs/commandes.md).

- `corepack pnpm test` : tests unitaires et d'intégration (vitest).
- `corepack pnpm test:deploiement [fichier.bats]` : tests bats de `deploiement/`, dans Docker.
- `corepack pnpm lint` : Biome ; `corepack pnpm types` : TypeScript.
- `corepack pnpm duplication` : jscpd, qui refuse toute copie de 10 lignes ou plus.
- `corepack pnpm mutation` : Stryker, sur `mutate` de `stryker.config.json` ; échoue sous 90 %. Les
  tests des fichiers mutés n'ont pas de `describe`.
- `corepack pnpm dev:serveur` et `dev:client` : le serveur et le client en développement.
- `corepack pnpm build`, puis `start` : construit `dist/`, puis le sert. `dev:serveur` et `start`
  servent le cours d'exemple, sauf si `ANCRAGE_CONTENUS` désigne un autre dossier (S1-D3).
- `corepack pnpm e2e` : bout en bout Playwright (Pixel 7), après `build` ; `e2e:mise-a-jour` : le
  test des deux versions, et les parcours qui veulent un compte neuf.
- `corepack pnpm base:generer` : génère une migration Drizzle.
- `corepack pnpm contenus:…` : la CLI de contenu, sur `exemple-contenu/` par défaut ou sur
  `--contenu <dossier>` ([`docs/format-des-contenus.md`](docs/format-des-contenus.md), « Commandes »).
- `corepack pnpm memoire:ajuster` et `memoire:rapport` : outils du poste, hors de l'image, sur une
  copie de la base (`docs/exploitation.md`).
- `node scripts/cours-absent.ts` : cherche les textes du cours dans les commits ; c'est aussi le
  hook de l'envoi, et ce que lance `scripts/avant-envoi.sh` (« Méthode »).
- `node scripts/icones.mjs` : régénère les icônes PNG de l'application installée.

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

Le format, et les gestes d'une PR de contenu, sont dans
[`docs/format-des-contenus.md`](docs/format-des-contenus.md) (« Une PR de contenu »).

- Le vrai cours est au dépôt de données (`contenu/`, ses instantanés dans `references/`). Il n'entre
  jamais dans l'image : la chaîne le monte en lecture seule sur `/contenu`, après `VERIFIER_CONTENU`
  (ADR-0011).
- Le cours d'exemple, inventé, est dans `exemple-contenu/`, que l'image porte. Sans contenu monté,
  le serveur le sert hors de la prod, et le dit ; la prod refuse de démarrer.
- Aucun test vitest ne lit le cours de l'instance : ils lisent l'exemple, ou `exempleDeCours()`.
- Les PR de contenu se font au dépôt de données, leurs commandes depuis le clone du code, voisin
  (S3-D4). Ce dépôt ne reçoit que le cours d'exemple.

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
  celle des lots M1 à M12 est ancrage#11). Une PR qui touche un fichier de cette liste regarde sa
  case, et la coche si elle la règle.
- **`main` est protégée par une règle de GitHub** (dépôt public), et le garde de Claude refuse toujours
  de pousser sur `main`. Ne fusionner qu'après avoir vérifié que `gh pr checks` est entièrement vert.
- **Un survivant de Stryker** se tue ou s'annote avec sa raison, jugée contre la promesse écrite,
  jamais contre le seul résultat (`scripts/survivants.ts`, `docs/commandes.md`). Une promesse « ne
  fait que… » ou de coût se garde par un test qui observe le travail (un piège, un espion) : le plan
  nomme ce test, la revue finale le cherche.
- **Fini**, pour `ancrage`, comprend en plus : vérifié sur un téléphone Android.
- **Les rôles** : un texte de ce dépôt, public, ne nomme ni l'apprenante, ni la classe, ni l'école,
  ni l'enseignante, ni l'hôte, ni le domaine (S2-D6). Il les appelle par leur rôle ; les noms vivent
  au dépôt de données.
- **Le cours** : un texte de ce dépôt ne cite aucun texte du cours (S2-R9). Un exemple ou
  une fixture prend le cours d'exemple, ou un texte inventé, jamais une variante d'un élément du
  cours. Le hook `PreToolUse` `scripts/cours-absent.ts` (`.claude/settings.json`) le tient à
  l'envoi : il refuse tout `git push` dont un commit publié porte un texte du cours du dépôt de données
  voisin, et refuse aussi quand la recherche ne peut pas tourner ou atteint son délai de 120 s
  (`onFailure`). S'il ne peut pas démarrer (sans Node 24), il bloque toute commande : le remède
  passe par `!`. Sans dépôt de données à cet endroit, il avertit et laisse passer (S3-D6). Le hook git
  `pre-push` refait la recherche par `scripts/avant-envoi.sh`, où que la session soit ouverte, et
  refuse alors sans dépôt de données ; dans le cloud, il refuse aussi une étiquette, et un envoi sans
  la liste privée. `pnpm install` pose les hooks git. Le détail :
  [`docs/commandes.md`](docs/commandes.md).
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

Le pas-à-pas est dans [`docs/exploitation.md`](docs/exploitation.md). Ce qu'une session doit savoir :

- **La mécanique est celle du modèle** (cible `serveur`, M-0003 à M-0006) : `deploiement/`,
  `tests/deploiement/`, les actions `.github/actions/modele-image-*` et
  `.github/workflows/modele-version.yml` sont gérés, et ne se modifient pas ici (un défaut se
  corrige dans `modele-projet`). Sont à ancrage : `deploiement/projet.env` (les commandes de la
  CLI, dont `VERIFIER_CONTENU`), `deploiement/compose.projet.yml`, les `.cles` des secrets, et les
  jobs `verifier`, `deploiement` et `image` de `ci.yml`. La CLI (`src/serveur/cli.ts`) garde ses
  formes sur fichier : l'ancien `restaurer.sh` s'en sert.
- **Deux dépôts** (M-0004, § 8) : ce dépôt porte le code, `ancrage-donnees` l'instance (`env/`,
  `secrets/`, `.sops.yaml`, `cles/`, `contenu/`). Le serveur clone les deux.
- **Mise en ligne** : le staging suit `main` et la branche des données que nomme son env ; la prod
  suit la plus haute étiquette `vX.Y.Z` d'ici et la plus haute `donnees-AAAA.MM.JJ.n` des données,
  toutes deux **à Edouard**. La sonde déploie en 5 minutes au plus.
- **Une version qui échoue** n'est jamais retentée : la précédente revient, on corrige, puis on pose
  une nouvelle étiquette. Le retour arrière, la restauration (avec le rejeu du registre des
  suppressions) et les secrets sont des gestes 👤 du runbook.
- **Comptes** : `proprietaire` et `secours-proprietaire`, de la CLI, écrivent un lien qui est un
  secret. Edouard les lance lui-même, et le lien ne passe jamais par une conversation.
- **Exercice de restauration distante** et **échéances** : propres à l'instance, voir le `CLAUDE.md`
  du dépôt de données.
