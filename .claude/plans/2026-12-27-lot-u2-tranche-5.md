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
  attente, elle garde sa phrase. Une question, le singulier. Son bouton pour continuer prend un mot
  à lui, « Weiter beantworten », « Continuer l'examen », et non celui du passage à la question
  suivante. La confirmation tient à 360 px de large : ses deux boutons gardent 44 px de haut et ne
  sortent pas de l'écran.
- **U2-D26. Un nom cité par l'encart est dans la langue de l'écran qui le porte.** Les lignes des
  nouveautés et la phrase de la notice citent des noms entre guillemets. Au rendu, un nom qui est un
  texte de l'interface d'un cours (`TEXTES_COURS`) est donné dans la langue du cours ; un nom qui
  est un texte de l'application (`textes`) est donné dans la langue de la personne. Dans un cours,
  l'encart est écrit dans la langue du cours : seuls les noms de l'application changent. À
  l'accueil, il est écrit dans la langue de la personne : les noms d'un cours prennent la langue de
  ses cours quand ils ont tous la même, et ne changent pas sinon. La ligne garde ses guillemets et
  le reste de son texte. Le texte des entrées ne change pas : une entrée publiée ne se retouche pas,
  et le remplacement se fait au rendu. Un test lit chaque nom cité par chaque entrée, dans les deux
  langues : il est un texte d'un cours, un texte de l'application, ou l'un des quatre autres (deux
  boutons de l'écran verrouillé, deux exemples de prononciation), listés ; aucun n'est dans les deux
  dictionnaires. Une entrée à venir qui cite un nom inconnu fait échouer ce test.
- **U2-D27. Le choix de la langue dit qu'un cours garde la sienne.** Dans le compte, sous le titre
  du choix, une phrase : « Ein Kurs bleibt in seiner eigenen Sprache. », « Un cours garde sa propre
  langue. »
- **U2-D28. La fin de la séance dit les jours de suite.** Sous le titre « Runde geschafft! », une
  ligne dit le nombre de jours de suite, compté comme dans l'aperçu et la progression, jours libres
  compris. Elle paraît sur les deux écrans de fin (une série faite, la portion du jour faite). Un
  jour, le singulier.
- **U2-D29. La fin de la séance invite à installer, dans le navigateur seulement.** Sur les mêmes
  deux écrans, tout en bas, une ligne propose de poser l'application sur l'écran d'accueil. Elle ne
  paraît ni dans l'application installée (affichage `standalone`, ou `navigator.standalone` vrai),
  ni une fois refermée sur cet appareil ; elle n'est sur aucun autre écran, donc ni au chargement ni
  pendant une série. Là où le navigateur a offert de lancer l'installation (`beforeinstallprompt`,
  retenu dès le chargement de la page), un bouton la lance ; la ligne se retire après la réponse,
  quelle qu'elle soit, et l'appareil s'en souvient. Ailleurs, la ligne dit le geste : sur un iPhone
  ou un iPad, le bouton de partage puis l'ajout à l'écran d'accueil ; sinon, le menu du navigateur.
  Un bouton la referme, de 44 px.
- **U2-D30. L'appareil garde que l'invitation a été refermée, et la notice le dit.** Une clé du
  `localStorage`, `ancrage.installation`, sans identifiant de personne : elle vaut pour l'appareil,
  et reste après la déconnexion et après la suppression du compte, comme le code de l'appareil. Elle
  ne dit rien de la personne. La notice l'ajoute aux deux phrases qui disent ce qui reste, dans les
  deux langues ; `NOTICE_VERSION` prend la date de la fusion, sans jamais reculer, et la dernière
  entrée des nouveautés, pas encore publiée, l'annonce.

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

- `beforeinstallprompt` — Chromium l'émet une fois, tôt, et seulement s'il juge l'application
  installable ; Safari et Firefox ne l'émettent jamais ; l'évènement retenu ne lance l'installation
  qu'une fois — un module l'écoute dès le chargement et le garde ; l'écran de fin lit ce module à
  son montage, et les tests unitaires émettent un évènement factice, avec `prompt` et `userChoice`.
