# Lot M26 : des objectifs et des examens de palier dans le programme (ancrage#355)

Le programme dit ce qu'on doit savoir faire à chaque étape, range ses étapes par paliers, propose l'examen de
chaque palier à sa date, et se décale sans toucher au contenu (étude : `EdouardZemb/ancrage-donnees#337`).
Tout tient à des clés facultatives du manifeste : sans elles, aucun écran ne change.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#375,
repris par ancrage#381 ; l'implémentation, ancrage#376 (le format, le journal), ancrage#378 (les paliers, les
objectifs, l'examen de palier) et ancrage#385 (le décalage).

## Ce que le lot reprend

Il fait évoluer l'existant : la clé `planning`, l'onglet du programme, celui de l'examen, « Heute », et le
chemin de l'absence (ADR-0018) pour ce que la personne règle. Ni onglet, ni route, ni table, ni stockage
local nouveau.

## Les décisions

**Le format**

- **M26-D1. Tout est dans `planning`, et tout est facultatif.** Une étape gagne `objectifs`, de un à
  cinq `{ id, texte }`, et `palier`, l'identifiant d'un palier. Le planning gagne `paliers`, une liste
  de `{ id, titre, but, examen? }`, et `decalage`, un booléen.
- **M26-D2. Les identifiants des objectifs et des paliers sont ceux du format** (ADR-0003) : uniques
  dans le contenu, inscrits dans `ids.lock`. Un texte retouché garde sa coche.
- **M26-D3. Dès qu'un palier est déclaré, chaque étape nomme le sien** ; les étapes d'un palier se
  suivent, et les paliers sont dans l'ordre des étapes. Refusés : un palier sans étape, un palier
  inconnu, une étape sans palier, un palier repris après un autre. Une étape insérée ne décale ainsi
  aucun compte.
- **M26-D4. `examen` d'un palier** vaut `{ date | semaine, taille, barre }` : la forme de ses étapes, une
  taille de 5 à 60 questions, une barre de 0,5 à 1. Il ne précède pas la dernière étape de son palier, et
  les examens des paliers se suivent, chacun après celui d'avant.
  Il demande un module `examen` au cours, dont il prend le tirage et le temps par question.
- **M26-D5. Sans `decalage: true`, le programme ne se décale pas.** Un cours qui n'emploie pas la clé
  garde ainsi ses écrans, et le programme d'une classe suit ses dates sans rien écrire.

**Le journal** (ADR-0022)

- **M26-D6. Une coche est un événement `objectif`** : `unite` est l'identifiant de l'objectif,
  `resultat` est `{ atteint }`. Le dernier du journal vaut. Un événement par objectif, et non la liste
  entière : deux appareils hors ligne qui cochent chacun le leur gardent les deux.
- **M26-D7. Le décalage est un événement `decalage`** : `unite` est l'identifiant du cours, `resultat`
  est `{ decalages: [{ depuis, semaines }] }`, le réglage entier, comme une absence ; le dernier vaut.
  `depuis` est le jour du geste, `semaines` va de 1 à 4, et la liste a douze entrées au plus. Revenir en
  arrière, c'est écrire la liste sans sa dernière entrée.
- **M26-D8. Le passage d'un examen de palier est un événement `examen`**, dont `resultat` porte en plus
  `palier`, facultatif. Il compte partout comme un examen.
- **M26-D9. Rien de tout cela n'est une progression.** `estDeLaProgression` tient déjà `objectif` et
  `decalage` à l'écart : ni révisions, ni série, ni départ du planning, ni « cours commencé ». Un appareil
  resté à la `v0.34.0` ou avant les prend pour une progression, comme une annulation (ADR-0021) : au plus,
  ils avancent le départ d'un planning en semaines, jusqu'à sa mise à jour. L'ADR l'écrit.
- **M26-D10. C'est la clé du contenu qui sépare les deux versions.** Ces événements ne naissent que dans
  un cours qui porte les clés, et une clé n'entre dans un cours monté qu'à la version qui suit celle qui
  la connaît (invariant 8). La version N, qui lit les clés, accepte aussi les trois formes : quand le
  premier événement part, la version d'avant est N ou plus. Les écrans peuvent donc suivre sur `main`
  sans attendre une étiquette, à la différence des ADR-0018 et 0021.

**Le programme**

