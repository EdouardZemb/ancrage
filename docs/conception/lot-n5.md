# Lot N5 : « Comment ça marche ? », le mécanisme derrière une notion (ancrage#356)

Le lot N5 vient d'un retour d'usage (ancrage-donnees#338). Au verso d'une carte, un bouton ouvre ce qui se
passe dans la notion, en trois étages au plus : l'idée, la formule, la théorie. Ce qu'il faut en retenir reste
dans les cartes et les questions, donc dans les révisions. Rien ne change au journal ni à l'API en écriture,
et une carte sans explication ne change en rien.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#358 ;
l'implémentation, ancrage#360 (le format), ancrage#365 (l'écran) et ancrage#368 (les corrections de la revue
finale).

## Ce que le lot reprend

Il fait évoluer l'existant : l'état d'une carte posée gagne un champ ; le dessin et son contrôle sont ceux
des schémas, `retenir` a les refus d'`emploie` ; les questions par niveau (N3), la descente (N2) et
l'horizon (N4) portent le bouton par la carte qu'ils posent déjà. N'est neuf que la clé, la lecture d'une
formule, un tableau, et l'écran des étages.

## Les décisions

- **N5-D1. Le format.** Une carte accepte `explication`, un objet : `idee`, obligatoire, `formule` et
  `theorie`, facultatifs, et `retenir`, facultatif. Chaque étage est une liste non vide d'étapes. L'ordre
  des étages est celui de l'écran, quel que soit celui des clés dans le fichier ; une clé écrite deux fois
  est déjà une erreur de YAML. Une étape a un `texte`, à la règle des textes d'une carte, et peut avoir un
  `titre`, une `formule` avec ses `symboles`, un `calcul` (une liste non vide de lignes), un `tableau` et un
  `dessin`. Ni étape ni étage n'a d'identifiant : rien n'en entre au journal.
- **N5-D2. Les symboles.** `symboles` est une liste de `{signe, nom}`, et non un objet : une erreur située par
  sa clé citerait un texte du cours. `symboles` demande `formule` ; une formule faite seulement de caractères
  ordinaires s'en passe. La formule se lit de gauche à droite : à chaque place, le plus long signe nommé,
  sinon un caractère ordinaire (un blanc, un chiffre, y compris en indice ou en exposant, une ponctuation, une
  opération ou une comparaison usuelle), sinon l'erreur. Un chiffre en indice collé à un signe en fait un
  autre : `T₂` et `T₁` ont chacun leur nom. Toute lettre, grecque ou latine, en indice ou non, et tout
  opérateur hors de cette liste (Σ, ∂, √, ←) demande donc un nom ; `max` aussi. Un signe en double, un signe
  que la formule n'emploie pas, et un signe fait seulement de caractères ordinaires sont refusés. L'erreur dit
  le rang du caractère, sans le citer.
- **N5-D3. Le tableau** : de deux à cinq `colonnes`, et des `lignes`, dix au plus, chacune d'autant de
  cases. Une case suit la règle des textes d'une carte.
- **N5-D4. Le dessin** nomme un fichier SVG à côté du module, aux règles d'un schéma : le cadre, la `viewBox`,
  les balises, les refus de `defautsDuDessin`. Une étape qui en a un a un `titre`, qui le nomme à un lecteur
  d'écran. Le modèle porte sa `viewbox` et son intérieur, comme un schéma. Un mot ou une forme sans couleur
  prend celle du texte, en clair comme en sombre. Deux dessins d'une même explication ne partagent aucun `id`
  : dans la page, `url(#…)` du second viserait le premier.
- **N5-D5. `retenir`** est une liste non vide de cartes du cours, chacune une fois, jamais la carte elle-même
  : les trois refus d'`emploie`, avec leur lieu et leurs mots à eux. Ces liens n'entrent ni dans les cycles,
  ni dans l'ordre, ni dans la descente ou l'horizon.
- **N5-D6. Les avertissements.** Dans un cours qui a au moins une explication : une explication dont la
  carte n'a ni `retenir` ni `questions` ; une carte que cinq autres au moins emploient, par l'`emploie` de
  leur carte, et qui n'a pas d'explication. Aucun ne cite un texte. Un cours sans explication n'en reçoit pas.
- **N5-D7. Des textes du cours.** Tous les textes d'une explication, signes exclus, entrent dans
  `textesDuCours` ; dans la liste à relire quand la carte est « à vérifier » ; dans l'instantané, sous
  `explications`, seulement si le cours en a une. Le dessin y est, comme celui d'un schéma, et
  les mots qu'il écrit sont cherchés aussi, ceux des schémas compris.
