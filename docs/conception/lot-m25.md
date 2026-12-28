# Lot M25 : tenir le rythme jusqu'à l'examen (ancrage#327)

Le lot M25 garde chaque jour une place aux cartes de l'étape en cours, fait servir une étape sans carte
au rattrapage, et ne prend plus la dernière révision d'avant l'examen pour un retard. Il est né d'un
audit : EdouardZemb/ancrage-donnees#335.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** L'implémentation est ancrage#334 (D1 à D3), ancrage#337
(D6), ancrage#342 (D4, D5, D7, D8, D11), ancrage#344 (D9, D10) et ancrage#346 (la revue finale) ; le
partage d'une journée est dans `src/domaine/seances/journee.ts`, et la règle écrite dans
`docs/format-des-contenus.md` (« Le rythme »).

**Où le lot joue** : dans un cours qui a un planning et une date d'examen (`memoire.examen`). Ailleurs,
rien ne change, sauf la dernière révision (D9), qui ne lit que la date, et une phrase du « Lernplan »
(D11), qui n'a besoin que du planning.

## Les décisions

- **M25-D1. Une étape sans carte, qu'une autre suit, sert à rattraper.** Les cartes neuves de tout ce qui
  est ouvert se répartissent sur les jours d'avant l'ouverture suivante, l'étape la plus récente d'abord,
  quel que soit le but. La place du jour les borne ; `nouvelles_par_seance` ne les plafonne plus. L'examen
  doit venir après cette ouverture. Une étape dont toutes les cartes sont vues n'en est pas une : le but y
  règle toujours le rattrapage. Revoit M22-D2.
- **M25-D2. Ailleurs, rien ne change.** Sans étape en cours, ou sous une dernière étape sans carte, le
  plafond reste : répartir jusqu'à l'examen ferait découvrir des cartes la veille. Un cours sans planning
  ou sans date d'examen garde sa journée, sa portion et les messages de « Heute ».
- **M25-D3. L'écran le dit** avant la première réponse du jour : la journée sert à rattraper, à tant de
  cartes par jour, et il en restera tant à l'ouverture suivante. La ligne ne revient pas avant une série
  suivante du même jour. Un jour qui déborde dit sa raison à la place (D10) ; un jour libre, elle
  n'est qu'au second plan, sous l'absence ou les sept jours. Revoit M20-D8 et M22-D5, qui ne comptaient
  que l'étape en cours.
- **M25-D4. La journée a une taille, et l'étape en cours y garde une part.** La taille est le temps
  choisi, révisions comprises ; sans choix, la journée habituelle, ramenée à la portion de M20 quand ce
  qui était dû le matin la dépasse. La part est le rythme de l'étape, un tiers de la taille au plus,
  arrondi vers le haut. Elle se compte du matin. Le rattrapage ne garde rien, ni une petite journée, un
  jour libre ou une pause. Revoit M22-D4 et M22-D9 : un temps choisi plus long que l'habitude vaut aussi
  un jour chargé, au retour d'une absence par exemple.
- **M25-D5. La journée déborde** quand ce qui était dû le matin, plus la part, dépasse la taille. « Heute »
  pose alors la part et les révisions qui tiennent à côté, ni rattrapage ni révision d'étape. Une carte de
  l'étape découverte et manquée ce jour-là revient le jour même. Revoit M20-D2 à M20-D4.
- **M25-D6. Les plus fragiles d'abord.** Dans un cours tout en FSRS, une journée qui déborde prend les
  révisions par réussite prévue, la plus basse d'abord : les jours depuis la dernière réponse que la
  mémoire a reçue, rapportés à la stabilité rejouée du journal du matin. Un cours `par-chapitre` garde
  l'ordre des échéances, ses unités en boîtes n'ayant pas de réussite prévue. Une série prend, dans la
  portion, les plus anciennes échéances (M2-P2). La petite journée de même ; si la portion a moins de
  vingt révisions, l'étape y gardant sa part, elle se complète avec les autres. Revoit M20-D3 et M22-D6.
