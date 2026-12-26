# Lot M14 : chercher un terme (ancrage#194)

Depuis chaque onglet d'un cours, une personne retrouve une carte par son terme ou par sa définition,
sans réseau et sans rien changer à sa progression.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#195, l'implémentation ancrage#196.

## Les décisions

- **M14-D1. Un écran avec son chemin**, `/cours/<id>/recherche`, que `ongletsDuCours` ne rend pas : il
  n'est pas dans la barre, et le bouton « retour » du téléphone ramène à l'onglet d'avant. Le lien
  « Suchen » est dans l'en-tête du cours, à chaque onglet, si le cours a des cartes.
- **M14-D2. Ce qui se compare.** La saisie et les textes passent par la même réduction : minuscules, ß
  en ss, sans signe diacritique, toute suite de ponctuation ou d'espaces en une seule espace, sans
  espace au bord. Une seconde lecture écrit d'abord ä, ö et ü « ae », « oe » et « ue ». Un texte
  répond si l'une des deux lectures contient la saisie. Réduire « ae » à « a » d'un seul tenant
  ferait répondre trop de textes. `canonique` ne sert pas : elle confond c, k et z, ce qui
  surprendrait dans une liste.
- **M14-D3. Le rang.** Le terme (le recto ou une autre écriture) qui commence par la saisie, puis
  celui qui la contient, puis la définition. Au même rang, le texte le plus court d'abord, car il est
  le plus proche de la saisie ; puis l'ordre du cours. Une carte ne sort qu'une fois, à son meilleur
  rang. Deux cartes de même terme dans deux chapitres sortent toutes les deux.
- **M14-D4. Dès deux lettres**, comptées après réduction. Trente résultats au plus, puis le nombre de
  ceux qui restent.
- **M14-D5. Pendant une Prüfung en cours**, ni lien ni écran : son adresse mène à l'aperçu. Les autres
  onglets restent ouverts, comme avant.
- **M14-D6. Rien n'est gardé.** La saisie vit dans la mémoire des onglets, effacée avec l'écran du
  cours. Ni journal, ni adresse, ni réseau.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
