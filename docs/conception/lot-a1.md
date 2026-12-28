# Lot A1 : dire ce qui est nouveau après une mise à jour (ancrage#186)

À la première ouverture d'un cours après une mise à jour, un encart dit ce qui a changé, trois lignes
d'abord et le reste replié, puis ne revient plus. Il prévient aussi d'un changement de la notice, ce que l'ADR-0007
demande, à la place d'un message envoyé à la classe.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#184 ; l'implémentation, ancrage#187, puis ancrage#222 pour A1-D9.

## Les décisions

- **A1-D1. Les nouveautés sont du code.** `src/client/nouveautes.ts` porte leur liste, de la plus
  ancienne à la plus récente : un `numero`, jamais réemployé ; une à douze lignes par langue ;
  `comptesAvant` ; et `notice`, la version de la notice qu'elle annonce, si elle a changé. Une version
  sans changement visible n'ajoute rien. Tant qu'une entrée n'est dans aucune étiquette, un autre lot
  la complète ; une fois en production, elle ne change plus : on en ajoute une.
- **A1-D2. Qui la voit** (`src/domaine/nouveautes.ts`, muté). La plus récente des entrées de numéro
  plus grand que la marque de l'appareil, et dont `comptesAvant` suit la création du compte. Sans
  marque, tout compte : c'est le cas des comptes d'avant ce lot. Une personne qui a manqué deux
  versions ne lit que la dernière, mais un changement de la notice manqué se dit quand même.
- **A1-D3. La nouvelle inscrite.** L'écran d'invitation pose la marque au plus grand numéro, dès que
  le compte est créé. `comptesAvant` couvre la suite : un compte créé ce jour-là ou après n'a jamais
  connu l'application sans la nouveauté. Il se choisit un peu après la mise en ligne prévue : trop tôt,
  une personne inscrite entre-temps manquerait l'encart ; trop tard, il ne fait que le montrer une fois
  sur le second appareil d'une nouvelle.
- **A1-D4. La marque** est dans `localStorage`, par personne, comme les préférences : elle se lit
  sans attendre, donc l'encart paraît avec l'écran. La déconnexion l'efface, et une autre personne
  qui se connecte aussi. Le serveur n'en sait rien : aucune donnée de plus n'est collectée. En
  échange, l'encart peut revenir une fois après une déconnexion, ou sur un second appareil.
- **A1-D5. La date de création** du compte arrive par `GET` et `PATCH /api/moi` (`creeLe`, un champ
  de plus). Absente (un serveur d'avant, une identité gardée par l'application d'avant), rien ne
  s'affiche : l'ouverture suivante la connaîtra.
- **A1-D6. Où et quand.** En tête d'un cours ouvert, dans la langue du cours, et en tête de la liste
  des cours, dans celle de la personne. L'encart se décide au montage de l'écran, une seule fois : il
  ne surgit jamais au milieu d'une séance. « Verstanden » le ferme et pose la marque ; suivre le lien
  de la notice ne la pose pas.
- **A1-D7. « Compte »** garde toutes les nouveautés, la plus récente d'abord, dans un bloc replié.
- **A1-D8. La porte.** Un test refuse un `NOTICE_VERSION` que la dernière entrée à `notice` n'annonce
  pas.
- **A1-D9. Toutes les nouveautés visibles** d'une version sont dans son entrée, les trois plus utiles
  en tête (amendée par U2-D2, `docs/conception/lot-u2.md` : dans un cours, une seule ligne est en
  tête). L'encart replie les autres, pour que « Verstanden » reste sur le premier écran d'un
  téléphone ; « Compte » les montre toutes. Le plan s'arrêtait à trois lignes en tout : Edouard a
  demandé la liste entière le 25/12/2026, après l'essai. L'administration n'y entre pas : l'encart
  s'adresse à toutes les personnes. Une ligne peut dire que des cours ont changé, sans nommer lesquels
  (invariant 1).

Hors périmètre : une notification hors de l'application et l'annonce, cours par cours, des
nouveautés de leur contenu.

## Les limites

- Un changement des seules valeurs de l'instance (`notice.yaml`) n'est pas vu par la porte : il
  s'annonce à la main (`docs/exploitation.md`, « La notice de confidentialité »).
- Une ligne ajoutée à une entrée que quelqu'un a déjà fermée au staging ne la rouvre pas : elle ne se
  lit plus que dans « Compte ». En production, une entrée ne change plus, et le cas n'existe pas.
- Après un retour arrière, l'application d'avant ne lit ni n'efface la marque : elle reste sous
  l'identifiant opaque de sa personne.