- **M25-D7. Les cartes neuves de l'étape entrent dans chaque série**, mêlées aux révisions : sept au plus
  sur vingt, davantage quand les révisions ne remplissent plus les autres places. Celles du rattrapage
  restent en fin de file, et les révisions d'étape n'ont que les places libres. Revoit M2-P2 et C-D11.
- **M25-D8. Rien n'est retiré.** Une révision hors de la journée reste due, se compte dans ce qui attend,
  et le bouton qui continue la rend.
- **M25-D9. La dernière révision ne vise que ce qui en a besoin.** Une réponse juste donnée plus de 21
  jours avant l'examen, dont l'échéance tomberait ce jour-là ou après, ne revient dans les trois dernières
  semaines que si FSRS prévoit moins de 95 % de réussite le jour de l'examen, d'après la stabilité qu'elle
  laisse et les poids du cours. Sinon elle garde son intervalle. Une notion dont une question d'un niveau
  haut attend revient quand même, par la borne de trois semaines de N3-D5. La règle ne lit que la date
  de l'examen : elle joue aussi sans planning. Revoit M19-D1.
- **M25-D10. La vague d'avant l'examen n'est pas un retard.** De 21 jours avant l'examen au jour même, un
  jour qui déborde dit que ces révisions le préparent et que le reste vient les jours suivants, sans
  promettre de jour où tout serait rattrapé ; la veille et le jour même, que le reste peut attendre. Un
  vrai retard y reçoit le même texte, ce qui est accepté. Hors de ces jours, l'écran dit sa raison : un
  retard et sa durée, le temps choisi, ou une journée plus chargée que d'habitude. Revoit M20-D5.
- **M25-D11. Ce que l'écran annonce est ce que la séance donne.** « Heute », « Fortschritt », les réglages
  et les sept jours lisent la même fonction. La barre de demain donne les nombres de « Heute » le
  lendemain, à réglages et habitude égaux, quand tout ce qui était proposé a été fait et réussi ; les six
  autres sont une estimation par les mêmes règles : elles ignorent, par exemple, quand reviendront les
  révisions faites d'ici là. « Lernplan » dit de même quand viennent les cartes d'une étape dépassée avant
  l'arrivée : peu à peu si l'étape en cours les donne, sinon au but qui rattrape aussi. Revoit M13-D3 et
  M20-D6.

**Cinq écarts à l'issue**, avec l'accord d'Edouard du 28/12/2026 : le nombre exact ne vaut que pour demain
(D11) ; un cours `par-chapitre` garde l'ordre des échéances pour toute sa portion (D6) ; deux appareils ne
donnent la même journée qu'à réglages égaux, qui se gardent par appareil (D11) ; la dernière révision
ciblée joue aussi sans planning (D9) ; le « Lernplan » dit juste aussi dans un cours qui a un planning sans
date d'examen (D11).

## Ce qui a été mesuré

En simulation, avec les fonctions du code et le cours de l'instance, du jour de l'audit à l'examen : la
part des questions de cartes sues le jour de l'examen, sur dix tirages, trois pour les deux valeurs
marquées d'une étoile. Chaque colonne ajoute sa décision aux précédentes.

| Temps par jour | Avant le lot | D1 | D6 | D4, D5 et D7 | D9 |
|---|---|---|---|---|---|
| 15 minutes | 41,7 % | 41,7 % | 41,9 % | 59,7 % | 59,7 % |
| 30 minutes | 61,2 % | 61,5 % | 61,8 % | 74,8 % | 74,8 % |
| 45 minutes | 73,4 % * | 76,9 % | 77,2 % | 85,4 % | 85,4 % |
| 60 minutes, l'habitude | 77,6 % * | 86,7 % | 86,9 % | 93,7 % | 93,7 % |

