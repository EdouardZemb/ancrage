# Lot LG2 : l'anglais comme langue apprise (ancrage#397)

Le lot LG2 permet à un cours de langue d'apprendre l'anglais. Il étend le lot LG1
([`lot-lg1.md`](lot-lg1.md)) : la clé, le jugement d'une phrase tapée, la voix et les libellés. Les cours sans
cette valeur ne changent pas : ni écran, ni échéance, ni son. Rien ne change au journal ni à l'API en écriture.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#398 ;
l'implémentation, ancrage#399.

## Ce que le lot reprend

Ni onglet, ni écran, ni route, ni table, ni dépendance. Est neuve la lecture des formes contractées
(`src/domaine/cartes/contractions.ts`). Aucun cours de `exemple-contenu/` ne porte la clé : un cours inventé,
`e2e/exemple-anglais/`, la porte pour le parcours `e2e/mise-a-jour/cours-de-langue.spec.ts`.

## Les décisions

- **LG2-D1. La clé** `langue_apprise` admet `"en"`. `langue`, celle de l'interface, reste `"de"` ou `"fr"`, et
  diffère de la langue apprise.
- **LG2-D2. La langue d'une réponse** ne se déduit plus de l'autre : l'inverse répond dans la langue apprise, la
  directe dans celle du cours. Le modèle vocal, qui n'entend que l'allemand, ne juge ni l'anglais ni le français.
  Une unité ne connaît que la langue apprise : le jugement d'une directe d'un cours d'anglais prend la règle la
  plus stricte, celle du français.
- **LG2-D3. Les lectures.** Une phrase anglaise se compare par ses lectures, où chaque forme contractée est
  écrite en entier : « I'm » se lit « I am ». « 's » après un pronom se lit « is » ou « has », « 'd » se lit
  « had » ou « would » : les deux comptent. Écrite en entier, une forme ne vaut qu'elle-même : « she is » n'est pas
  « she has ». Un « 's » après un nom reste tel quel. Au-delà de six formes ambiguës, les suivantes restent telles
  quelles. Le quiz écarte une fausse réponse dès qu'une de ses lectures est juste.
- **LG2-D4. L'apostrophe.** Oubliée, elle est tolérée et signalée, sauf si le mot nu en est un autre (« its »,
  « were », « well »). De trop, c'est une faute. À l'examen, qui juge à la lettre, la forme comparée garde l'apostrophe du
  possesseur : « the frogs hat » n'y vaut pas « the frog's hat ».
- **LG2-D5. La lettre fausse** suit LG1-D5, avec les quatre dernières lettres justes. Les couples courants qu'une
  lettre sépare (« though », « through ») n'ont pas cette tolérance.
- **LG2-D6. La voix** anglaise est `en_US-ljspeech-high` de Piper, entraînée depuis zéro sur des enregistrements du
  domaine public : elle ne demande aucun crédit (ADR-0017, amendé).
- **LG2-D7. Les libellés** d'un cours de langue reçoivent le nom de la langue apprise, dans les deux langues
  de l'interface. Le crédit de la voix française ne paraît que si elle parle.

## La mise en production

La valeur `en`, et les sons d'un cours qui la porte, n'entrent dans un cours monté qu'à partir de la version qui
suit la première étiquette posée après la `v0.36.0` (invariant 8) : l'image d'avant, où ramène un retour arrière,
refuserait le cours. L'application précachée d'avant la lit comme absente.

## Les limites

- Deux mots séparés par une lettre du milieu, hors des couples listés, peuvent passer, signalés, sauf si le mot
  tapé est ailleurs dans le cours.
- Une apostrophe oubliée n'est tolérée que face à une réponse écrite avec elle : face à « I am », « Im » est faux.
- Une graphie britannique ou américaine de plus s'écrit dans `reponses`.
- Une tournure juste que l'auteur n'a pas prévue est jugée fausse.
- Le choix de la voix par l'auteur du cours, et une voix britannique, restent hors du lot.
