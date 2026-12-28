# Le lot U2, tranche 5 : inviter à installer, et les deux langues

> **Pour les agents :** ce plan s'exécute tâche par tâche ; les étapes se cochent (`- [ ]`). La
> méthode du dépôt (`docs/modele/methode.md`) l'emporte là où une compétence diffère.

**Issue :** `ancrage#267`, sa tranche D et le reste de sa tranche E. **Demande :**
EdouardZemb/ancrage-donnees#313 et EdouardZemb/ancrage-donnees#315, les deux passes de l'audit.

**Objectif.** Quatre manques, relevés sur `main`. Rien n'invite à poser l'application sur l'écran
d'accueil : le manifeste la rend installable, mais aucun écran ne le dit, et le code n'écoute pas
l'évènement par lequel un navigateur offre de lancer l'installation. L'écran de fin de séance ne dit
pas les jours de suite, que l'aperçu et la progression comptent déjà. L'encart des nouveautés nomme
des boutons dans la langue de sa ligne : à l'accueil, pour une personne dont l'interface est en
français et le cours en allemand, il cite des noms que le cours n'affiche pas ; dans ce cours, écrit
en allemand, il cite le lien du compte et la page de confidentialité sous un nom que l'écran donne
en français. Dans le compte, le choix de la langue ne dit pas qu'un cours garde la sienne. Avant de
rendre un examen, la confirmation ne compte pas les questions sans réponse, et son bouton pour
continuer porte le mot du passage à la question suivante.

**Exécution :** une tâche à la fois, le test d'abord, par la session. Les tâches 2 à 5 sont une PR
chacune, relue avant sa fusion, chacune sur `main` à jour. Chaque tâche écrit dans les nouveautés ce
qu'elle livre, et rien de plus. Rien ne change dans le journal, l'API ni le format des contenus. La
tâche 5 change la notice de confidentialité : une PR de données régénère son instantané aussitôt
après la fusion du code.

Plan maître : `.claude/plans/2026-12-27-lot-u2.md`

## Les décisions

- **U2-D25. La confirmation d'un examen compte ce qui manque.** Avant de rendre, la confirmation dit
  le nombre de questions sans réponse, et qu'elles comptent comme fausses ; sans question en
  attente, elle garde sa phrase. Une question, le singulier. Le nombre est celui des questions de
  l'examen moins celui des réponses données : la liste des réponses est courte tant que la dernière
  question n'est pas atteinte, et pleine après un rechargement. Son bouton pour continuer prend un
  mot à lui, « Prüfung fortsetzen », « Continuer l'examen », et non celui du passage à la question
  suivante. La confirmation passe déjà à la ligne quand elle ne tient pas : à 360 px de large, ses
  deux boutons gardent 44 px de haut et ne sortent pas de l'écran.
- **U2-D26. Un nom cité par l'encart est dans la langue de l'écran qui le porte.** Les lignes des
  nouveautés et la phrase de la notice citent des noms entre guillemets. Au rendu, un nom qui est un
  texte de l'interface d'un cours (`TEXTES_COURS`) est donné dans la langue du cours ; un nom qui
  est un texte de l'application (`textes`) est donné dans la langue de la personne. Dans un cours,
  l'encart est écrit dans la langue du cours : seuls les noms de l'application changent, ceux du
  lien du compte et de la page de confidentialité. À l'accueil, il est écrit dans la langue de la
  personne : un nom d'un cours prend la langue de ses cours quand ils ont tous la même ; quand ils
  en ont deux, il est donné dans les deux, celle de la ligne d'abord, l'autre entre parenthèses ;
  sans cours, rien ne change. La ligne garde ses guillemets et le reste de son texte. Le texte des
  entrées ne change pas : une entrée publiée ne se retouche pas, et le remplacement se fait au
  rendu. Un nom se rend par la clé de son texte. Quand plusieurs clés d'un dictionnaire portent le
  même texte et se traduisent autrement, une table écrite à la main dit la clé : c'est le cas de
  « Weiter », que la descente, une carte et une question portent, et de « Continuer ». Un test lit
  chaque nom cité par chaque entrée, dans les deux langues : il est dans cette table, ou toutes les
  clés qui portent son texte ont la même traduction, ou il est l'un des quatre autres (deux boutons
  de l'écran verrouillé, deux exemples de prononciation), listés ; aucun n'est dans les deux
  dictionnaires. Une entrée à venir qui cite un nom inconnu ou ambigu fait échouer ce test ; un
  libellé renommé, que cite une entrée publiée, rejoint la liste des autres. La liste de toutes les
  nouveautés, repliée dans le compte, n'est pas l'encart : elle garde la langue de la personne.
