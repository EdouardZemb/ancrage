# Le lot U2, tranche 1 : la barre d'onglets qui ne bouge plus, l'encart court

> **Pour les agents :** ce plan s'exécute tâche par tâche ; les étapes se cochent (`- [ ]`). La
> méthode du dépôt (`docs/modele/methode.md`) l'emporte là où une compétence diffère.

**Issue :** `ancrage#267`, le premier critère de sa tranche B et les deux premiers de sa tranche E.
**Demande :** EdouardZemb/ancrage-donnees#315, la seconde passe de l'audit.

**Objectif.** Corriger deux défauts du premier écran d'un cours. Le premier vient de U1-D5 et n'est
que sur le staging : la barre d'onglets est à 84 px du haut sur les onglets à question et à 240 px
sur les autres, et un second toucher au même endroit retourne une carte. Le second date du lot A1, et
la dernière entrée des nouveautés, plus longue, l'aggrave : l'encart prend le premier écran du cours ;
quand la première question se tape au clavier, la page s'ouvre sous lui, et il n'est pas vu.

**Exécution :** une tâche à la fois, le test d'abord, par la session. Les tâches 2 et 3 sont une PR
chacune, relue avant sa fusion ; la tâche 3 part de `main` après la fusion de la tâche 2, dont elle
reprend trois fichiers et l'en-tête d'une ligne. Rien ne change dans le journal, l'API ni le format
des contenus.

Plan maître : `.claude/plans/2026-12-27-lot-u2.md`

## Les décisions

- **U2-D1. Dans un cours, l'en-tête tient toujours en une ligne.** Elle remplace U1-D5 : ce n'est plus
  l'onglet affiché qui le décide. Le signal `useEnSeance` et ses appels disparaissent. La marque sur
  `body` suit le rendu de l'en-tête du cours : un cours qui charge, introuvable, en erreur ou au droit
  retiré ne la pose pas, et garde l'en-tête de l'application. La ligne porte le titre, coupé s'il le
  faut, la recherche et le lien du compte, qui dit sa langue ; l'en-tête de l'application s'efface.
  L'état calme de l'enregistrement se tait dans tout le cours ; celui qui attend la personne reste
  écrit, sur sa ligne. Le titre du cours devient le titre de niveau 1 de la page, à la taille de la
  ligne : il n'est plus écrit en grand nulle part.
- **U2-D2. Dans un cours, l'encart passe sous la barre d'onglets, montre une nouveauté et replie les
  autres.** La barre d'onglets ne bouge donc pas quand il s'ouvre ou se referme, et le titre du cours
  précède le sien. Il porte son titre, la première ligne de la dernière entrée, les autres repliées,
  la phrase de la notice quand elle a changé, et « Verstanden ». Trois lignes restent le défaut du
  composant, que l'accueil garde. Elle amende A1-D9 : dans un cours, une seule ligne est en tête. Sur
  un écran de 360 × 640, le début de l'onglet se voit sous l'encart.
- **U2-D3. Tant que l'encart est ouvert dans un cours, rien ne déplace la page au montage d'un
  onglet.** Le champ d'une carte à saisir, celui d'un exercice, celui de l'examen et celui de la
  recherche ne prennent pas le focus, et le plan ne défile pas jusqu'à l'étape en cours. Le refermer
  rend le focus au champ, et fait défiler le plan. Cela vaut pour chaque champ qui apparaît tant que
  l'encart est ouvert, celui de la question suivante compris : l'issue ne rend le focus qu'une fois
  l'encart refermé. L'écran du cours sait si l'encart est ouvert, et le dit aux onglets par le
  contexte du cours.

## Mécanismes annoncés

- `src/client/cours/EcranCours.tsx:275` — `const [enSeance, setEnSeance] = useState(false)` —
  l'écran du cours ne réduit l'en-tête que sur le signal de l'onglet affiché.
- `src/client/cours/EcranCours.tsx:421` — `'cours en-seance'` — la mise en page d'une ligne tient à une
  classe que l'écran ne pose que pour les onglets à question.