- **N5-D8. Servie et lue sans rigueur.** L'API la sert champ par champ. Le client la lit sans refuser le
  cours : une étape illisible est ignorée, un étage sans étape lisible ne se montre pas, une explication
  sans idée lisible n'existe pas, un lien de `retenir` mort est ôté.
- **N5-D9. Où est le bouton.** Il est sous la carte, après son aide, une fois la réponse vue : la carte
  retournée, le verdict d'une saisie, une question de niveau retournée, à juger ou à points. Donc dans « Heute
  », la descente, l'horizon et l'onglet des cartes, par le même composant. Dans la recherche, sur le résultat,
  au-dessus de la zone qui ouvre la carte. Le quiz, l'examen, le pré-test et la halte de la descente ne l'ont
  pas.
- **N5-D10. L'écran** prend la place de la question, dans l'onglet : le terme (le recto de la carte, quel que
  soit le sens ou le niveau posé), les étages, l'étage ouvert, les cartes à retenir, le retour. Il s'ouvre sur
  l'idée. Les étages sont un groupe de boutons à bascule, absent s'il n'y a qu'un étage ; à la fin d'un étage,
  un bouton mène au suivant. Son titre prend le focus à l'ouverture, celui de l'étage au changement d'étage.
  Ouvrir et fermer rendent l'écran sourd au doigt comme `assourdirLeCours`. Une enveloppe rend soit la
  question, soit l'explication : la question est démontée, avec ses touches et la place de sa barre. Tant que
  l'écran est ouvert, l'onglet tait ce qui entoure la question : les listes des cartes, l'arrêt, la pose et les
  réglages de « Heute », les liens de sortie de la descente et de l'horizon.
- **N5-D11. L'état et le retour.** « Ouverte » est un champ de l'état de la carte posée, que chaque onglet
  garde déjà : il part avec la question, survit à un détour par un autre onglet, et ne vaut que si la réponse
  est vue. Ouverte, l'explication retient la mise à jour, et la séance ne se recompose pas, comme sous un
  verdict. Refermée, la carte les retient encore jusqu'à sa réponse : fermer défait une étape d'historique,
  une navigation, qui sans cela rechargerait la page sous les yeux. La recherche de même, jusqu'à la saisie
  suivante. Elle se ferme par son bouton, par Échap, ou par le bouton « retour » du téléphone
  (`useEtapeDHistorique`, M17-D3). La carte revient retournée, non jugée, avec ses points cochés ou son
  verdict ; le bouton qui l'a ouverte prend le focus, et non « Weiter » ni le premier point. La recherche
  retrouve son défilement, même après un détour, et le focus revient au bouton du résultat ; pour cela,
  l'écran retire au navigateur le défilement du « retour », le temps de l'étape.
- **N5-D12. À retenir.** Chaque carte est une ligne qui se déplie sur sa définition, et dit sa boîte, ou
  « neuve », celle de son sens direct, avec les mots que la carte emploie déjà.
- **N5-D13. La largeur.** Une formule se coupe à ses blancs, puis n'importe où. Un tableau reste dans
  l'écran, ses cases se coupent. La page ne défile jamais de côté.

## La mise en production

La clé `explication` n'entre dans un cours monté qu'à partir de la version qui suit la première étiquette
posée après ce lot (invariant 8) : l'image précédente, où ramène un retour arrière, la refuse. D'ici là,
aucun cours monté ne la porte en production ; le staging l'accepte dès la fusion du lot.

## Les limites

- **Un cours mis à jour pendant la lecture** ferme l'explication et laisse une étape d'historique : le
  premier « retour » ne fait alors rien de visible. De même une page rechargée sur l'explication, si la
  question de tête n'est plus une carte.
- **Un texte fait d'un seul caractère invisible** passe la vérification, comme pour toute carte.
- **`formule.ts` n'est pas dans `mutate`** : l'analyse d'un cours l'appelle, et chaque mutant relancerait
  presque toute la suite (LE-41). Muté au poste contre ses seuls tests, aucun mutant n'y survit.

## L'essai

Au conteneur, le 28/12/2026, sur une copie d'un cours réel à laquelle une explication a été ajoutée, à
360 × 640, en français, en clair et en sombre : la recherche, les trois étages, le retour à la carte et son
jugement. L'essai sur un téléphone, au staging, revient à Edouard.
