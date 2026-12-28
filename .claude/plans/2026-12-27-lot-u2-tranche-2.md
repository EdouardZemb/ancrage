# Le lot U2, tranche 2 : des listes où la ligne se touche

> **Pour les agents :** ce plan s'exécute tâche par tâche ; les étapes se cochent (`- [ ]`). La
> méthode du dépôt (`docs/modele/methode.md`) l'emporte là où une compétence diffère.

**Issue :** `ancrage#267`, sa tranche A, et les deux critères que son commentaire du 27/12/2026 y
ajoute. **Demande :** EdouardZemb/ancrage-donnees#313 et EdouardZemb/ancrage-donnees#315, les deux
passes de l'audit.

**Objectif.** Alléger les écrans de liste d'un cours. Aujourd'hui chaque ligne de l'aperçu, du plan,
de la liste des fiches et de la recherche porte un bouton plein : l'aperçu d'un cours de cinquante
chapitres en compte une soixantaine et fait dix-huit écrans de 360 × 740. Dans le plan, les pastilles
et le bouton laissent 140 px au texte d'une étape, dont le titre se coupe en plein mot. Le bouton le
plus visible d'une séance est celui de l'écoute, et dans le compte l'option choisie change de police.

**Exécution :** une tâche à la fois, le test d'abord, par la session. Les tâches 2 à 6 sont une PR
chacune, relue avant sa fusion, dans cet ordre : la tâche 3 reprend le bouton d'ouverture de la tâche
2, et la tâche 4 l'aperçu que la tâche 2 a retouché. Les tâches 2 et 3 partent de `main` après la
fusion de l'encart de la tranche 1 (`ancrage#276`), qui touche `Recherche.tsx`, `Planning.tsx` et
`composants-cours.tsx` : le lien de U2-D9 s'appuie sur son défilement retenu (U2-D3). Ce plan se
fusionne avant elle : ses lieux sont ceux de `main` d'aujourd'hui. Rien ne change dans le journal,
l'API ni le format des contenus.

Plan maître : `.claude/plans/2026-12-27-lot-u2.md`

## Les décisions

- **U2-D4. Dans une liste, toute la ligne ouvre.** Dans l'aperçu (chapitres et exercices), le plan
  (les étapes qui ont des cartes), la liste des fiches et les résultats de la recherche, la ligne
  garde un bouton d'ouverture : un signe « › » sans fond, à droite, dont la zone à toucher couvre
  toute la ligne. Il ouvre ce qu'ouvrait le bouton plein, et garde son nom d'aujourd'hui pour le
  clavier et un lecteur d'écran (« Lernen », « Üben », le mot de la fiche ; dans le plan, « Lernen: »
  suivi du titre). Le signe est une classe neuve : la règle du bouton plein, que d'autres écrans
  emploient, ne bouge pas. Une ligne qui n'ouvre rien (une étape sans carte) n'a ni bouton ni signe.
  Une fiche à remplir dont les saisies ne sont pas encore lues garde son bouton éteint ; son état
  (commencée, rendue), que disait le mot de son bouton, suit sa marque dans la liste. Une fiche
  corrigée ouvre, par sa ligne : neuve, « Bearbeiten » ; entamée, « Weitermachen » ; faite, son
  résultat, « Ergebnis ». Ses autres boutons restent discrets, au-dessus de la zone de la ligne, et se
  touchent seuls. Pour une fiche faite, c'est un écart à la lettre du premier critère, dont le bouton
  plein est « Neu beginnen » : il se fait accepter avant la PR de la tâche 2 ; sans accord, la ligne
  d'une fiche faite ouvre « Neu beginnen », comme aujourd'hui.