- `src/client/cours/contexte-cours.ts:113` — `export function enSeanceSur` — le signal que huit
  onglets appellent.
- `src/client/styles.css:2228` — `body.en-seance header.app` — l'en-tête de l'application ne s'efface
  qu'avec cette marque.
- `src/client/cours/EcranCours.tsx:416` — `if (retire) {` — l'écran reste monté quand le droit est
  retiré, et ne rend qu'une phrase : sans onglet, la marque tombe aujourd'hui.
- `src/client/styles.css:2284` — `.cours.en-seance .save.calme` — l'état calme de l'enregistrement ne
  se tait que dans l'en-tête réduit.
- `docs/exploitation.md:739` — `« Gespeichert in deinem Konto »` — le runbook dit que cet état se lit
  dans l'en-tête du cours.
- `src/client/App.tsx:145` — `<h1>ancrage</h1>` — le seul titre de niveau 1, que l'en-tête réduit
  cache.
- `src/client/cours/EcranCours.tsx:424` — `<h2 class="titre-cours">` — le titre du cours est de
  niveau 2.
- `e2e/parcours-compte.spec.ts:156` — `async function titreDuCoursEnGrand` — un parcours exige le
  titre du cours en 24 px au moins sur l'aperçu.
- `src/client/cours/EcranCours.test.tsx:808` —
  `en_seance_l_en_tete_se_reduit_et_garde_l_etat_de_l_enregistrement` — un test attend la classe sur
  un onglet à question, et son retrait sur le plan.
- `e2e/aide-mise-en-page.ts:100` — `.cours.en-seance header.top` — la mesure de bout en bout de
  l'en-tête réduit cherche cette classe.
- `src/client/nouveautes.ts:124` — `Vor einer Frage ist die Kop` — la dernière entrée, pas encore en
  production, dit que l'en-tête est petit devant une question.
- `src/client/cours/EcranCours.tsx:422` — `<EncartNouveautes` — l'encart d'un cours est le composant de
  l'accueil, dans la langue du cours, au-dessus de l'en-tête et de la barre d'onglets.
- `src/client/EncartNouveautes.tsx:10` — `const LIGNES_EN_TETE = 3` — il montre trois lignes avant de
  replier la suite, où qu'il soit.
- `docs/conception/lot-a1.md:41` — `A1-D9` — la décision qui veut les trois lignes les plus utiles en
  tête.
- `src/client/EncartNouveautes.tsx:41` — `useState(() =>` — il décide seul, à son montage, s'il se
  montre : l'écran du cours ne le sait pas.
- `src/client/cours/EcranCours.tsx:468` — `progression.charge &&` — l'onglet se monte après la lecture
  du journal, donc après l'encart.
- `src/client/cours/questions/QuestionCarte.tsx:219` — `ref={focaliser}` — le champ d'une carte à
  saisir prend le focus à son montage ; la saisie est le réglage par défaut, et « Heute » est l'onglet
  où le cours s'ouvre.
- `src/client/cours/composants-cours.tsx:333` — `focaliser` — le champ d'un exercice à taper fait de
  même, et le navigateur fait défiler la page jusqu'à lui.
- `src/client/cours/onglets/Examen.tsx:196` — `ref={focaliser}` — le champ de l'examen aussi.
- `src/client/cours/onglets/Recherche.tsx:56` — `champ.current.focus()` — le champ de la recherche
  prend le focus s'il est vide.
- `src/client/cours/onglets/Planning.tsx:114` — `window.scrollTo` — le plan fait défiler la page
  jusqu'à l'étape en cours.

## Outils et cas limites

- happy-dom — il ne calcule aucune mise en page et ne charge pas la feuille de style : la place de la
  barre d'onglets et « visible » n'y existent pas — le parcours `e2e/parcours-compte.spec.ts` mesure
  la barre à 360 px, d'un onglet à question à un onglet sans, et y cherche un seul titre de niveau 1,
  celui du cours.
