# Lot M22 : choisir son but et son temps par jour (ancrage#242)

Le lot M22 fait suivre à « Heute » l'effort que le lot M20 affichait déjà, dans la limite du temps que la
personne se donne, et lui permet une petite journée. Demande : EdouardZemb/ancrage-donnees#304.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** L'implémentation est ancrage#245 ; le calcul est
dans `src/domaine/seances/neuves.ts`, `rythme.ts` et `portion.ts`.

## Les décisions

- **M22-D1. Le but.** « À jour à chaque cours », choisi au départ : les cartes neuves de l'étape en cours,
  réparties sur les jours qui restent avant la suivante. « Rattraper aussi » y ajoute celles des autres
  modules ouverts, réparties sur les jours qui restent avant l'examen, ou, sans examen à venir, avant
  l'horizon du planning. L'étape en cours passe toujours d'abord. Le compte part du matin : une carte
  découverte dans la journée n'en ajoute pas une autre.
- **M22-D2. Sans étape en cours, ou si elle n'a pas de carte**, la règle d'avant reste : tout ce qui est
  ouvert, à son rythme, `nouvelles_par_seance` au plus. Un cours sans planning garde aussi sa règle.
  Revue par M25-D1 (lot M25) : une étape sans carte qu'une autre suit, l'examen venant après, sert à
  rattraper, sans ce plafond.
- **M22-D3. `nouvelles_par_seance` ne plafonne plus l'étape en cours ni le rattrapage** : c'est le temps
  choisi qui borne.
- **M22-D4. Le temps au plus**, 15, 30 ou 45 minutes 30 au départ, devient un nombre d'éléments par jour, au rythme de la personne (M20-D7), sinon à 8 secondes par élément, et l'écran le dit. Les éléments
  répondus aujourd'hui et ceux qui restent dus prennent leur place d'abord ; les cartes neuves ont le
  reste. Aucune révision n'est retirée.
  Revue par M25-D4 et M25-D5 (lot M25) : dans un cours qui a un planning et une date d'examen, le temps
  choisi borne aussi les révisions, et l'étape en cours garde une part du jour.
  Revue par M28-D1 (lot M28) : 60, 75, 90 et 120 minutes s'y ajoutent.
- **M22-D5. Ce qui manquera** se calcule jour après jour jusqu'à l'étape suivante, avec la même fonction
  que « Heute » et les sept jours : ce que l'écran annonce est ce que l'application fera.
  Revue par M25-D3 (lot M25) : à une étape sans carte qui sert à rattraper, il compte tous les modules
  ouverts.
- **M22-D6. « Peu de temps aujourd'hui »** borne la journée à 20 éléments, les plus anciennes échéances
  d'abord. C'est la portion du jour (M20-D3) avec un plafond plus bas : même fin, même bouton pour
  continuer. Le choix vaut pour ce jour, et se perd si la page se recharge.
  Revue par M25-D6 (lot M25) : elle complète une portion de moins de vingt révisions avec les autres.
- **M22-D7. Une séance peut n'avoir que des cartes neuves** : tant qu'il en reste pour aujourd'hui, la fin
  d'une séance propose la suivante.
- **M22-D8. Les réglages** sont dans « Heute », hors d'une séance entamée, et se gardent avec les autres
  préférences du cours, sur l'appareil. Rien ne part au serveur.

- **M22-D9. Au départ, la journée habituelle** (26/12/2026, après la v0.30.0 ; remplace « 30 au départ » de
  M22-D4). Les 30 minutes de départ coupaient les cartes neuves de qui révise plus longtemps : en prod, un
  compte aux 289 éléments dus, à une heure de révision par jour, n'en recevait plus aucune. Sans choix,
  la capacité est la portion du jour (M20-D2), ou 30 minutes si elle tient en moins. 15, 30 et 45 minutes
  restent des choix. Le 30 qu'une v0.30.0 a gardé sur l'appareil n'en est pas un.
  Revue par M25-D4 (lot M25) : dans un cours qui a un planning et une date d'examen, un jour chargé, un temps
  choisi remplace la portion, révisions comprises.

## Ce qui a été mesuré

- **Dans l'application construite**, sur une copie du cours de l'instance, un jour où trois étapes se
  suivent en huit jours : 45 éléments dus et 74 cartes neuves par jour demandées ; à 15 minutes au plus,
  l'écran annonce qu'il en manquera environ 39. La petite journée s'arrête à 20 éléments, puis continue
  avec 25. Les réglages tiennent après un rechargement.
- **Au staging**, dans deux cours, l'un avec un planning et l'autre sans, à la révision 056fec7 : 14 cartes
  neuves par jour pour avoir vu les 212 qui restent à l'étape en cours, 16 jours avant la suivante ; les
  mêmes nombres dans les sept jours. La petite journée ramène 28 éléments à 20, et se défait. Le temps et
  le but changés, puis remis, sont suivis aussitôt. Aucune réponse n'y a été donnée.

## Les limites

- La petite journée se propose avant la première réponse du jour ; ensuite, « Für heute aufhören » suffit.
- C'est une prévision, comme les sept jours du lot M20 : elle bouge avec chaque réponse.
- Les réglages restent sur l'appareil : sur un second, ils repartent de leur valeur de départ.
- L'essai s'est fait dans un navigateur, à la taille d'un téléphone en local ; pas sur un téléphone.