- **U2-D27. Le choix de la langue dit qu'un cours garde la sienne.** Dans le compte, sous les
  boutons du choix, sur sa propre ligne, une phrase : « Ein Kurs bleibt in seiner eigenen Sprache. »,
  « Un cours garde sa propre langue. »
- **U2-D28. La fin de la séance dit les jours de suite.** Sous le titre des trois écrans de fin de
  « Heute » (la séance arrêtée, une série faite, la portion du jour faite), une ligne dit le nombre
  de jours de suite, compté comme dans l'aperçu et la progression, jours libres compris, avec les
  textes de la progression, au singulier pour un jour. À zéro, la ligne est absente : la portion
  peut être faite sans réponse aujourd'hui ni hier. La fin de l'écoute, qui a son écran, ne change
  pas.
- **U2-D29. La fin d'une séance faite dans la page invite à installer, dans le navigateur
  seulement.** Tout en bas de l'écran de la séance arrêtée et de celui d'une série faite, une ligne
  propose de poser l'application sur l'écran d'accueil. Ces deux écrans demandent une réponse donnée
  dans la page : leur état est en mémoire, et un rechargement les efface. L'écran de la portion
  faite, lui, paraît dès l'ouverture : il ne porte pas l'invitation, ni la fin de l'écoute, ni
  l'écran où il n'y a rien à faire. La ligne ne paraît ni dans l'application installée (affichage
  `standalone`, ou `navigator.standalone` vrai), ni une fois refermée sur cet appareil. Là où le
  navigateur a offert de lancer l'installation (`beforeinstallprompt`, écouté dès l'évaluation de
  `main.tsx`, avant le chargement), un bouton la lance ; la ligne se retire après la réponse, quelle
  qu'elle soit, et l'appareil s'en souvient, comme à l'évènement `appinstalled`. Ailleurs, la ligne
  dit le geste : sur un iPhone ou un iPad, le bouton de partage puis l'ajout à l'écran d'accueil ;
  sinon, le menu du navigateur, s'il l'offre, la phrase restant vraie là où il n'offre rien. Un
  bouton la referme, de 44 px. L'installation est une affaire de l'application : ses textes sont
  dans `textes`, dans la langue de la personne, comme le lien du compte dans un cours.
- **U2-D30. L'appareil garde que l'invitation a été refermée, et la notice le dit.** Une clé du
  `localStorage`, `ancrage.installation`, sans identifiant de personne : elle vaut pour l'appareil,
  et reste après la déconnexion, le changement de personne et la suppression du compte, comme le
  code de l'appareil. L'apparence, autre choix de l'appareil, s'efface à la déconnexion ; cette clé
  reste, parce que le critère veut que la ligne ne revienne pas sur l'appareil. Elle ne dit rien de
  la personne. La notice l'ajoute aux deux phrases qui disent ce qui reste, dans les deux langues.
  `NOTICE_VERSION` est la date de la fusion et ne recule jamais. `main` est au 28/12/2026, que
  l'entrée 7 des nouveautés annonce, et la version qui suit la `v0.31.0` se prépare sur le commit de
  la fin de la tranche 4, qui les porte toutes deux : la notice de cette tâche prend donc une date
  d'après le 28/12/2026, et l'entrée 8 l'annonce par son champ `notice`.

## Mécanismes annoncés

- `src/client/cours/onglets/Examen.tsx:150` — `{t.examen_jetzt_abgeben}{' '}` — la confirmation n'a
  qu'une phrase, qui ne compte rien.
- `src/client/cours/onglets/Examen.tsx:159` — `{t.suivante}` — son bouton pour continuer porte le
  mot de la question suivante.
