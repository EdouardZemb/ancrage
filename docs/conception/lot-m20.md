# Lot M20 : une portion du jour, et voir ce qui vient (ancrage#234)

Le lot M20 donne à chaque jour de « Heute » une portion qui a une fin, étale un retard sur les jours
suivants, et montre l'effort à fournir pour être à jour au prochain cours. Demande :
EdouardZemb/ancrage-donnees#304.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** L'implémentation est ancrage#236 ; le calcul est
dans `src/domaine/seances/portion.ts`.

## Les décisions

- **M20-D1. L'habitude** est le nombre d'éléments différents répondus un jour actif bien rempli : le
  90e centile des 21 derniers jours actifs avant aujourd'hui. L'issue parlait d'un jour ordinaire ;
  Edouard a accepté l'écart le 26/12/2026, au vu de la simulation (plus bas).
- **M20-D2. La portion** vaut l'habitude plus 25 %, arrondie vers le haut, et 20 éléments au moins.
  Revue par M25-D4 et M25-D5 (lot M25) : dans un cours qui a un planning et une date d'examen, un temps
  choisi la remplace, et la part gardée aux cartes neuves s'en retire.
- **M20-D3. Le rattrapage se juge sur le matin** : ce qui était dû avant la première réponse du jour,
  relu du journal pour les seules unités répondues aujourd'hui. La portion est un ensemble fixe, les
  plus anciennes échéances d'abord : ni une réponse, ni une carte révisée d'avance ne la change.
  Revue par M25-D6 (lot M25) : dans un cours tout en FSRS qui a un planning et une date d'examen,
  les plus fragiles d'abord.
- **M20-D4. Pendant un rattrapage**, ni carte neuve ni révision d'étape. La portion faite, la journée
  est finie ; un bouton continue avec le reste.
  Revue par M25-D5 (lot M25) : dans un cours qui a un planning et une date d'examen, l'étape en cours
  garde alors une part pour ses cartes neuves.
- **M20-D5. La durée du rattrapage** se tire du retard, de la portion et du nombre de révisions d'un
  jour actif médian. Si elle ne se calcule pas, la phrase ne donne pas de nombre.
  Revue par M25-D10 (lot M25) : dans un cours qui a un planning et une date d'examen, l'écran dit aussi le
  temps choisi ou une journée plus chargée, et, les trois semaines d'avant l'examen, aucune durée. La
  durée se compte sur les révisions que la journée garde.
- **M20-D6. Les sept jours** partent de demain : les échéances déjà connues, le retard reporté à
  concurrence de la portion, et les cartes neuves au rythme du planning de chaque jour. Jusqu'à la fin
  d'un rattrapage, ils comptent aussi les révisions d'un jour habituel : sans elles, les barres
  annonçaient une fin plus proche que la phrase. Un rebelle manqué aujourd'hui compte pour demain.
  Revue par M25-D11 (lot M25) : dans un tel cours, ils comptent la taille de la journée et sa part gardée.
- **M20-D7. Les minutes** viennent des écarts entre deux réponses qui se suivent, ceux de plus de deux
  minutes écartés, sur les 21 derniers jours actifs ; il en faut 50.
- **M20-D8. L'effort** ne compte que les cartes neuves de l'étape en cours, au sens choisi dans
  Karteikarten, jusqu'à l'ouverture suivante. Il s'affiche ; le nombre de cartes neuves de « Heute » ne
  change pas.
  Revue par M25-D3 (lot M25) : à une étape sans carte qui sert à rattraper, il compte les cartes de tous les
  modules ouverts.
- **M20-D9. Rien n'est gardé** : tout se dérive du journal, du manifeste et du jour (invariant 5).

## Ce qui a été mesuré

- **En simulation**, sur une saison entière : après sept jours d'absence, le pic passe de 634 à 212
  réponses par jour. Avec un jour libre par semaine, 2 090 cartes vues à l'examen, contre 2 180 sans
  portion, et 1 790 si l'habitude était un jour médian, qui met les cartes neuves en pause un jour sur
  six.
- **Dans l'application construite**, avec un compte inventé absent sept jours : 450 éléments dus, une
  portion de 94 (environ 17 minutes), un rattrapage annoncé en 11 jours, et la même portion après un
  rechargement.
- **Au staging**, dans deux cours, l'un avec un planning et l'autre sans, à la révision 7720e21 : 100
  éléments dus, une portion et 49 pour demain ; 31 dus, une portion de 28 et 3 pour demain. Aucune
  réponse n'y a été donnée : la fin d'une portion a été vue dans l'application construite.

## Les limites

- C'est une prévision : elle suppose faite la portion du jour, et bouge avec chaque réponse.
- Sans planning, les cartes neuves à venir sont celles du chapitre choisi dans Karteikarten, comme dans
  « Heute » : ce chapitre fini, les barres n'en montrent plus tant que la personne n'est pas passée au
  suivant.
- L'essai s'est fait dans un navigateur, à la taille d'un téléphone en local ; pas sur un téléphone.