- **M26-D11. Un palier est un repli** (`details`) : son titre, son but, et son avancement en une ligne
  (étapes ouvertes, objectifs cochés, examen). Celui de l'étape en cours est ouvert ; sans étape en
  cours, le premier qui a un examen non validé, sinon le dernier. La numérotation des étapes
  continue d'un palier à l'autre. Sans `paliers`, la liste est celle d'aujourd'hui.
- **M26-D12. Les objectifs sont des cases sous le titre de leur étape**, ouverte ou à venir : c'est l'avis
  de la personne, rien ne le lui refuse. Une étape sans palier en a aussi. Chaque case fait 44 px au
  doigt. Si l'appareil refuse de ranger la coche, elle ne change pas et le bandeau existant le dit.

**L'examen de palier**

- **M26-D13. Il tire en deux temps** : d'abord la moitié de ses questions, arrondie au-dessus, dans les
  modules des étapes de son palier ; puis le reste dans ceux de ce palier et des précédents, sans
  doublon. L'ordre est ensuite mêlé, et les contextes s'écrivent une fois toutes les questions tirées. Au
  premier palier, les deux temps ont la même matière. Un module qu'aucune étape ne cite n'y entre pas, la
  morphologie comprise, que `coursDeLExamen` ne retire pas ; ni une fiche pas encore rendue. Les modules
  sont toujours mêlés aux cartes, et le chrono est en marche. Un palier sans carte continue sur ses
  modules : l'arrêt faute de carte ne vaut que pour l'examen libre. Les choix proposés à une carte viennent
  de tous les paliers admis, dans les deux temps.
- **M26-D13 bis. Une matière trop courte.** Si le palier n'a pas de quoi faire sa moitié, le second temps
  complète ; si tout manque, l'examen est plus court. Il se compose à l'ouverture de ses réglages, qui
  disent donc le vrai nombre de questions. Sans aucune question, « Commencer » n'y est pas. Un examen
  écourté se juge sur ses questions : c'est à l'auteur du cours de donner assez de matière, et
  `docs/format-des-contenus.md` le dit.
- **M26-D14. Le verdict se dérive du journal et de la barre du manifeste.** « Validé » : un passage de ce
  palier a atteint la barre (points sur questions). « À repasser » : il y en a eu, aucun ne l'atteint.
  Le meilleur passage compte ; un moins bon ne retire rien. Une barre ou un contenu changés rejugent les
  passages. Un examen libre ne valide jamais un palier.
- **M26-D15. Les chapitres à revoir** sont les modules des questions manquées au dernier passage, les plus
  manqués d'abord, trois au plus. Une seule fonction les range, d'après les unités manquées : l'écran du
  résultat les tire de sa correction, sans attendre le journal, et son verdict compte le passage affiché ;
  le programme les tire d'`examensRelus`. Elle connaît tout ce que l'examen peut poser, phrases à trou et
  mots à corriger des fiches compris, sans élargir `modulesDesPosables`, que lit la vue du semestre. Un
  jeton n'a pas de réponse au journal : il n'y compte pas.
- **M26-D16. L'examen ouvre à sa date et ne ferme pas.** « Heute » l'annonce les sept jours d'avant, sur une
  ligne à lui, à côté du compte à rebours, que l'examen final existe ou non. Elle l'offre ensuite par un
  bouton jusqu'à ce qu'il soit validé, ou que celui du palier suivant s'ouvre : un seul à la fois, celui
  du palier le plus avancé si deux s'ouvrent le même jour, jamais plein. L'offre est là avant le premier
  geste de la séance, et sur les écrans sans séance : rien à faire, jour libre, fin, arrêt. Le programme
  l'offre toujours, validé compris.
- **M26-D17. Il se passe dans l'onglet de l'examen.** Le bouton y ouvre ses réglages figés (titre du
  palier, nombre de questions, barre, durée) et « Commencer », avec un lien vers l'examen libre. Le palier
  visé vit dans l'état de l'onglet : un rechargement avant « Commencer » ramène à l'examen libre. Un
  examen commencé passe d'abord : la reprise s'affiche, comme aujourd'hui. Un examen déjà remis s'efface
  devant le palier visé. Le passage gardé retient son palier, et son résultat propose de repasser ce
  palier-là, pas un examen libre.

**Le décalage**