- `src/client/cours/onglets/Examen.tsx:143` — `beantwortet: reponses.filter((x) => x !== undefined).length,`
  — l'écran sait déjà combien de questions ont une réponse.
- `src/client/cours/textes-cours.ts:438` — `examen_jetzt_abgeben: 'Jetzt abgeben? Was falsch ist, kommt in «Heute» wieder.',`
  — la phrase d'aujourd'hui.
- `src/client/cours/textes-cours.ts:297` — `suivante: 'Weiter',` — le mot partagé.
- `src/client/EncartNouveautes.tsx:19` — `<li key={ligne}>{ligne}</li>` — une ligne est rendue telle
  qu'elle est écrite.
- `src/client/EncartNouveautes.tsx:77` — `const lignes = aMontrer.derniere.lignes[props.langue];` —
  dans la langue que l'écran donne à l'encart.
- `src/client/EncartNouveautes.tsx:30` — `{t.nouveautes_notice}{' '}` — la phrase de la notice cite
  la page de confidentialité dans la même langue.
- `src/client/cours/EcranCours.tsx:470` — `langue={langueDuCours(cours.cours.langue)}` — dans un
  cours, c'est la langue du cours.
- `src/client/ecrans/Accueil.tsx:255` — `<EncartNouveautes langue={app.langue} />` — à l'accueil,
  celle de la personne.
- `scripts/nouveautes-publiees.ts:12` — `const FICHIER = 'src/client/nouveautes.ts';` — la CI refuse
  qu'une entrée publiée change : le remplacement ne peut pas s'écrire dans les entrées.
- `src/client/ecrans/Compte.tsx:176` — `<legend>{t.langue_interface}</legend>` — le choix de la
  langue n'a que son titre.
- `src/client/cours/onglets/Heute.tsx:686` — `<h2>{t.heute_fin}</h2>` — la fin d'une série.
- `src/client/cours/onglets/Heute.tsx:713` — `<h2>{t.heute_fin}</h2>` — la fin de la portion du jour.
- `src/client/cours/onglets/Apercu.tsx:311` — `const enChaine = serie(parJour, aujourdhui, joursLibres);`
  — le compte des jours de suite, que la séance n'emploie pas.
- `src/client/main.tsx:18` — `window.addEventListener('load', () => {` — ce que la page écoute à son
  chargement : rien de l'installation.
- `src/client/cours/onglets/Heute.tsx:665` — `{etat.arretee !== undefined ? (` — la séance arrêtée,
  troisième écran de fin, avant les deux autres.
- `src/client/cours/onglets/Heute.tsx:684` — `) : seance.faites > 0 ? (` — une série faite : des
  réponses données dans la page.
- `src/client/cours/onglets/Heute.tsx:711` — `) : portionFaite ? (` — la portion faite, sans réponse
  dans la page : cet écran paraît dès l'ouverture.
- `src/client/cours/textes-cours.ts:491` — `progression_serie_1: '1 Tag in Folge',` — les textes des
  jours de suite existent, avec leur singulier.
- `src/client/cours/textes-cours.ts:478` — `descente_weiter: 'Weiter',` — le nom que cite l'entrée 7,
  et que deux autres clés portent aussi.
- `src/client/cours/EcranCours.tsx:443` — `app.t.compte_lien` — dans un cours, le lien du compte est
  dans la langue de la personne.
- `src/domaine/notice-gabarit.test.ts:188` — `'2026-12-28'` — un test fige la version de la notice,
  et d'autres ses deux phrases.
- `vite.config.ts:24` — `display: 'standalone',` — l'affichage de l'application installée.
- `src/client/appareil.ts:10` — `const CLE = 'ancrage.appareil';` — une clé de l'appareil, sans
  personne, que la déconnexion garde.
- `src/client/nouveautes.ts:166` — `const PREFIXE = 'ancrage.nouveautes.';` — une marque par
  personne, que la déconnexion efface pour les autres.
- `src/domaine/notice-gabarit.ts:22` — `export const NOTICE_VERSION = '2026-12-28';` — la version
  de la notice.