- Playwright — son Chromium n'émet pas `beforeinstallprompt` dans un parcours — le parcours émet
  l'évènement factice dans la page, et lit que le bouton appelle `prompt` ; sans évènement, il lit
  la phrase du geste.
- `matchMedia('(display-mode: standalone)')` — happy-dom ne le résout pas, et le parcours tourne
  dans un onglet — le test unitaire remplace `matchMedia` ; le parcours rouvre la page sous
  `emulateMedia` n'ayant pas ce mode, et un test unitaire garde le cas installé.
- `navigator.standalone` — propre à Safari sur iOS, absent ailleurs — sa seule présence dit l'iPhone
  ou l'iPad, et choisit la phrase du partage ; un test pose la propriété.
- Le `localStorage` refusé — une fenêtre privée peut lever à la lecture comme à l'écriture — la
  lecture rend « pas refermée », l'écriture ne lève pas : l'invitation revient, sans erreur.
- Les guillemets — une ligne en allemand écrit «Nom», une ligne en français « Nom », avec des
  espaces insécables — le remplacement lit les deux formes et garde celle de la ligne.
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
- Le mot neuf du bouton pour continuer (U2-D25) — les tests et les parcours qui cherchent « Weiter »
  dans la confirmation — ils suivent le mot.
- Le remplacement des noms (U2-D26) — l'encart d'un cours, celui de l'accueil, et la liste de toutes
  les nouveautés du compte, qui rend les mêmes lignes — la liste du compte, écrite dans la langue de
  la personne, hors de tout cours, ne remplace rien ; les tests de l'encart passent, une ligne sans
  nom cité est rendue telle quelle.
- La langue commune des cours, à l'accueil (U2-D26) — une personne sans cours, ou dont les cours ont
  deux langues — rien n'est remplacé ; un test par cas.
- La ligne des jours de suite (U2-D28) — la première carte de la séance n'est pas sur cet écran ;
  l'écran de fin s'allonge d'une ligne — les parcours de la fin de séance passent.
- L'écoute du chargement (U2-D29) — `preventDefault` sur l'évènement retire la bannière
  d'installation que Chromium montrerait de lui-même — c'est voulu : l'invitation vient à la fin
  d'une séance, pas au chargement.
- La clé de l'appareil (U2-D30) — la déconnexion et la suppression du compte, qui effacent des
  familles de clés par préfixe — la clé n'a le préfixe d'aucune famille ; un test par geste lit
  qu'elle reste.
- La notice changée (U2-D30) — son instantané au dépôt de données (`references/notice.json`), que
  sa CI compare au code, et l'encart, qui l'annonce — une PR de données le régénère par
  `contenus:reference` dès la fusion ; le test de l'annonce passe avec la version neuve.
- Chaque tâche complète la dernière entrée des nouveautés — douze lignes au plus, dans les deux
  langues — une phrase s'ajoute à une ligne du même écran, ou deux lignes se fondent.

## Revues

- revue du plan, contre le code : Tâche 1
- relecture du diff de la confirmation, avant sa fusion : Tâche 2
- relecture du diff des deux langues, avant sa fusion : Tâche 3
- relecture du diff des jours de suite, avant sa fusion : Tâche 4
- relecture du diff de l'invitation et de la notice, avant sa fusion : Tâche 5

---

### Tâche 1 : la revue du plan

- [ ] Relire chaque mécanisme et chaque effet dans le code, par une autre session ; corriger.

### Tâche 2 : la confirmation d'un examen (U2-D25)

- [ ] Tests d'abord, dans `Examen.test.tsx` : la confirmation dit le nombre de questions sans
      réponse et qu'elles comptent comme fausses, au singulier pour une seule, et garde sa phrase
      quand toutes ont une réponse ; son bouton pour continuer porte son mot, et ramène à la
      question.
- [ ] Bout en bout, à 360 × 640 : la confirmation d'un examen de l'exemple, une question sautée,
      tient dans l'écran, ses deux boutons font 44 px de haut.
