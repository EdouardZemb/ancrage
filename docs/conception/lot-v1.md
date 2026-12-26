# Lot V1 : les bonnes réponses comptées fausses (ancrage#191)

Une réponse juste est comptée juste, et une question se comprend sans la fiche sous les yeux.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#193, l'implémentation ancrage#197, un test de plus ancrage#213.

## Les décisions

- **V1-D1. L'écriture d'un trou tapé.** `formeDuTrou` ramène « ß » à « ss », et un tiret qui n'est pas
  entre deux nombres à une espace, avec ou sans espaces autour. « bis » ne vaut un tiret qu'entre deux
  nombres, comme avant. Un trou avec liste veut toujours l'option exacte. `canonique` ne change pas :
  les cartes gardent leur règle.
- **V1-D2. La clé `variantes`** d'une phrase à trous : une liste par trou, dans l'ordre des trous,
  vide pour un trou qui n'en a pas. Sont refusés, sans citer un texte : une `variantes` sur une tâche à
  liste ; un nombre de listes autre que celui des réponses ; des listes toutes vides ; un texte vide ou
  à espaces de bord ; deux formes égales (V1-D1) dans un même trou, la réponse comprise. La correction
  montre toujours la réponse de la fiche. Le client la lit sans rigueur, comme `explication`.
- **V1-D3. Où vont les variantes** : le cours servi, l'instantané de référence, la liste à relire, et
  les textes que `contenus:client` cherche. Le cours d'exemple en porte une.
- **V1-D4. La phrase d'avant** (`src/domaine/feuilles/contexte.ts`, nouveau, muté). Une phrase
  renvoie à la précédente si sa première proposition porte un mot de renvoi, allemand ou français,
  d'une liste écrite dans le code (un possessif, en tête seulement) : aucune clé de contenu, donc aucun délai de version. On remonte
  tant que la phrase d'avant renvoie elle-même. La première phrase d'une tâche n'a rien avant elle.
- **V1-D5. Ce qu'elle montre** : ses trous remplis, sauf ceux dont la réponse est aussi attendue à une
  phrase à trou du même examen, montrés « … ». `composerExamen` l'écrit une fois l'examen composé,
  dans `contexte` ; l'épreuve et la liste des fautes l'affichent.
- **V1-D6. Les sens d'un morphème.** `optionsDeSens` écarte un sens qui a une glose en commun avec la
  réponse, par la règle des cartes (F2-D2) ; s'il ne restait rien, la règle d'avant revient.

## Les limites

- En production depuis la `v0.27.0`. L'essai au téléphone du 25/12/2026 a porté sur les fiches et la
  Prüfung, sans nommer ces règles une à une ; les tests les gardent.
- Les premières `variantes` du cours de l'instance sont dans ancrage-donnees#307.