- `src/client/nouveautes.test.ts:22` — `expect(NOUVEAUTES.findLast(({ notice }) => notice !== undefined)?.notice).toBe(NOTICE_VERSION);`
  — une notice changée s'annonce.

## Outils et cas limites

- `beforeinstallprompt` — Chromium l'émet une fois, parfois après le chargement, et seulement s'il
  juge l'application installable ; Safari et Firefox ne l'émettent jamais ; l'évènement retenu ne
  lance l'installation qu'une fois — un module l'écoute dès l'évaluation de `main.tsx` et le garde ;
  l'écran de fin lit ce module à son montage, et les tests unitaires émettent un évènement factice,
  avec `prompt` et `userChoice`.
- Playwright — son Chromium n'émet pas `beforeinstallprompt` dans un parcours, et `emulateMedia` n'a
  pas `display-mode` — le parcours émet l'évènement factice dans la page, et lit que le bouton
  appelle `prompt` ; sans évènement, il lit la phrase du geste ; l'application installée n'est
  gardée que par les tests unitaires.
- `matchMedia('(display-mode: standalone)')` — happy-dom le résout, à faux — seul le cas installé
  demande de remplacer `matchMedia` dans un test.
- `navigator.standalone` — propre à Safari sur iOS, absent ailleurs — vrai, il dit l'application
  installée. L'iPhone ou l'iPad, lui, se reconnaît à l'agent du navigateur, ou à un Mac qui se
  touche (`maxTouchPoints`) : c'est ce qui choisit la phrase du partage ; un test pose chacun.
- Le `localStorage` refusé — une fenêtre privée peut lever à la lecture comme à l'écriture — la
  lecture rend « pas refermée », l'écriture ne lève pas : l'invitation revient, sans erreur.
- Les guillemets — une ligne en allemand écrit «Nom», une ligne en français « Nom », avec des
  espaces ordinaires — le remplacement lit les deux formes et garde celle de la ligne, et un test
  par forme.
- Un texte porté par plusieurs clés — « Weiter » est le mot d'une carte, d'une question et de la
  descente, traduits autrement — la table écrite à la main donne la clé, et un test rend « Weiter »
  en « Continuer », et l'inverse.
- L'accueil — il renvoie vers le cours quand la personne n'en a qu'un, et vers le compte quand elle
  n'en a pas : son encart ne se voit qu'avec deux cours — le parcours pose le cours voisin, sa
  langue passée à l'allemand ; « sans cours » est un test de la fonction.
- Un nom cité qui est aussi un mot courant (« Weiter ») — le même mot peut paraître dans la ligne
  hors des guillemets — le remplacement ne touche que ce qui est entre guillemets, et un test rend
  une ligne où le mot paraît des deux façons.
- Le texte agrandi et la largeur de 320 px — la confirmation de l'examen et la ligne d'installation
  s'allongent — le parcours lit à 360 px que rien ne sort de l'écran ; la confirmation passe à la
  ligne sous le compteur.

## Effets cherchés

- La confirmation plus longue (U2-D25) — la ligne de réglages de l'examen, qui porte le compteur, le
  minuteur et le bouton « Abgeben », et les parcours qui rendent un examen par ce bouton — ils
  passent ; la confirmation prend sa propre ligne si elle ne tient pas.
- Le mot neuf du bouton pour continuer et la phrase qui compte (U2-D25) — les tests de l'examen qui
  lisent la phrase de la confirmation avec des questions sautées, la liste de ses boutons et le mot
  de la question suivante — ils suivent le texte neuf ; le minuteur, qui remet sans confirmation, ne
  change pas.
- Le remplacement des noms (U2-D26) — l'encart d'un cours, celui de l'accueil, et la liste de toutes
  les nouveautés du compte, qui rend les mêmes lignes — la liste du compte ne remplace rien ; les
  tests de l'encart passent, une ligne sans nom cité est rendue telle quelle.
- Les langues des cours, à l'accueil (U2-D26) — une personne dont les cours ont une langue, deux, ou
  qui n'a plus de cours — un test par cas : la langue commune, les deux noms, rien.
- La phrase du compte (U2-D27) — le choix de la langue est un conteneur flexible, dont un test lit
  que les boutons tiennent sur une ligne — la phrase prend toute la largeur, sous eux ; le test
  passe.