- [ ] Les textes, dans les deux langues, et l'écran.
- [ ] Dans les nouveautés : la confirmation compte ce qui manque.
- [ ] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre le dernier critère de la tranche E et U2-D25, par une autre session ;
      corriger ; la CI verte, puis la fusion.

### Tâche 3 : les deux langues (U2-D26, U2-D27)

- [ ] Tests d'abord : la fonction qui rend une ligne (un nom d'un cours, un nom de l'application,
      un nom inconnu, deux noms dans une ligne, les deux formes de guillemets, la même langue des
      deux côtés) ; le test qui classe chaque nom cité par chaque entrée ; l'encart d'un cours en
      allemand pour une personne en français, et l'inverse ; l'encart de l'accueil pour des cours
      d'une langue, de deux, et sans cours ; la phrase de la notice ; la phrase du compte.
- [ ] Bout en bout : une personne en français sur le cours d'exemple, en allemand, lit à l'accueil
      un nom d'onglet tel que le cours l'affiche, et dans le cours le lien du compte tel que
      l'en-tête l'affiche.
- [ ] La fonction, l'encart, l'accueil, le compte.
- [ ] Dans les nouveautés : rien ne change à l'écran pour qui n'a qu'une langue ; aucune ligne.
- [ ] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre les troisième et quatrième critères de la tranche E, U2-D26 et U2-D27,
      par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 4 : les jours de suite en fin de séance (U2-D28)

- [ ] Tests d'abord, dans les tests de « Heute » : la ligne sur l'écran de fin d'une série et sur
      celui de la portion faite, avec le compte du jour, au singulier pour un jour ; absente
      pendant une série et quand il n'y a rien à faire.
- [ ] Bout en bout : au bout de la séance d'un compte neuf, la ligne dit un jour.
- [ ] Les textes, dans les deux langues, et l'écran.
- [ ] Dans les nouveautés : la fin de la séance dit les jours de suite.
- [ ] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre le troisième critère de la tranche D et U2-D28, par une autre session ;
      corriger ; la CI verte, puis la fusion.

### Tâche 5 : l'invitation à installer (U2-D29, U2-D30)

- [ ] Tests d'abord, du module : l'évènement retenu, lancé une fois ; l'application installée, par
      l'affichage et par la propriété de Safari ; la clé de l'appareil, lue et écrite, et le
      stockage refusé ; le geste à dire, d'après le navigateur.
- [ ] Tests d'abord, de l'écran : la ligne sur les deux écrans de fin, avec le bouton quand
      l'évènement est retenu et la phrase du geste sinon ; absente dans l'application installée,
      une fois refermée, pendant une série et hors de la séance ; refermée, elle ne revient pas
      après un nouveau montage ; la déconnexion et la suppression du compte gardent la clé.
- [ ] Bout en bout, à 360 × 640 : à la fin de la séance d'un compte neuf, la ligne paraît, son
      bouton de fermeture fait 44 px ; refermée, elle ne revient pas après un rechargement ni après
      une déconnexion ; avec l'évènement factice, le bouton lance l'installation.
- [ ] Le module, l'écoute au chargement, l'écran, les textes dans les deux langues.
- [ ] La notice, dans les deux langues, sa version, et son annonce dans la dernière entrée des
      nouveautés ; la ligne des nouveautés.
- [ ] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre les critères de la tranche D, U2-D29 et U2-D30, par une autre session ;
      corriger ; la CI verte, puis la fusion.
- [ ] La PR de données qui régénère `references/notice.json`, aussitôt après.

### Tâche 6 : l'essai sur le staging

- [ ] Essayer d'abord soi-même ce qui s'essaie sans téléphone.
- [ ] Dire à Edouard ce qu'il regarde au téléphone : la fin d'une séance dans le navigateur, avec
      les jours de suite et l'invitation, sur Android et sur un iPhone ; la même fin dans
      l'application installée, sans invitation ; l'encart des nouveautés à l'accueil et dans le
      cours, interface en français ; le choix de la langue ; la confirmation d'un examen avec une
      question sautée. Noter sa réponse dans l'issue du lot.
