# ADR-0025 — Une portée est gravée sur le téléphone par VexFlow, et son extrait se joue sans fichier

- **Statut** : accepté le 2027-01-01
- **Contexte amont** : `ancrage#466` (le lot MU1) ; l'étude au dépôt de données,
  `EdouardZemb/ancrage-donnees#412` ; ADR-0008 (hors ligne), ADR-0011 (où vit le contenu),
  ADR-0017 (les sons).

## Contexte

- Une carte d'un cours de musique porte quelques notes : deux mesures au plus, une ou deux portées.
  Il faut les dessiner et les faire entendre.
- Un dessin fait à la main, comme celui d'un schéma, ne tient pas : un cours en demande des centaines.
- Un son fabriqué d'avance, comme la voix d'une carte (ADR-0017), demande un fichier par extrait, une
  chaîne pour le produire, et une place dans le dépôt de données.
- L'application marche sans réseau (ADR-0008), sous une politique de contenu qui refuse le code venu
  d'ailleurs et les styles écrits dans la page.

## Options

1. **Des images faites à la construction du contenu.** Rien à charger sur le téléphone, mais une chaîne
   de gravure dans la CLI, des fichiers à servir par l'API, et un dessin qui ne suit ni le thème ni la
   largeur de l'écran.
2. **Graver soi-même.** Aucune dépendance, mais placer des altérations, des hampes et des ligatures
   est un métier : le résultat serait faux ou long à obtenir.
3. **Une bibliothèque de gravure sur le téléphone.** Le contenu n'écrit que la notation ; le dessin
   suit le thème et l'écran. En échange : une dépendance de plus, et son poids.

## Décision

**Option 3, avec VexFlow, et un son calculé.**

- **La bibliothèque** : VexFlow 4.2.5, sous licence MIT, fixée à sa version exacte. Seule son entrée
  à une police (`vexflow/bravura`) est prise : 154 Ko compressés, contre 308 pour l'entrée complète.
- **Chargée à la demande** : le morceau ne vient qu'à la première portée d'une séance. Le code chargé
  à l'ouverture ne grossit pas de plus de 5 Ko compressés sur tout le lot ; il en prend 4,1 à cette PR.
- **Précachée** : le service worker la prend avec le reste, et une portée se dessine sans réseau. Le
  précache passe de 1 124 à 1 681 Kio, pour tous les appareils, avec ou sans cours de musique.
- **Le contenu n'en dépend pas** : la notation d'un extrait (`docs/format-des-contenus.md`) est lue
  par le domaine, sans VexFlow. Seul `src/client/cours/musique/gravure.ts` l'importe : en changer ne
  touche aucun cours.
- **Le son** : un fichier WAV calculé sur le téléphone d'après les notes lues, à tempo fixe, joué par
  l'élément audio de la page. Aucun fichier à fabriquer, à stocker ni à servir ; rien ne change à la
  politique de contenu, qui permet déjà un son en `blob:`.

## Conséquences

- Une dépendance d'exécution de plus dans le client, la seule qui dessine. Sa mise à jour se relit à
  l'œil : un test garde ce que la gravure place, pas son allure.
- Le timbre est celui d'un calcul, pas d'un instrument : il sert à reconnaître une hauteur et un
  rythme. Un vrai timbre demanderait des échantillons, donc une autre décision.
- Un appareil sans cours de musique télécharge quand même le morceau, une fois, à l'installation.