- La ligne des jours de suite (U2-D28) — la première carte de la séance n'est pas sur cet écran ;
  l'écran de fin s'allonge d'une ligne — les parcours de la fin de séance passent.
- L'écoute du chargement (U2-D29) — `preventDefault` sur l'évènement retire la bannière
  d'installation que Chromium montrerait de lui-même — c'est voulu : l'invitation vient à la fin
  d'une séance, pas au chargement.
- La clé de l'appareil (U2-D30) — la déconnexion, le changement de personne et la suppression du
  compte, qui effacent des familles de clés par préfixe — la clé n'a le préfixe d'aucune famille ;
  un test par geste lit qu'elle reste, et le commentaire de l'effacement de l'appareil la nomme.
- La notice changée (U2-D30) — son instantané au dépôt de données (`references/notice.json`), que
  sa CI compare au code, les tests du gabarit, qui figent sa version et ses deux phrases, et
  l'encart, qui l'annonce — les tests suivent le texte ; une PR de données régénère l'instantané par
  `contenus:reference` dès la fusion du code, et la session la fusionne, tous les contrôles verts.
- Chaque tâche complète l'entrée 8 des nouveautés, que la tâche 2 ouvre — douze lignes au plus,
  dans les deux langues, et la première est la seule que montre l'encart d'un cours — la ligne la
  plus utile de la tranche passe en tête à chaque tâche ; le parcours des nouveautés ne mesure la
  suite repliée qu'à partir de deux lignes, et le dit quand il la saute.

## Revues

- revue du plan, contre le code : Tâche 1
- relecture du diff de la confirmation, avant sa fusion : Tâche 2
- relecture du diff des deux langues, avant sa fusion : Tâche 3
- relecture du diff des jours de suite, avant sa fusion : Tâche 4
- relecture du diff de l'invitation et de la notice, avant sa fusion : Tâche 5

---

### Tâche 1 : la revue du plan

- [x] Relire chaque mécanisme et chaque effet dans le code, par une autre session ; corriger.

### Tâche 2 : la confirmation d'un examen (U2-D25)

- [x] Tests d'abord, dans `Examen.test.tsx` : la confirmation dit le nombre de questions sans
      réponse et qu'elles comptent comme fausses, au singulier pour une seule, et garde sa phrase
      quand toutes ont une réponse ; le nombre est juste quand « Abgeben » est pressé avant la
      dernière question, et après la relecture d'un examen gardé ; son bouton pour continuer porte
      son mot, et ramène à la question.
- [x] Bout en bout, à 360 × 640 : la confirmation d'un examen de l'exemple, une question sautée,
      tient dans l'écran, ses deux boutons font 44 px de haut.
- [x] Les textes, dans les deux langues, et l'écran.
- [x] Dans les nouveautés : la confirmation compte ce qui manque.
      Les phrases de la tranche vont dans une entrée 8 : la version qui suit la `v0.31.0` est
      prévue au commit de la fin de la tranche 4, avec l'entrée 7 telle qu'elle y est. L'encart ne
      montre que l'entrée la plus récente : si cette version n'est pas partie à la clôture du lot,
      l'entrée 8 rejoint la 7 avant l'étiquette. La `v0.32.0` est partie le 27/12/2026, sur ce
      commit : l'entrée 7 est publiée, et l'entrée 8 reste.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le dernier critère de la tranche E et U2-D25, par une autre session ;
      corriger ; la CI verte, puis la fusion.

### Tâche 3 : les deux langues (U2-D26, U2-D27)

- [x] Tests d'abord, sur des entrées inventées : la fonction qui rend une ligne (un nom d'un cours,
      un nom de l'application, un nom inconnu, deux noms dans une ligne, les deux formes de
      guillemets, la même langue des deux côtés, un mot cité qui paraît aussi hors des guillemets,
      « Weiter » et « Continuer » par la table, deux langues de cours) ; le test qui classe chaque
      nom cité par chaque entrée ; l'encart d'un cours en allemand pour une personne en français, et
      l'inverse ; l'encart de l'accueil pour des cours d'une langue, de deux, et sans cours ; la
      phrase de la notice ; la phrase du compte.