- **M26-D18. Un seul endroit l'applique** : `planningDecale` rend un planning dont les dates (ou les
  semaines) sont déjà décalées, dans `usePlanningDuCours`. Tout ce qui le lit ensuite suit sans changer :
  « Heute », les sept jours, le rythme, le programme, l'examen. Un second lecteur est à part, la liste
  ouverte par défaut (`preferences.ts`) : elle se recalcule une fois le journal lu, avec le vrai départ et
  le planning décalé, sans toucher à un choix gardé. Un onglet déjà ouvert garde sa liste jusqu'au prochain
  chargement, ou au lendemain : une autre liste referait à neuf une série en cours.
- **M26-D19. Chaque entrée s'applique dans l'ordre** : elle repousse de `semaines` les étapes et les examens
  de palier dont la date, une fois les entrées d'avant appliquées, est après `depuis`. Dans un programme en
  semaines, elle doit aussi être après le départ : il avance chaque jour jusqu'à la première réponse, et un
  décalage posé avant elle refermerait la première étape. Une date écrite ne suit pas le départ : avec cette
  borne, un programme daté décalé avant la première réponse rouvrirait ses étapes au jour écrit. Ce qui était
  ouvert le jour du geste ne bouge plus (« Les limites »), et deux appareils au même journal ont les mêmes dates. L'examen
  final ne bouge pas.
- **M26-D20. Le geste est au bas du programme**, replié : de une à quatre semaines, la nouvelle date de la
  dernière étape, un avertissement si une étape ou un examen de palier passe l'examen final, puis
  « Décaler ». Le geste fait se dit, et le nombre de semaines est de nouveau à choisir : un second toucher ne
  décale pas deux fois. Revenir en arrière dit de même la date retrouvée, et combien d'étapes s'ouvrent
  aussitôt. Quand plus rien n'est à venir, ou après douze décalages, le décalage n'est pas offert ; le
  retour, si.
- **M26-D21. Si le cours perd `decalage: true`, les décalages sont ignorés**, et restent au journal.
- **M26-D22. Les chiffres de classe gardent les dates du manifeste** : le décalage d'une personne n'y
  apparaît pas, et la vue reste celle du cours.

**Partout**

- **M26-D23. La notice** dit que les objectifs cochés et le décalage choisi sont gardés, facultatifs, et ne
  servent qu'à la personne. Les nouveautés l'annoncent. Le cours d'exemple de l'image ne change pas ; les
  parcours prennent une copie retouchée du cours d'exemple.

## La mise en production

Les clés n'entrent dans un cours monté qu'à partir de la version qui suit la première étiquette posée après
ce lot (invariant 8). Dès qu'un cours monté en porte, le retour arrière ne redescend plus sous la première
version qui les connaît (`docs/exploitation.md`). Le staging lit le même cours : il ne montre les paliers
qu'à ce moment-là. Une PR de données régénère `references/notice.json` après la fusion du code.

## Les limites

- **Un départ qui avance après un décalage** (les premières réponses annulées, dans un programme en semaines)
  peut refermer une étape ouverte le jour du geste : le journal ne dit pas quel était le départ ce jour-là.
- **Deux appareils hors ligne qui décalent** ne s'ajoutent pas : la dernière liste entière vaut (M26-D7).
- **La liste ouverte par défaut ne suit le programme que tant que rien n'est rangé.** Dès que la personne
  change un réglage gardé, les listes du moment sont rangées avec lui, comme avant ce lot, et valent un choix.
- **« Revenir en arrière » touché deux fois** retire deux décalages, chacun annoncé par sa date.

## L'essai

Au conteneur, le 28/12/2026, sur une copie d'un cours réel à laquelle les clés ont été ajoutées, à 360 × 640,
en français, l'horloge du téléphone avancée jusqu'à la fin de janvier : décaler d'une semaine avant toute
réponse, retrouver les dates décalées deux et trois semaines plus tard, cocher un objectif, puis ouvrir et
commencer l'examen du palier depuis « Aujourd'hui », à sa date décalée. Les parcours
`e2e/mise-a-jour/paliers.spec.ts` font le reste sur une copie retouchée du cours d'exemple, en allemand et en français, jusqu'à
320 × 568. L'essai du vrai cours, au staging, attend la version qui peut porter les clés.
