# Lot E1 : écouter ses cartes, écran verrouillé (ancrage#226)

Le lot E1 permet de réviser à l'oral, téléphone en poche : depuis « Heute », une séance de cartes
s'écoute, et deux boutons disent « je savais » ou « à revoir ». Constat :
EdouardZemb/ancrage-donnees#301.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** L'implémentation est ancrage#228 (les sons servis)
et ancrage#229 (l'écoute) ; les sons du cours de l'instance sont EdouardZemb/ancrage-donnees#306.

## Les décisions

- **E1-D1. Les sons sont du contenu** : `<cours>/sons/<clé>.mp3`, un fichier par texte dit, dont la clé
  est l'empreinte du texte dit et de la voix. Un texte corrigé sort de l'écoute jusqu'à ce que son son
  soit refait (ADR-0017).
- **E1-D2. Un texte écrit n'est pas un texte dit** (`src/domaine/ecoute/texte-dit.ts`). Un texte que la
  voix dirait mal, ou un cours qui n'est pas en allemand, n'a pas de son : sa carte ne s'écoute pas.
  Depuis EdouardZemb/ancrage-donnees#327, le tiret d'un affixe ne s'annonce plus par « Endung » ou
  « Vorsilbe », un ordinal se dit en toutes lettres, et le thème de la carte se dit avant sa question.
- **E1-D3. Un seul son par séance, assemblé sur le téléphone** : enchaîner deux fichiers écran
  verrouillé est fragile. Les MP3 se mettent bout à bout, et un octet y vaut toujours la même durée.
- **E1-D4. Les sons ne sortent que par l'API**, après le même contrôle que le cours, sans cache. Un son
  se demande par sa carte et son côté : le client ne porte ni clé ni règle du texte dit. Le plan
  prévoyait une route par clé ; elle aurait mis dans le client un mot que `contenus:client` y refuse.
- **E1-D5. La séance reste en mémoire** : rien n'est à effacer de l'appareil, et une fois chargée elle
  se passe du réseau.
- **E1-D6. Les cartes** : les vues et dues d'abord, la plus ancienne échéance en tête, puis les autres
  vues ; une carte une seule fois ; 5, 10 ou 20 minutes. Une carte jamais vue ne s'écoute pas.
- **E1-D7. Deux boutons, le même sens partout** (`gestes.ts`). Pendant la question, « suivant » donne la
  réponse et « précédent » la répète ; après elle, ils jugent la carte. Un appui dans les deux
  premières secondes d'une carte arrivée seule vaut pour la précédente. Sans appui, la carte passe.
- **E1-D8. Une carte jugée est une carte retournée** (mode `retournee`) : ni la notice ni le journal ne
  changent. Depuis la version qui suit la `v0.32.0`, elle a son mode, `ecoutee` (ADR-0019, lot AD4).
- **E1-D9. L'ordre des versions** (invariant 8) : la `v0.28.0` accepte les sons sans montrer l'écoute ;
  les sons entrent ensuite aux données ; la version suivante montre l'écoute.

## Ce qui a été écarté

La réponse à voix haute : la reconnaissance vocale du navigateur envoie la voix à un tiers sur Android,
et ne marche pas dans l'application installée sur iPhone. Les boutons répondent au même besoin.

## Ce qui a été vérifié

- **Au staging**, le 26/12/2026, sur le cours de l'instance, dans un navigateur de bureau : les cartes
  chargées en une seconde, le son qui part au toucher, les durées, chaque effet des deux boutons par les
  commandes que reçoit l'écran verrouillé, une carte passée sans appui qui ne compte pas, les cartes à
  revoir, les réponses données sans réseau parties à son retour. Toutes les cartes déjà vues qui ont un
  son étaient dans la séance de 20 minutes.
- **Sur un téléphone Android**, par la page d'essai d'avant le lot (ancrage#223) : le son continue écran
  caché, et les deux boutons de l'écran verrouillé arrivent à la page.

## Les limites

- L'écoute elle-même n'a pas été essayée sur un téléphone, écran verrouillé, ni avec les boutons d'un
  casque ou d'une voiture. Rien n'a été essayé sur iPhone.
- Une séance est plus courte que demandé quand la personne n'a pas vu assez de cartes.
- Fermer l'écran perd la séance : la rouvrir demande du réseau.