- [x] Bout en bout : une personne en français, sur le cours d'exemple et son voisin passé à
      l'allemand, lit à l'accueil un nom d'onglet tel que le cours l'affiche ; dans le cours, encart
      déplié, le lien du compte tel que l'en-tête l'affiche.
      Le parcours lit les noms que cite la dernière nouveauté, la seule que l'encart montre : tant
      qu'elle ne cite aucun nom d'un cours, il le note à son rapport, et l'accueil est gardé par un
      test de l'écran, sur une entrée inventée.
- [x] La fonction, la table, l'encart, l'accueil, le compte.
- [x] Dans les nouveautés : le compte dit qu'un cours garde sa langue. Que l'encart nomme un
      bouton comme l'écran ne s'annonce pas : la liste du compte, elle, garde la langue de la
      personne, et qui a la même langue des deux côtés n'y verrait rien.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre les troisième et quatrième critères de la tranche E, U2-D26 et U2-D27,
      par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 4 : les jours de suite en fin de séance (U2-D28)

- [x] Tests d'abord, dans les tests de « Heute » : la ligne sur l'écran de la séance arrêtée, d'une
      série faite et de la portion faite, avec le compte du jour, au singulier pour un jour ;
      absente à zéro, pendant une série, quand il n'y a rien à faire, et à la fin de l'écoute.
- [x] Bout en bout : au bout de la séance d'un compte neuf, la ligne dit un jour.
- [x] L'écran, avec les textes de la progression.
- [x] Dans les nouveautés : la fin de la séance dit les jours de suite.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le troisième critère de la tranche D et U2-D28, par une autre session ;
      corriger ; la CI verte, puis la fusion.

### Tâche 5 : l'invitation à installer (U2-D29, U2-D30)

- [x] Tests d'abord, du module : l'évènement retenu, lancé une fois ; `appinstalled` ;
      l'application installée, par l'affichage et par la propriété de Safari ; la clé de
      l'appareil, lue et écrite, et le stockage refusé ; le geste à dire, d'après le navigateur.
- [x] Tests d'abord, de l'écran : la ligne sur l'écran de la séance arrêtée et sur celui d'une série
      faite, avec le bouton quand l'évènement est retenu et la phrase du geste sinon, dans la langue
      de la personne ; absente sur la portion faite dès le montage, à la fin de l'écoute, quand il
      n'y a rien à faire, pendant une série, dans l'application installée et une fois refermée ;
      refermée, elle ne revient pas à la fin de la série suivante ni après un nouveau montage ; la
      déconnexion, le changement de personne et la suppression du compte gardent la clé.
- [x] Bout en bout, à 360 × 640 : à la fin de la séance d'un compte neuf, la ligne paraît, son
      bouton de fermeture fait 44 px ; refermée, la clé de l'appareil est posée, et elle y est
      encore après une déconnexion ; avec l'évènement factice, le bouton lance l'installation ; au
      rechargement de la page, aucune invitation.
- [x] Le module, l'écoute dès `main.tsx`, l'écran, les textes dans les deux langues, vérifiés sur la
      documentation des systèmes.
- [x] La notice, dans les deux langues, ses tests, sa version d'après U2-D30, et son annonce dans
      la dernière entrée des nouveautés ; la ligne des nouveautés.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre les critères de la tranche D, U2-D29 et U2-D30, par une autre session ;
      corriger ; la CI verte, puis la fusion.
- [x] La PR de données qui régénère `references/notice.json`, aussitôt après, fusionnée par la
      session tous les contrôles verts.

### Tâche 6 : l'essai sur le staging

- [x] Essayer d'abord soi-même ce qui s'essaie sans téléphone.
- [ ] Dire à Edouard ce qu'il regarde au téléphone : la fin d'une séance dans le navigateur, avec
      les jours de suite et l'invitation, sur Android et sur un iPhone ; la même fin dans
      l'application installée, sans invitation ; l'encart des nouveautés à l'accueil et dans le
      cours, interface en français ; le choix de la langue ; la confirmation d'un examen avec une
      question sautée. Noter sa réponse dans l'issue du lot.
