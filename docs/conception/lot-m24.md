# Lot M24 : un jour libre et une pause annoncée (ancrage#251)

Le lot M24 laisse une personne annoncer un jour libre par semaine, ou une pause de 14 jours au plus, et
répartit l'effort sur les jours qui restent. Demande : EdouardZemb/ancrage-donnees#304.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** L'implémentation est ancrage#253 (la version qui
accepte) et ancrage#255 (celle qui émet) ; le calcul est dans `src/domaine/journal/absences.ts`, et le
choix de le garder au journal dans l'ADR-0018.

## Les décisions

- **M24-D1. Le réglage est un événement du journal**, d'un type nouveau, `absence` (ADR-0018), qui porte
  le réglage entier : `libre`, le jour de la semaine de 1 (lundi) à 7, ou `null` ; `pause`, `{ du, au }`, ou
  `null`. L'envoi, l'attente sans réseau, le second appareil, l'export et la suppression du compte sont
  ceux du journal, sans table ni route de plus.
- **M24-D2. Le réglage d'un jour** est le dernier événement `absence` posé ce jour-là ou avant. Un
  changement ne vaut donc que pour aujourd'hui et la suite : les jours libres passés le restent, et la
  série avec eux. Un jour à venir se lit sur le dernier réglage. Rien ne s'annonce après coup.
- **M24-D3. Hors des dérivations.** Les absences sont tenues à part des réponses et des examens : une
  absence n'ouvre pas le planning, ne dit pas le cours commencé, et aucune mesure de la mémoire ne la lit.
- **M24-D4. Deux versions.** Un serveur d'avant refuse tout lot qui porte un type inconnu. La `v0.30.1`
  l'accepte ; la version suivante l'émet, et ne s'étiquette qu'une fois celle-là en prod. Elle fixe le
  seuil du retour arrière (`docs/exploitation.md`).
- **M24-D5. Le rythme compte les jours où la personne révise**, au lieu des jours du calendrier, dans la
  même fonction pour « Heute », l'effort et les sept jours. Un jour libre ou de pause ne donne aucune
  carte neuve, et la prévision le montre vide : ce qui est dû passe au jour suivant, dans la portion.
- **M24-D6. Ces jours-là, « Heute » le dit, et garde ses révisions**, avec leur bouton. Rien n'est effacé
  ni reporté : l'échéance de chaque élément reste la sienne.
- **M24-D7. La série** saute un jour libre ou de pause sans réponse : il ne la casse pas et ne l'allonge
  pas. Une réponse ce jour-là compte comme un autre jour.
- **M24-D8. Les réglages** sont sous le but et le temps par jour, dans « Heute ». Une pause commence
  aujourd'hui ou plus tard, dure 14 jours au plus, et s'arrête d'un geste. L'effort et ce qui manquera se
  lisent sous le réglage dès qu'une absence est annoncée.

## Ce qui a été mesuré

- **Dans l'application construite**, sur une copie du cours de l'instance, quatre jours avant une étape :
  141 cartes neuves à voir font 36 par jour, 47 avec un jour libre, 71 avec une pause en plus. Un jour
  libre et une pause posés sans réseau se retrouvent à l'identique sur un second appareil ; la pause
  annulée là-bas disparaît du premier ; les quatre événements sont dans l'export.
- **Au staging**, à la révision ef91d3b, seize jours avant l'étape suivante : 212 cartes neuves à voir font
  17 par jour avec un jour libre par semaine, 22 avec trois jours de pause en plus. Le jour libre et la
  pause sont vides dans les sept jours, et ce qui est dû passe au premier jour de révision. Le réglage
  retiré ne laisse rien. Aucune réponse n'y a été donnée.

## Les limites

- L'ordre des réglages suit l'heure des appareils, comme tout le journal : un réglage fait sur un appareil
  dont l'horloge retarde peut perdre devant un plus ancien.
- Une réponse et une absence attendent dans la même file : l'écran compte l'une et l'autre parmi les
  réponses à envoyer.
- L'essai s'est fait dans un navigateur, à la taille d'un téléphone en local ; pas sur un téléphone.
