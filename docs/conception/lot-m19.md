# Lot M19 : une dernière révision étalée avant l'examen (ancrage#230)

Le lot M19 supprime le mur de révisions de la veille de l'examen. Le plafond du lot M3 (M3-P5)
bornait chaque intervalle à la moitié des jours restants : les deux derniers jours, presque toutes les
cartes déjà sues étaient dues d'un coup. Constat : EdouardZemb/ancrage-donnees#304.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** L'implémentation est ancrage#232.

## Les décisions

- **M19-D1. La dernière révision** remplace le plafond M3-P5. En FSRS, une réponse juste donnée plus de
  21 jours avant l'examen, dont l'échéance tomberait le jour de l'examen ou après, reçoit une
  échéance entre 21 jours avant l'examen et la veille. Toute autre réponse garde l'intervalle de FSRS.
  Revue par M25-D9 (lot M25) : une carte que FSRS prévoit sue à 95 % au moins le jour de l'examen
  garde aussi son intervalle.
- **M19-D2. Le jour se tire de l'identifiant de l'unité**, jamais d'un hasard ni de la charge du jour :
  deux appareils au même journal s'accordent, et les cartes se répartissent d'elles-mêmes.
- **M19-D3. Seule l'échéance bouge.** La stabilité que garde FSRS, donc la boîte, ne voit pas l'examen.
- **M19-D4. Leitner ne change pas** : il plafonne à son dernier intervalle, et n'a pas ce mur.

## Ce qui a été mesuré

- **En simulation**, sur une saison entière, avec les fonctions du code : le pire jour des cinq
  dernières semaines passe de 2 149 réponses à 238, et le total du mois de l'examen de 13 264 à 4 695.
  Le prix : 2 470 cartes sues à l'examen au lieu de 2 519.
- **Dans l'application**, sur le cours d'exemple, avec un compte d'essai à 11 jours d'un examen : 9
  cartes à revoir sur 18, contre 18 avant le lot.

## Les limites

- L'effet ne se voit au staging qu'à l'approche de la date d'examen du cours : l'essai s'est fait en
  local, sur un examen rapproché, et non sur un téléphone.
- Une carte dont la dernière révision est manquée, ou sautée, n'en reçoit pas une seconde à cause de
  l'examen : elle suit FSRS, comme toute carte.
- Un appareil resté à la version précédente garde l'ancien plafond jusqu'à sa mise à jour.