- Chromium — `focus()` ne fait défiler la page que si le champ est hors de l'écran, et il n'a pas de
  clavier virtuel : « la page est en haut » passerait sans le code — `e2e/mise-a-jour/nouveautes.spec.ts`
  affirme que le champ n'a pas le focus tant que l'encart est ouvert, puis qu'il l'a.
- Le tirage des exercices — l'onglet tire sa question au hasard, et trois exercices sur dix du cours
  d'exemple se tapent — le parcours choisit d'abord la famille dont toutes les questions se tapent,
  par le réglage du cours.
- Playwright — `toHaveText` lit aussi un élément caché — l'état en attente se vérifie par
  `toBeVisible`, à 360 px, sur un onglet sans question.
- Preact — il rappelle un `ref` qui passe d'absent à une fonction, pas un `ref` resté le même — le
  test `le_champ_prend_le_focus_quand_l_encart_se_ferme`.

## Effets cherchés

- L'en-tête en une ligne partout (U2-D1) — l'état de l'enregistrement, que l'en-tête entier montrait
  sur les onglets sans question — une réponse en attente ou l'absence de réseau y restent écrites et
  visibles ; les tests `etat_de_synchronisation_en_tete` et
  `stockage_indisponible_l_en_tete_ne_dit_pas_gespeichert`, et le parcours de bout en bout.
- L'état calme tu dans tout le cours (U2-D1) — `docs/exploitation.md`, « Lire un problème de
  synchronisation », qui le fait lire dans l'en-tête — le runbook change dans la même PR : seul l'état
  qui attend s'y lit.
- La marque sur `body` (U2-D1) — les écrans hors d'un cours, et un cours qui charge, introuvable, en
  erreur ou au droit retiré — ils gardent l'en-tête de l'application ; le test
  `sans_en_tete_de_cours_l_en_tete_de_l_application_reste`.
- Le titre de niveau 1 (U2-D1) — le titre de la page et l'ordre des titres d'un onglet, qui n'a que
  des titres de niveau 2 et 3 — un seul titre de niveau 1 visible dans un cours ; le parcours de bout
  en bout, sur deux onglets.
- Le titre à la taille de la ligne (U2-D1) — le parcours qui le voulait en grand sur l'aperçu — il
  part, avec son appel ; `enTeteDuCoursEnUneLigne` mesure la ligne sur un onglet sans question.
- L'encart sous la barre d'onglets (U2-D2) — la barre d'onglets, encart ouvert puis refermé — elle
  garde sa place ; le parcours de `e2e/mise-a-jour/nouveautes.spec.ts`.
- L'encart court (U2-D2) — l'accueil, qui porte le même composant — il y garde trois lignes ; le test
  `au_dela_de_trois_lignes_l_encart_replie_la_suite_et_le_compte_montre_tout`.
- L'encart court (U2-D2) — la largeur la plus étroite et la langue la plus longue — à 320 px et en
  français, « Compris » reste dans l'écran ; `e2e/mise-a-jour/cours-en-francais.spec.ts`.
- Le focus retenu (U2-D3) — la suite d'une série, où le champ de la question suivante prend le focus —
  sans encart, rien ne change ; le test `saisie_inverse_juste_presque_et_fausse` des cartes, qui garde
  ce focus, et ceux des questions à saisir. Encart ouvert, ce champ attend lui aussi ; le test
  `encart_ouvert_le_champ_de_la_question_suivante_attend_aussi`.
- La ligne des nouveautés sur l'en-tête — l'encart, dans les deux langues — elle dit l'en-tête d'une
  ligne dans tout le cours, et où est le compte ; la relecture de la PR.

## Revues

- revue du plan, contre le code : Tâche 1
- relecture du diff de l'en-tête, avant sa fusion : Tâche 2
- relecture du diff de l'encart, avant sa fusion : Tâche 3

---

### Tâche 1 : la revue du plan

- [x] Relire chaque mécanisme et chaque effet dans le code, par une autre session : quinze
      corrections, portées dans ce plan et dans le plan maître.

