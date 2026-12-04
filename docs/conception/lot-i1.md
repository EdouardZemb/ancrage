# Lot I1 : l'interface d'un cours en français (ancrage#111)

Le lot I1 (issue ancrage#111) donne une version française aux écrans d'un cours : ses onglets, ses
boutons, la séance du jour, les cartes, l'examen et les progrès. Jusque-là, l'interface d'un cours
suivait déjà la langue du cours (décision 3 du lot 1d), mais `textesDuCours` n'avait que
l'allemand, et le rendait pour toute langue. Un deuxième cours de l'instance est en français
(EdouardZemb/ancrage-donnees#239) : la personne qui l'ouvrait lisait des menus allemands, même avec
le français choisi pour le reste de l'application.

Le lot tient en une PR, sans plan à part : ses critères sont ceux de l'issue, acceptés par Edouard
le 03/12/2026 (« ok pour les défauts »). **Le comportement est fixé par le code et les tests.** Le
lot ne change ni le journal, ni l'API, ni le manifeste, ni la notice, ni le stockage de l'appareil :
un cours en `de` s'affiche exactement comme avant.

## Les décisions

- **I1-D1. Une table par langue, les mêmes clés.** `TEXTES_COURS` (`src/client/cours/textes-cours.ts`)
  a une table `de`, les phrases du prototype, et une table `fr` aux mêmes clés et aux mêmes repères
  `{nom}`. Deux tests le gardent (`textes_cours_memes_cles_en_de_et_fr`,
  `textes_cours_memes_reperes_en_de_et_fr`), éprouvés par une clé retirée et par un repère renommé ;
  un troisième relève un libellé resté en allemand.
- **I1-D2. Une langue inconnue prend l'allemand.** `langueDuCours` ne reconnaît que `fr`, au mot
  près ; toute autre valeur de `langue`, `FR` ou `it` compris, donne l'allemand, comme avant le lot.
  Le format du manifeste ne change pas : `langue` reste une chaîne libre.
- **I1-D3. Les formats suivent la langue, l'allemand reste tel quel.** `formatsDuCours` rend trois
  formats. En allemand, ceux d'avant le lot, sans retouche : la date d'ouverture d'une étape du
  Lernplan en `JJ.MM.AAAA`, le jour d'une réponse ou d'un examen (« Ergebnis », « Fortschritt ») en
  `AAAA-MM-JJ`, la note avec un point. En français, toute date en `JJ/MM/AAAA` et la note avec une
  virgule. L'unification des jours allemands en `JJ.MM.AAAA` reste une suite possible, hors du lot.
- **I1-D4. Les pluriels.** Les formes au singulier de l'allemand (`_1`, `_une`) ont leur pendant
  français, choisi par le même code. Une phrase qui compte sans forme au singulier est tournée pour
  tenir à 0 comme à 1 (« Réponses au total : {n} ») : le français ne dit jamais « 1 réponses ».
- **I1-D5. Le vocabulaire.** Les noms d'écrans du prototype deviennent des noms français
  (« Aujourd'hui », « Programme », « Vue d'ensemble », « Fiches », « Progrès ») ; « Fach » devient
  « boîte », « Unit » devient « Unité ». Les libellés propres au premier cours
  (`examen_avec_modules`, l'échelle suisse de `examen_anleitung`) sont traduits tels quels : ils se
  dériveront des modules servis dans ancrage#35.
- **I1-D6. Les tests d'onglet lisent la langue du cours.** `contexteDeTest` donne les libellés de la
  langue du cours servi, comme `EcranCours` ; les tests existants, en allemand, ne changent pas. Un
  test en français couvre la barre d'onglets et l'en-tête (`EcranCours.test.tsx`), le Lernplan et
  les progrès, dates et note comprises.
- **I1-D7. Le bout en bout lit une variante de l'exemple.** Le cours d'exemple reste seul et en
  allemand : la suite principale suppose un seul cours. Le parcours `cours-en-francais.spec.ts`, de
  la suite à compte neuf (`pnpm e2e:mise-a-jour`), copie `exemple-contenu/` dans son dossier de
  sortie, passe sa `langue` à `fr`, et la fait servir comme cours d'exemple par
  `ANCRAGE_EXEMPLE_CONTENU` (`servirVersion`, `compteNeufSurHeute`) : aucun contenu n'est monté, et
  le garde-fou des chemins de données (`garde-fou-donnees.test.ts`) tient. Le téléphone du test est
  en français.

## Hors du lot

- Choisir la langue de l'interface d'un cours par personne (la décision 3 reste).
- Une troisième langue.
- L'administration, qui reste en français seulement.
