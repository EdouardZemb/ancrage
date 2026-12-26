# Lot AD1 : protéger les gestes graves de l'administration (ancrage#199)

Un geste maladroit au téléphone ne supprime plus un compte et ne ferme plus un cours à toute une
classe.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#198, l'implémentation ancrage#203.

## Les décisions

- **AD1-D1. Confirmer ailleurs.** `ActionProtegee` (`src/client/composants.tsx`) garde son bouton en
  place et ouvre dessous un panneau pleine largeur : une question qui nomme ce qui est touché, ce qui
  est perdu, « Annuler », puis l'action en rouge. Un second toucher sur le premier bouton ne fait
  rien. Rien ne se ferme tout seul.
- **AD1-D2. Le focus** va à « Annuler » à l'ouverture, sans défilement ; le panneau n'est amené à
  l'écran que 600 ms plus tard, une fois passé le temps d'un double toucher : défiler tout de suite
  mettrait le bouton rouge sous le doigt. À la fermeture, il revient au premier bouton.
- **AD1-D3. Qui l'emploie.** La suppression d'un compte, par le propriétaire ou par la personne ; le
  retrait d'une passkey, d'un droit, d'un membre. `BoutonConfirme` reste à ce qui se refait sans
  perte : déconnecter un appareil, retirer une de ses passkeys, abandonner la file.
- **AD1-D4. Qui perd quoi** se calcule (`src/domaine/cours-perdus.ts`, muté) d'après ce que l'écran a
  déjà lu : les cours ouverts avant le geste, moins ceux qui le restent après. Un cours reçu par
  une autre voie n'est pas perdu ; un cours suspendu pour les groupes, ou qui n'est plus chargé,
  n'était pas ouvert par eux ; le propriétaire ne perd rien. C'est un texte d'aide : le serveur reste
  seul à décider des droits (invariant 2).
- **AD1-D5. La dernière passkey d'un propriétaire** ne se retire plus : 409 `derniere_passkey`, comme
  pour la personne elle-même, et l'écran met une phrase à la place du bouton. Un téléphone perdu ou
  volé se règle par la commande `secours-proprietaire`, qui ajoute une passkey, puis par le retrait de
  l'ancienne. La décision 1e-D8 tient pour toute autre personne.
- **AD1-D6. Retirer une passkey** dit que les appareils connectés le restent et comment les
  déconnecter, et, pour la dernière, qu'il faudra un lien de secours.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