### Tâche 2 : l'en-tête d'un cours en une ligne, partout (U2-D1)

- [x] Tests d'abord, dans `src/client/cours/EcranCours.test.tsx` : sur un onglet sans question, la
      ligne porte le titre, la recherche et le compte ; `body` porte la marque du cours, et la perd au
      démontage ; `sans_en_tete_de_cours_l_en_tete_de_l_application_reste`. Réécrire
      `en_seance_l_en_tete_se_reduit_et_garde_l_etat_de_l_enregistrement`, qui attend l'ancienne classe.
- [x] Retirer `useEnSeance` du contexte, de sa fixture, des huit onglets, et le test
      `src/client/cours/onglets/en-seance.test.tsx`, qui n'a plus d'objet.
- [x] Porter les règles de `.cours.en-seance` sur `.cours`, et celles de `body.en-seance` sur la marque
      du cours ; retirer celles de l'en-tête entier d'un cours qui ne servent plus. Le titre devient un
      titre de niveau 1, et le lien du compte dit sa langue.
- [x] Bout en bout, dans `e2e/parcours-compte.spec.ts`, à 360 px : la barre d'onglets a la même place
      sur un onglet à question et sur un onglet sans ; un seul titre de niveau 1, celui du cours, sur
      deux onglets ; l'état en attente est visible sur un onglet sans question. Retirer
      `titreDuCoursEnGrand` et son appel ; `enTeteDuCoursEnUneLigne`, qui remplace
      `enTeteReduitEnUneLigne`, cherche la ligne sans la classe disparue.
- [x] Les textes : la ligne des nouveautés sur l'en-tête, dans les deux langues ; « Lire un problème de
      synchronisation » de `docs/exploitation.md` ; les commentaires qui décrivent U1-D5 dans
      `EcranCours.tsx`, `styles.css` et `e2e/aide-mise-en-page.ts`.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le critère de l'issue et contre U2-D1, par une autre session ; corriger ;
      la CI verte, puis la fusion.

### Tâche 3 : l'encart court, et jamais sauté (U2-D2, U2-D3)

- [x] Tests d'abord, dans `src/client/EncartNouveautes.test.tsx` : dans un cours, une ligne montrée et
      les autres repliées ; à l'accueil, trois. Dans les tests des cartes, des exercices, de l'examen,
      de la recherche et du plan : encart ouvert, le champ ne prend pas le focus et le plan ne défile
      pas ; `le_champ_prend_le_focus_quand_l_encart_se_ferme`.
- [x] L'écran du cours tient l'état de l'encart, le rend sous la barre d'onglets, et le passe au
      contexte ; les quatre champs et le plan le lisent.
- [x] Bout en bout, dans `e2e/mise-a-jour/nouveautes.spec.ts`, à 360 × 640, d'abord vu échouer : la
      famille d'exercices à taper choisie, encart ouvert, le champ n'a pas le focus, la page est en
      haut, la barre d'onglets est à sa place et le début de l'onglet est dans l'écran ; l'encart
      refermé, le champ a le focus et la barre n'a pas bougé. La même mesure sur un onglet sans
      question. Dans `e2e/mise-a-jour/cours-en-francais.spec.ts`, à 320 px : « Compris » dans l'écran.
- [x] Les textes : les commentaires de `src/client/nouveautes.ts` et de `src/domaine/nouveautes.ts` qui
      disent les trois lignes en tête.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre les deux critères de l'issue et contre U2-D2 et U2-D3, par une autre
      session ; corriger ; la CI verte, puis la fusion. La PR déclare un écart : le reste des
      nouveautés se déplie sur place, là où l'issue dit « un lien ».

### Tâche 4 : l'essai sur le staging

- [ ] Dire à Edouard ce qu'il regarde sur le staging : la barre d'onglets d'un onglet à l'autre ; et
      l'encart à l'ouverture du cours, sur un appareil ou un profil qui n'a pas refermé la dernière
      entrée, ou après avoir effacé les données du site. Noter sa réponse dans l'issue.
