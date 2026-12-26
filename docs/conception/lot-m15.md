# Lot M15 : une Prüfung qui survit à un rechargement, et se relit (ancrage#207)

Un rechargement ne perd plus ni une Prüfung commencée, ni sa correction. Plus tard, ses fautes se
relisent dans « Fortschritt ».

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#210, l'implémentation ancrage#217.

## Les décisions

- **M15-D1. `sessionStorage`**, sous une clé par personne et par cours. Il survit au rechargement et
  s'efface quand l'application se ferme : la notice de confidentialité ne change pas (choix d'Edouard,
  24/12/2026). La limite est assumée : une application que le téléphone ferme perd la Prüfung, comme
  avant.
- **M15-D2. Des renvois, pas des questions.** On garde le genre, l'identifiant et les options de
  chaque question, puis les réponses, le rang et les instants. À la relecture, chaque renvoi se
  retrouve dans le cours. Il est refusé si l'élément n'y est plus, ou si la bonne réponse n'est plus
  parmi les options. Un seul refus abandonne tout le passage : corriger la moitié d'une Prüfung
  mentirait sur la note.
- **M15-D3. La correction se recalcule.** Un passage remis garde sa durée, pas sa correction.
- **M15-D4. L'écran du cours garde et relit**, là où vit la mémoire des onglets ; l'onglet ne change
  pas. L'état remis se garde avant que le journal ne reçoive les réponses : une remise ne se compte
  jamais deux fois.
- **M15-D5. Effacé** à la déconnexion, à l'arrivée d'une autre personne et au retrait du droit.
- **M15-D6. Les fautes d'une Prüfung passée viennent du journal.** Les réponses d'une remise précèdent
  leur examen d'une milliseconde chacune, sur le même appareil : on remonte cette suite. Une question
  sans unité (un terme d'un texte annoté) n'a pas de réponse au journal : on dit combien de fautes
  manquent. Une unité que le cours n'a plus compte parmi elles.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
- Une application que le téléphone ferme pendant une Prüfung la perd (M15-D1).