- **La part gardée** est ce qui compte. Un quart ou une moitié ne changent rien au-delà de 15 minutes ; la
  même part en fin de file gagne moins : une journée arrêtée au milieu l'atteint rarement. Les premières
  étapes du cours y perdent un peu, les dernières gagnent beaucoup.
- **Le seuil de D9** ne change pas la réussite, les plus fragiles passant déjà d'abord : à 95 %, il ôte un
  dixième des révisions en attente à 30 minutes par jour, un quart à 45, un tiers à 60, les trois dernières
  semaines. À 90 %, il en ôterait bien plus, mais 60 minutes perdraient 0,4 point.
- **Une durée de rattrapage pour qui remplit déjà son temps choisi** a été essayée, puis retirée. Sur onze
  cas inventés, contre la vraie durée : quand les cartes neuves dépassent ce que le temps permet, elle
  promettait une fin 51 jours sur 51 à qui ne rattrape jamais, contre 25 pour le calcul de M20-D5. Après
  une absence, les deux disent la même chose, juste le plus souvent. Le calcul de M20-D5 reste, compté sur
  les révisions que la journée garde.
- **La prévision des sept jours** : 9 à 12 ms sur le cours de l'instance, le partage par étape se
  calculant une fois par étape.

## La revue finale

Une autre session a relu le lot entier : la séance que « Heute » compose est juste. 500 cas tirés au hasard
hors du lot rendent ce qu'ils rendaient avant, à l'écart déclaré près, et 700 dans le lot tiennent leurs
promesses. Ses constats sur l'écran, le « Lernplan » et la petite journée, sont corrigés.

## Les limites

- L'oubli de la simulation est celui que FSRS prévoit : elle compare des règles, elle ne prédit pas une
  note.
- **Avant l'examen.** Les trois dernières semaines débordent chaque jour, à tout temps mesuré : le message
  de D10 y est celui de tous les jours. À 30 minutes, une partie du reste ne viendra pas avant l'examen, la
  moins fragile. Le lendemain de l'examen, ce qui reste se dit de nouveau un retard.
- **Sous une dernière étape.** Une étape `revision` qui a des cartes en garde encore un tiers des places
  au plus un jour qui déborde, jusqu'au jour de l'examen : l'issue le veut ainsi. Si elle n'en a pas, ce
  jour n'a aucune carte neuve. Une autre étape n'est plus en cours sept jours après son ouverture (C-D3),
  et ne garde alors plus rien.
- **La durée d'un rattrapage** garde le calcul de M20-D5 : elle peut annoncer une fin à qui reçoit plus de
  cartes neuves que son temps n'en permet, et se tait souvent quand l'habitude remplit le temps choisi. Les
  sept jours restent alors pleins.
- **Une étape sans carte.** Deux de suite répartissent tout avant la première ouverture. Un compte neuf
  qui y arrive reçoit tout ce qui est ouvert, réparti jusqu'à l'ouverture suivante, dans la place du jour.
- **L'examen passé**, le temps choisi borne toujours toute la journée, comme les réglages le disent.
- **Hors du lot.** Un jour libre n'a pas de part gardée, et le temps choisi ne le borne pas. L'écoute suit
  toujours les échéances, et non la fragilité.
- Qui choisit une petite journée, puis continue, peut dépasser la taille de sa journée de six éléments au
  plus.

## L'essai

Au staging, sur un téléphone Android, avec un compte qui a plus de révisions dues que son temps choisi :
des cartes neuves de l'étape en cours dès la première série ; la raison du jour chargé, et le nombre qui
attend ; « Peu de temps aujourd'hui », vingt révisions, puis le bouton qui continue ; les réglages, à
quinze minutes puis sans choix, et ce qu'ils annoncent ; dans « Fortschritt », la barre de demain, à
comparer le lendemain à « Heute » ; dans « Lernplan », la phrase sous une étape d'avant l'arrivée. Les
trois semaines d'avant l'examen se voient dans un parcours, l'examen posé dix jours plus tard ; l'étape
sans carte, dans les tests de composant (`HeuteEtapeSansCarte.test.tsx`).