- **U2-D5. Un écran de liste porte au plus un bouton plein, celui de la suite.** Dans le plan, c'est
  l'étape en cours, si elle a des cartes. Dans l'aperçu d'un cours qui a un plan, c'est le chapitre
  que le plan ouvrirait pour l'étape du groupe ouvert (U2-D6) ; sans plan, ou sans groupe ouvert,
  aucun. Dans les fiches, c'est la première fiche à remplir qui n'est pas rendue ; sinon aucun. Dans
  la recherche, aucun. Ce bouton plein est le bouton d'ouverture de sa ligne, écrit avec son mot : la
  ligne n'en porte pas un second. Le compte se fait dans l'onglet, encart des nouveautés refermé.
- **U2-D6. Dans l'aperçu d'un cours qui a un plan, les chapitres se rangent par étape, un groupe
  ouvert.** Le rangement est celui des listes déroulantes (`parEtape`, lot U1) : un chapitre va à la
  première étape qui le cite, quel que soit le genre de l'étape, et ceux qu'aucune ne cite forment un
  dernier groupe. Dans un cours à manuels, chaque section range ses chapitres ainsi : l'ordre des
  étapes y remplace l'ordre du livre, et une étape à cheval sur deux sections a un groupe dans
  chacune. Une section dont aucun chapitre n'est cité reste à plat. Le groupe ouvert est celui de
  l'étape en cours ; si elle ne cite aucun chapitre (une révision sans module), c'est celui de la
  dernière étape ouverte qui en cite ; avant la première étape, aucun. Une fois le plan fini, ce
  groupe reste celui de la dernière étape ouverte, comme dans les listes déroulantes, alors que le
  plan n'a plus d'étape en cours. Les autres groupes sont
  repliés, et un groupe replié ne rend pas ses lignes. L'en-tête d'un groupe dit le titre de l'étape
  et le compte des cartes de ses chapitres, la somme de ses lignes, écrit court (« sûres/total »,
  comme une ligne d'exercice) pour qu'un titre courant tienne sur une ligne à 360 px. Le choix des groupes ouverts se
  garde le temps de l'écran du cours, comme les autres états d'onglet : revenir des cartes retrouve
  le groupe ouvert à la main. Il se garde par rang d'étape dans le plan, et non par titre : deux
  étapes au même titre s'ouvrent chacune pour elle, et une étape à cheval sur deux sections s'ouvre
  et se replie dans les deux d'un seul geste.
- **U2-D7. La première tuile de l'aperçu dit l'étape du groupe ouvert.** Une tuile sur toute la
  largeur dit, sous le titre de l'étape, les cartes sûres de ses chapitres sur leur total : le même
  compte que l'en-tête de son groupe et que la tuile du cours, qui suit. Pour une étape à cheval sur
  deux sections, la tuile compte l'étape entière : la somme de ses deux en-têtes. Le plan, lui, compte aussi
  les schémas et les mots de l'étape : les deux chiffres peuvent différer. Sans groupe ouvert, ou si
  ce total est nul, pas de tuile.
- **U2-D8. Dans le plan, le texte d'une étape a la largeur de la ligne.** Les pastilles passent sous
  le texte, sur une ligne ; la colonne de droite ne garde que le signe d'ouverture. Un titre ne se
  coupe plus par césure : il passe à la ligne entre deux mots, et chaque mot tient dans la largeur.
- **U2-D9. Le plan qui s'ouvre sur l'étape en cours offre le retour en haut.** Quand l'ouverture a
  fait défiler la page, au montage ou quand l'encart des nouveautés se referme (U2-D3), la ligne de
  l'étape en cours porte un bouton discret vers le haut, où est la barre d'onglets. Il fait défiler la
  page et donne le focus à l'onglet choisi de la barre : le clavier repart de là. Sans défilement, il
  n'y est pas.
- **U2-D10. Le bouton de l'écoute est discret.** Il prend la forme des boutons secondaires, pendant
  la séance et à sa fin, où le même bouton est rendu ; son nom et sa place ne changent pas.
- **U2-D11. Une option choisie garde sa police.** Dans le compte, la langue et l'apparence sont
  chacune un groupe de boutons accolés, sur une ligne, à la même police ; l'option choisie se marque
  par son fond et sa bordure, et par `aria-pressed`. La langue de la notice, qui a le même défaut,
  prend la même forme. Les noms des options ne changent pas : une nouveauté déjà publiée les cite,
  dans les deux langues. À 320 px, c'est le remplissage des boutons qui cède, puis le nom d'une option
  passe sur deux lignes dans son bouton ; le groupe reste sur une ligne. L'invitation, dont le groupe
  porte des boutons radio, garde sa forme.
- **U2-D12. La ligne du jour ne laisse aucun mot seul.** Chaque morceau de la ligne, entre deux
  « · », est insécable, par le mécanisme du plan (`.morceau`) : la ligne se coupe à un « · », jamais
  avant le dernier mot. Son texte ne change pas.

## Mécanismes annoncés

- `src/client/cours/onglets/Apercu.tsx:90` — `class="small-btn" onClick={() => ouvrirLesCartes(chapitre.id)}` —
  chaque chapitre de l'aperçu porte un bouton plein.
- `src/client/cours/onglets/Apercu.tsx:115` — `class="small-btn" onClick={exercice.ouvrir}` — chaque
  ligne d'exercice aussi.
- `src/client/cours/onglets/Apercu.tsx:129` — `<ul class="chapters" aria-labelledby={section.id}>` —
  une section rend tous ses chapitres à plat.
- `src/client/cours/onglets/Apercu.tsx:326` — `libelle={t.apercu_sures}` — la première tuile compte
  tout le cours.
- `src/client/cours/onglets/Planning.tsx:83` — `<span class="etat">` — les pastilles et le bouton
  d'une étape tiennent une colonne à droite du texte.
- `src/client/cours/onglets/Planning.tsx:89` — `class="small-btn"` — chaque étape qui a des cartes
  porte un bouton plein.
- `src/client/cours/onglets/Planning.tsx:114` — `window.scrollTo(` — le plan s'ouvre sur l'étape en
  cours, loin de la barre d'onglets.
- `src/client/styles.css:839` — `grid-template-columns: 2.6rem 1fr auto;` — la grille d'une ligne
  réserve sa troisième colonne au bouton.
- `src/client/styles.css:1451` — `hyphens: auto;` — le titre d'une étape se coupe par césure.
- `src/client/styles.css:892` — `font: 700 0.85rem var(--f-display);` — la forme du bouton plein, que
  portent aussi « Prüfen », l'examen et les réglages : elle ne change pas.
- `src/client/styles.css:126` — `overflow-wrap: anywhere;` — un mot plus large que sa ligne se coupe
  sans déborder : un titre coupé en plein mot ne se voit pas à un débordement.
- `src/client/styles.css:1454` — `ol.chapters .meta .morceau` — les morceaux insécables n'existent
  que dans le plan.
- `src/domaine/seances/planning.ts:104` — `export function parEtape` — le rangement d'une liste par
  étape existe, pour les listes déroulantes.
- `src/client/cours/onglets/Feuilles.tsx:322` — `if (etat === 'faite')` — le bouton plein d'une
  fiche faite recommence la fiche.
- `src/client/cours/onglets/Feuilles.tsx:423` — `ref={feuille.id === vueQuittee ? focaliser : undefined}` —
  « Ergebnis » est un bouton à part, qui reprend le focus au retour.
- `src/client/cours/onglets/Heute.tsx:578` — `{versLEcoute && <div class="controls">{versLEcoute}</div>}` —
  le même bouton d'écoute est rendu à la fin de la séance.
- `src/client/ecrans/Confidentialite.tsx:97` — `class={affichee === code ? 'principal' : 'secondaire'}` —
  la langue de la notice bascule entre les deux mêmes classes.
- `src/client/cours/onglets/Feuilles.tsx:356` — `class="small-btn"` — chaque fiche à remplir porte un
  bouton plein.
- `src/client/cours/onglets/Feuilles.tsx:413` — `class={principal ? 'small-btn' : 'ghost'}` — chaque
  fiche corrigée a son bouton principal plein, à côté des secondaires.
- `src/client/cours/onglets/Recherche.tsx:115` — `class="small-btn" onClick={() => ouvrirLesCartes(unite.module)}` —
  chaque résultat porte un bouton plein.
- `src/client/cours/onglets/Heute.tsx:393` — `class="small-btn" onClick={() => setEcoute(true)}` — le
  bouton de l'écoute est plein.
- `src/client/cours/onglets/Heute.tsx:744` — `formater(t.heute_compte` — la ligne du jour est un
  texte que le navigateur coupe où il veut.
- `src/client/ecrans/Compte.tsx:181` — `class={langue === code ? 'principal' : 'secondaire'}` —
  l'option choisie prend la classe du bouton principal, dont la police diffère.
- `src/client/ecrans/CompteApparence.tsx:17` — `class={choisie === choix ? 'principal' : 'secondaire'}` —
  de même pour l'apparence.
- `src/client/nouveautes.ts:34` — `«Wie das Gerät»` — une nouveauté publiée cite le nom d'une option
  de l'apparence.
- `src/client/ecrans/Invitation.tsx:120` — `<fieldset class="choix-langue">` — l'invitation partage la
  classe du groupe.
- `src/client/cours/onglets/Apercu.test.tsx:132` — `lernen_choisit_le_chapitre_et_ouvre_les_cartes` —
  les tests de l'aperçu cherchent le bouton par son nom, que U2-D4 garde.
- `src/client/cours/onglets/Planning.test.tsx:229` — `expect(bouton.textContent).toBe('Lernen');` —
  le test du plan attend le mot « Lernen » dans chaque bouton.
- `src/client/cours/onglets/Feuilles.test.tsx:760` — `toBe('small-btn')` — un test des fiches attend
  la classe du bouton plein sur « Neu beginnen ».
- `e2e/mise-a-jour/seance-du-jour.spec.ts:72` — `const TITRE_MINIMAL = 120;` — un parcours mesure déjà
  la largeur du titre d'une étape à 360 px.
- `src/client/contrastes.test.ts:77` — `const TEXTES_PORTES` — un fond neuf s'y déclare avec les
  textes qu'il porte.
- `src/client/cours/onglets/Recherche.test.tsx:114` — `name: t.apercu_lernen` — le test de la
  recherche cherche « Lernen », et lit ailleurs le texte des enfants d'une ligne.
- `src/client/cours/EcranCours.test.tsx:716` — `name: t.apercu_lernen` — un test de l'écran du cours
  aussi.
- `e2e/aide-cours.ts:212` — `name: de.feuilles_ausfuellen, exact: true` — un parcours cherche le
  bouton d'une fiche par son nom exact.
- `e2e/parcours-compte.spec.ts:909` — `ses lignes d'étapes comptent à 412 px` — un parcours mesure
  les lignes du plan.

## Outils et cas limites

- CSS — une zone étirée sur la ligne (`::after`, `inset: 0`) passe devant les autres boutons de la
  ligne si rien ne les remonte — le parcours des fiches touche un bouton secondaire d'une fiche
  corrigée, puis le titre de la ligne, et vérifie ce que chacun ouvre.
- happy-dom — il ne calcule aucune mise en page : « toute la ligne se touche » ne se prouve pas en
  test unitaire — un parcours touche la ligne par son titre, à gauche, loin du signe.
- testing-library — `getByRole('button', { name })` compare le nom entier, et un bouton réduit à un
  signe n'a plus son mot pour texte — le bouton porte son mot en `aria-label` ; les tests qui lisent
  `textContent` ou la classe du bouton sont réécrits, les autres passent tels quels.
- Playwright — `getByRole('button', { name })` cherche une partie du nom, sauf avec `exact` — les
  parcours cherchent le bouton dans sa ligne ; les noms ne changent pas.
- `overflow-wrap: anywhere` — avec lui un titre ne déborde jamais, il se coupe : « aucun titre ne
  déborde » passerait sans le code — le parcours pose `overflow-wrap: normal` et `hyphens: manual`
  sur chaque titre le temps de la mesure, et vérifie qu'il ne déborde pas, à 360 et à 320 px.
- happy-dom — `window.scrollTo` n'y déplace rien, et un clic n'y déplace pas le focus — le test du
  retour en haut espionne l'appel et lit `document.activeElement` après lui ; un parcours lit
  `scrollY` et l'élément qui a le focus.
- Le cours d'exemple — il a un chapitre par étape, des manuels et une révision sans module, et pas
  cinquante chapitres — les tests unitaires écrivent leurs cours : deux à quatre chapitres par étape,
  une révision qui cite des chapitres, une qui n'en cite pas ; un parcours sert une variante écrite
  de l'exemple, à cinquante chapitres et vingt étapes inventés, et mesure la hauteur de l'aperçu.
- Le routeur — `naviguer` fait défiler la page à chaque changement d'adresse : une ancre vers le haut
  passerait par lui — le retour en haut est un bouton, pas un lien d'adresse.
- Un morceau insécable — il ne se replie plus : avec des nombres à trois chiffres, en français, la
  ligne du jour pourrait dépasser l'écran — un parcours vérifie l'absence de défilement horizontal à
  320 px ; avec de tels nombres, que les comptes neufs des parcours n'ont pas, le plus long morceau
  se mesure à l'atelier, et sa largeur va dans la PR.

## Effets cherchés

- La ligne qui ouvre (U2-D4) — les tests et les parcours qui cherchent un bouton par son nom — les
  noms restent ; ceux qui lisent le texte ou la classe du bouton changent : `Planning.test.tsx`
  (`lernen_ouvre_les_cartes_de_l_etape`), `Feuilles.test.tsx` (la classe de « Neu beginnen »),
  `Recherche.test.tsx` (le texte des enfants d'une ligne).
- La ligne qui ouvre (U2-D4) — une fiche à remplir dont les saisies ne sont pas lues, qui ne doit pas
  s'ouvrir — son bouton reste éteint, et la ligne n'ouvre rien ; le test de `Feuilles.test.tsx` qui
  garde ce cas.
- La ligne qui ouvre (U2-D4) — les boutons secondaires d'une fiche corrigée, et le focus que
  « Ergebnis » reprend au retour d'un résultat — ils restent à toucher, et le focus revient sur le
  bouton qui a ouvert ; le parcours des fiches, et le test de ce retour.
- La ligne qui ouvre (U2-D4) — le clavier — un bouton d'ouverture par ligne, les boutons discrets
  d'une fiche après lui, et Entrée ouvre ; un test par liste.
- La ligne qui ouvre (U2-D4) — les autres listes qui partagent `ul.rebelles` avec la recherche (la
  progression, les fautes d'examen, les manqués du jour) — la zone étirée se pose sous `.recherche`
  seulement ; leurs tests.
- Un seul bouton plein (U2-D5) — un cours sans plan, et une liste de fiches toutes rendues — aucun
  bouton plein, et chaque ligne s'ouvre encore ; un test par cas.
- Les chapitres par étape (U2-D6) — un cours sans plan, et les sections d'un cours à manuels — sans
  plan rien ne change, et les trois titres de section du parcours restent seuls à leur niveau ;
  `apercu_sans_manuel_l_ecran_est_celui_d_aujourd_hui`, et `e2e/parcours-compte.spec.ts`.
- Les chapitres par étape (U2-D6) — l'ordre du livre dans un cours à manuels et à plan, que garde
  `apercu_manuels_chapitres_dans_l_ordre_du_livre_avec_leur_unit` — l'ordre des étapes le remplace :
  ce test est réécrit, et le dit.
- Les chapitres par étape (U2-D6) — les listes déroulantes, qui rangent par la même fonction — un
  chapitre a le même groupe dans les deux ; l'aperçu reprend `parEtape`, sans copie.
- Les chapitres par étape (U2-D6) — un chapitre cité par deux étapes, que l'analyse du contenu refuse
  déjà, ou par aucune — il paraît une fois ; un test, en défense.
- Les chapitres par étape (U2-D6) — le temps d'ouverture de l'aperçu, déjà au repère — un groupe
  replié ne rend pas ses lignes ; le test qui compte les lignes d'un cours de cinquante chapitres et
  de vingt étapes.
- La tuile de l'étape (U2-D7) — les tests qui lisent le total du cours — il reste écrit, en seconde
  place ; `apercu_affiche_les_chiffres_du_journal`.
- Le texte sur la largeur (U2-D8) — les morceaux insécables de la ligne d'une étape, et les mesures
  de ses lignes — ils tiennent ; `chaque_morceau_de_la_meta_est_insecable_dans_son_span`, et les
  parcours `e2e/parcours-compte.spec.ts` et `e2e/mise-a-jour/seance-du-jour.spec.ts`, dont le
  minimum du titre monte.
- Le retour en haut (U2-D9) — le point de départ du clavier, que l'ouverture du plan ne déplace pas —
  le bouton donne le focus à l'onglet choisi, en haut ; un test, et un parcours.
- Le retour en haut (U2-D9) — l'encart des nouveautés, qui retient la page puis la laisse défiler —
  pas de bouton tant que rien n'a défilé, le bouton après ; un test.
- Le bouton de l'écoute (U2-D10) — ses tests et son parcours, qui le cherchent par son nom, et la fin
  de la séance, qui le rend aussi — le nom ne change pas, et la fin de séance n'a plus ce bouton
  plein, ce que demande aussi la tranche D de l'issue ;
  `src/client/cours/ecoute/EcouteDeHeute.test.tsx` et `e2e/mise-a-jour/ecouter.spec.ts`.
- Les options (U2-D11) — l'invitation, qui partage la classe du groupe, et les tests de la notice —
  l'invitation garde ses boutons radio, la règle neuve porte une classe à elle ;
  `Confidentialite.test.tsx` et le parcours de la notice.
- Les options (U2-D11) — une nouveauté publiée, qui cite les noms des apparences — les noms restent ;
  `src/client/nouveautes.test.ts`.
- Les options (U2-D11) — le contraste du texte sur le fond de l'option choisie, dans les deux modes —
  le fond entre dans `src/client/contrastes.test.ts`.
- La ligne du jour (U2-D12) — les tests et les parcours qui lisent son texte — le texte ne change
  pas ; `Heute.test.tsx`, et `compteDeHeute` de `e2e/aide-cours.ts`.
- Les lignes des nouveautés — la dernière entrée, si une étiquette l'a publiée entre-temps — une
  entrée neuve reçoit les lignes ; la CI refuse une nouveauté publiée qui change.

## Revues

- revue du plan, contre le code : Tâche 1
- relecture du diff des lignes qui ouvrent, avant sa fusion : Tâche 2
- relecture du diff du plan, avant sa fusion : Tâche 3
- relecture du diff de l'aperçu par étape, avant sa fusion : Tâche 4
- relecture du diff de la séance, avant sa fusion : Tâche 5
- relecture du diff des options, avant sa fusion : Tâche 6

---

### Tâche 1 : la revue du plan

- [x] Relire chaque mécanisme et chaque effet dans le code, par une autre session : dix-neuf
      corrections, portées dans ce plan.

### Tâche 2 : la ligne qui ouvre, dans l'aperçu, les fiches et la recherche (U2-D4, U2-D5)

- [x] Avant le code : faire accepter l'écart d'une fiche faite, dont la ligne ouvre « Ergebnis ».
- [x] Tests d'abord : dans chaque liste, la ligne a un bouton d'ouverture à son nom d'aujourd'hui,
      qui ouvre ce qu'ouvrait le bouton plein ; une fiche aux saisies non lues reste éteinte ; une
      fiche corrigée ouvre ce que dit U2-D4 pour chaque état, et ses autres boutons sont discrets ;
      dans les fiches, le bouton plein est sur la première fiche à remplir non rendue, et nulle part
      quand toutes le sont ; dans l'aperçu et la recherche, aucun bouton plein.
- [x] Le bouton d'ouverture, commun aux listes, dans `src/client/cours/composants-cours.tsx` : le
      signe sous une classe neuve, ou le mot quand il est le bouton plein de l'écran ; sa zone étirée
      sur la ligne ; les autres boutons d'une ligne remontés au-dessus d'elle.
- [x] L'employer dans `Apercu.tsx`, `Feuilles.tsx` et `Recherche.tsx`, la zone étirée sous
      `.recherche` pour celle-ci.
- [x] Bout en bout, à 360 et à 320 px, en allemand et en français : toucher le titre d'un chapitre
      ouvre ses cartes ; toucher le titre d'une fiche l'ouvre, et un bouton secondaire d'une fiche
      corrigée ouvre le sien ; un résultat de recherche s'ouvre par sa ligne ; aucun défilement
      horizontal sur ces trois écrans ; dans l'onglet, au plus un bouton plein.
- [x] Une ligne des nouveautés, dans les deux langues, dans la dernière entrée pas encore publiée.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre les deux premiers critères de la tranche A et contre U2-D4 et U2-D5, par
      une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 3 : le plan, lisible à 360 px (U2-D4, U2-D5, U2-D8, U2-D9)

- [x] Tests d'abord, dans `Planning.test.tsx` : le bouton plein n'est que sur l'étape en cours, les
      autres étapes à cartes ont le signe, une étape sans carte n'a rien ; les pastilles sont sous le
      texte ; après un défilement d'ouverture, au montage ou à la fermeture de l'encart, la ligne de
      l'étape en cours porte le bouton vers le haut, qui appelle le défilement et donne le focus à
      l'onglet choisi ; sans défilement, pas de bouton. Réécrire `lernen_ouvre_les_cartes_de_l_etape`.
- [x] La ligne d'une étape, dans `Planning.tsx` et `styles.css` : le texte sur la largeur, les
      pastilles dessous, la césure retirée, le bouton vers le haut et son texte dans les deux langues.
- [x] Bout en bout, à 360 et à 320 px, en allemand et en français : sous `overflow-wrap: normal`,
      aucun titre d'étape ne déborde ; le titre d'une étape a au moins 230 px à 360 px
      (`TITRE_DU_PLAN` de `e2e/aide-cours.ts`, qui remplace `TITRE_MINIMAL`) ; le bouton ramène
      `scrollY` à zéro, et le focus à la barre d'onglets ; dans l'onglet, au plus un bouton plein.
- [x] Mesurer à l'atelier, sur un cours d'une vingtaine d'étapes : la largeur du texte, la hauteur de
      la page, et les titres, à 360 et à 320 px. Les chiffres vont dans la PR.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le quatrième critère de la tranche A, le premier critère ajouté, et
      U2-D8 et U2-D9, par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 4 : l'aperçu par étape, et sa première tuile (U2-D5, U2-D6, U2-D7)

- [x] Tests d'abord, dans `Apercu.test.tsx`, sur des cours écrits pour eux : un groupe par étape qui
      cite un chapitre, révision comprise, dans l'ordre du plan ; le groupe ouvert est celui de
      l'étape en cours, ou, quand elle ne cite rien, celui de la dernière étape ouverte qui cite ;
      avant la première étape, aucun ; les autres groupes sont repliés et sans lignes ; l'en-tête
      d'un groupe est la somme de ses lignes ; ouvrir un groupe rend ses lignes, et ce choix revient
      avec l'onglet ; le bouton plein est sur le chapitre que le plan ouvrirait ; la tuile de l'étape
      précède le total du cours, et manque sans groupe ouvert ; une section sans chapitre cité reste
      à plat ; un cours de cinquante chapitres et de vingt étapes rend vingt en-têtes et les seules
      lignes du groupe ouvert ; sans plan, l'écran d'aujourd'hui. Réécrire
      `apercu_manuels_chapitres_dans_l_ordre_du_livre_avec_leur_unit`.
- [x] Ce qui manque à `parEtape` pour dire le groupe ouvert, dans `src/domaine/seances/planning.ts`,
      testé là : un groupe porte son étape, `groupeEnCours` rend celui de la dernière étape ouverte,
      et `rangementParEtape` est la règle de `useParEtape`, sans son hook. L'aperçu passe par elle,
      une fois pour toutes ses sections : d'un planning lu à l'autre, une étape ne se reconnaît pas.
- [x] Bout en bout, à 360 et à 320 px, en allemand et en français, sur le cours d'exemple : le groupe
      de l'étape en cours est ouvert, un autre s'ouvre au toucher, la tuile de l'étape est la
      première, et rien ne défile de côté.
- [x] Bout en bout, sur une variante écrite de l'exemple à cinquante chapitres et vingt étapes
      inventés, à 360 × 740 : à l'ouverture, l'aperçu ne dépasse pas quatre écrans. Si le serveur ne
      sert pas une telle variante, le dire à Edouard avant la PR : la mesure resterait à l'atelier,
      et ce serait un écart à déclarer.
- [x] Mesurer à l'atelier, sur un cours de cinquante chapitres : la hauteur de l'aperçu à
      l'ouverture, et son temps d'ouverture. Les chiffres vont dans la PR.
- [x] Une ligne des nouveautés, dans les deux langues.
- [x] `lint`, `types`, `duplication`, `test`, `mutation` du domaine touché, `build`, `e2e`,
      `e2e:mise-a-jour`.
- [x] Relire le diff contre le troisième et le cinquième critères de la tranche A et contre U2-D6 et
      U2-D7, par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 5 : la séance, un bouton d'écoute discret et une ligne du jour sans mot seul (U2-D10, U2-D12)

- [x] Tests d'abord : dans `src/client/cours/ecoute/EcouteDeHeute.test.tsx`, le bouton de l'écoute
      n'a plus la classe du bouton plein, pendant la séance et à sa fin ; dans `Heute.test.tsx`,
      chaque morceau de la ligne du jour est dans son `.morceau`, et la ligne est faite de sa
      progression et de ces morceaux ; les tests d'avant gardent son texte.
- [x] Le code, dans `Heute.tsx` ; la règle `.morceau` de `styles.css`, sortie du seul plan.
- [x] Bout en bout, à 360 et à 320 px, en allemand et en français : la ligne du jour ne finit pas par
      un mot seul sur sa ligne, et rien ne défile de côté ; dans la barre de la séance, au-dessus de
      la question, aucun bouton plein, et le bouton de l'écoute est sans fond.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le sixième critère de la tranche A, le second critère ajouté, et U2-D10
      et U2-D12, par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 6 : des options à la même police, dans le compte et la notice (U2-D11)

- [x] Tests d'abord, dans `src/client/ecrans/Compte.test.tsx` et `Confidentialite.test.tsx` : l'option
      choisie et les autres portent la même classe, et `aria-pressed` dit le choix ; le fond de
      l'option choisie est dans `src/client/contrastes.test.ts`.
- [x] Le code, dans `Compte.tsx`, `CompteApparence.tsx`, `Confidentialite.tsx` et `styles.css`, sous
      une classe neuve.
- [x] Bout en bout, à 360 et à 320 px, en français et en allemand : les options de l'apparence sont
      sur une ligne, à la même police et à la même taille, choisies ou non, sans défilement de côté ;
      l'invitation garde ses boutons radio.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le septième critère de la tranche A, le second critère ajouté, et U2-D11,
      par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 7 : l'essai sur le staging

- [ ] Essayer d'abord soi-même ce qui s'essaie sans téléphone, sur le staging.
- [ ] Dire à Edouard ce qu'il regarde au téléphone : l'aperçu replié par étape et sa première tuile,
      une ligne qui s'ouvre au toucher dans chaque liste, le plan et son bouton vers le haut, le
      bouton de l'écoute, les options du compte. Noter sa réponse dans l'issue du lot.
