# Lot N1 : relier les notions d'un cours (ancrage#150)

Le lot N1 est la première étape de la piste [« comprendre une notion »](piste-comprendre.md) : un
cours écrit qu'une carte en emploie d'autres, et la CLI de contenu contrôle ces liens. L'application
n'en recevait rien : elle reçoit `emploie` depuis le lot N2 (N1-D8). Son plan, à tâches et sans tranches, a été supprimé à la clôture ; ce document en
garde les décisions sous leurs libellés, auxquels le code renvoie. **Le comportement est fixé par le
code et les tests**, et le format par `docs/format-des-contenus.md` (« Les notions »). Le plan est
ancrage#151, l'implémentation et sa revue finale ancrage#157.

## Les décisions

- **N1-D1. `emploie`** : une liste non vide d'identifiants de cartes du cours, de n'importe quel
  module. Sont refusés, au lieu du lien : ce qui n'est pas une carte du cours, la carte elle-même,
  une carte employée deux fois.
- **N1-D2. Un cycle est refusé** au lien qui le ferme, dans l'ordre du cours : un refus par lien
  fermant. Un lien déjà refusé par N1-D1 n'y compte pas. Aucun message ne cite un texte du cours. Si
  un module cité est introuvable, les refus de N1-D1 à N1-D3 ne jouent pas : ils seraient faux.
- **N1-D3. `public` et `acquis`** : `public` est un texte d'une ligne, `acquis` une liste non vide de
  textes d'une ligne. `acquis` sans `public` est refusé, comme un acquis en double, et un acquis qui
  a une forme en commun avec le terme d'une carte (les formes de N1-D5, sans longueur minimale) :
  c'est l'un ou l'autre.
- **N1-D4. L'ordre** : avertissement quand une carte vient, dans l'ordre du cours, avant une carte
  qu'elle emploie. L'ordre est celui de `modules`, puis des cartes, et non celui du planning. Dans un
  module, une ligne par lien ; entre deux modules, une seule ligne, qui compte les liens : des
  chapitres s'emploient souvent l'un l'autre, et aucun ordre n'y convient à tous.
- **N1-D5. Le lien qui manque** : avertissement quand une définition cite le terme d'une autre carte
  qu'elle ne nomme pas dans `emploie`, seulement si le cours déclare son `public`.
  - Les termes d'une carte : le recto hors parenthèses, ses parties séparées par `/` ou `,`, un sigle
    entre parenthèses, et ses `reponses`. Une précision entre parenthèses n'en est pas un.
  - La comparaison se fait mot à mot, sur la forme canonique, sans le `s` ou le `x` final d'un mot
    qui garde quatre lettres, ni le `s` d'un sigle ; un `+` ou un `#` final compte. Un terme de
    moins de trois caractères, en forme canonique, ne se cherche pas.
  - À chaque place, seul le terme le plus long compte, acquis compris.
  - Suivre tous les avertissements ne ferme aucun cycle : un lien demandé compte aussitôt comme
    écrit, ceux vers une carte déjà posée passent d'abord, et un terme que porte une carte qui mène
    déjà à celle-ci ne demande rien.
  - Quand plusieurs cartes portent le terme, un lien vers une seule suffit.
- **N1-D6. Un avertissement n'est pas une erreur.** `contenus:verifier` les écrit sur la sortie
  standard, préfixés, avec leur nombre, et rend 0. Il ne les écrit que sur un contenu valide. Le
  démarrage du serveur et `verifier-contenu` n'en disent rien.
- **N1-D7. `contenus:notions`** écrit, par cours : le nombre de cartes et de liens, les dix notions
  les plus employées, la plus longue chaîne, et les cartes sans lien. Elle cite les rectos : c'est
  un outil du poste. Un cours sans aucun lien tient en une ligne.
- **N1-D8. Rien n'est servi.** `versCoursServi` recopie clé par clé et ne nomme pas les trois clés.
  Le lot « ordre et aide » de la piste servira `emploie` quand l'application s'en servira.
  Remplacée pour `emploie` par N2-D1 (ancrage#287) : il est servi ; `public` et `acquis` ne le sont
  toujours pas.
- **N1-D9. L'instantané de référence** gagne une section `notions` (le public, les acquis, les
  liens), présente seulement si le cours porte l'une des clés : la relecture d'une PR de contenu voit
  un lien changer.
- **N1-D10. La recherche du cours dans le client** cherche `public`, un texte de l'auteur. Elle ne
  cherche pas `acquis` : ce sont, par définition, des mots courants pour ce public, que la
  documentation du dépôt emploie aussi. La liste à relire de l'enseignante ne change pas.
- **N1-D11. La version des clés.** Un cours monté ne les reçoit qu'à partir de la version qui suit
  celle qui les connaît (invariant 8). Le cours d'exemple, dans l'image, écrit `emploie` et `public`
  dès ce lot ; il n'a pas d'acquis à écrire.

## Ce que les revues ont changé

- **La revue du plan** : un acquis recopié d'un recto à parenthèses n'était pas refusé ; suivre tous
  les avertissements menait à un cycle refusé ; un recto à barre citait ses voisins ; des chapitres qui
  s'emploient l'un l'autre donnaient des dizaines de lignes sans remède, d'où une seule ligne par
  couple de modules (N1-D4) ; un module introuvable donnait de faux refus.
- **La revue finale** : « C++ » et « C » avaient la même forme ; la limite des dix notions n'avait pas
  de test ; deux phrases manquaient au format.
- **La mutation** : `analyse-notions.ts` n'est pas dans `mutate`. Tout fichier de test qui charge un
  cours l'exécute à son chargement ; Stryker relance alors la suite entière pour chaque mutant. Il a
  été éprouvé au poste contre ses seuls tests, sans survivant.

## Les limites

- La recherche des termes est une recherche de mots : un mot courant qui est aussi le terme d'une
  carte est signalé dans son autre sens, et seul un pluriel en `s` ou en `x` est reconnu.
- Un terme technique qui n'est ni une carte ni un acquis n'est pas vu : cela reste à l'auteur et à la
  relecture de la PR.
- L'ordre contrôlé est celui du cours, pas celui de son planning.

## Les suites

- L'écriture des liens dans un cours de l'instance, au dépôt de données, à partir de la version qui
  suit celle qui porte ce lot.
- Le lot « ordre et aide » de la piste : une carte neuve après celles qu'elle emploie, et le prérequis
  montré après une faute. Faits autrement, par les lots [N4](lot-n4.md) et [N2](lot-n2.md).
