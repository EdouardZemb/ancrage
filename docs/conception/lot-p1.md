# Lot P1 : plusieurs cours pour une personne (ancrage#35)

Le lot P1 (issue ancrage#35, milestone « Les cours suivants ») laisse une personne qui a le droit sur
plusieurs cours les trouver, passer de l'un à l'autre, et lire dans chacun des textes qui lui
correspondent. Avec un seul cours, rien ne change à l'ouverture. Il reprend deux points
d'EdouardZemb/ancrage-donnees#132 ; l'interface en français d'un cours était déjà livrée (lot I1).

Son plan, à tâches et sans tranches, a été supprimé à la clôture ; ce document en garde les décisions
sous leurs libellés, auxquels le code renvoie. **Le comportement est fixé par le code et les tests.**
Le plan est ancrage#140 ; l'implémentation, avec les corrections de la revue finale, ancrage#147.

## Les décisions

- **P1-D1. L'accueil.** `/` liste les cours dès qu'il y en a deux ; un seul mène à sa séance du jour,
  aucun, au compte (`destinationDeLAccueil`). C'est la suite de la décision du lot 1d, qui menait au
  compte dès deux cours. La redirection se décide sur la première liste : une liste déjà affichée qui
  tombe à un cours, ou à zéro, reste affichée, et rien ne change d'écran sous le doigt.
- **P1-D2. Ce que dit chaque cours.** « Heute {n} fällig », « Heute nichts fällig », « Noch nicht
  begonnen », « Noch nicht abgeglichen », ou « Noch nicht auf diesem Gerät » sans copie lisible, dans
  la langue de la personne. « Pas commencé » ne se dit que d'un journal vide lu au serveur
  (`journalLuAuServeur`) : sinon, sur un téléphone neuf, un cours commencé passerait pour neuf. « Noch
  nicht abgeglichen » sert aussi quand le compte échoue et que l'écran ne disait encore rien ; s'il
  disait déjà un compte, il le garde, fût-il de la veille (limite acceptée : une panne rare). Le
  compte est celui de « Heute », sans les rebelles déjà répondus aujourd'hui (`duesDuCours`). Les
  cartes neuves n'y sont pas : l'issue demande ce qui est dû.
- **P1-D3. D'où vient le compte.** De l'appareil d'abord, donc sans réseau. Puis, cours par cours,
  l'accueil relit le contenu, le range s'il a changé, synchronise le journal, et recompte. Le plan
  ne lisait le contenu que s'il manquait ; la relecture a montré qu'une copie ancienne ne compterait
  pas une carte publiée depuis. Relire le contenu coûte une demande par cours à chaque ouverture de
  l'accueil, sans corps s'il n'a pas changé (ancrage#160). Un droit retiré ôte le cours de la
  liste ; le réseau qui manque arrête le tour ; une panne sur un cours ne prive pas les autres de leur
  compte. Le retour du réseau et un autre jour relisent la liste. Un tour périmé, ou un écran
  quitté, n'écrit plus rien, sauf une synchronisation déjà lancée, qui va au bout ; et l'écran est
  propre à une personne (invariant 1).
- **P1-D4. Le retour.** Au-dessus d'un cours, « ← Meine Kurse » mène à `/`, seulement si la liste
  gardée sur l'appareil a plus d'un cours. Il est hors du cours, dans la langue de la personne, et
  tient aussi quand le cours est introuvable, illisible ou retiré.
- **P1-D5. Les textes.** Ceux qui nommaient un module se dérivent des modules servis :
  - la case de l'examen nomme les modules que le tirage peut poser (`modulesDeLExamen`) : le module a
    de quoi poser une question, et sa part du tirage n'est pas nulle ;
  - la consigne de l'examen ne parle de mots à décomposer que si le cours en a à poser
    (`examenAvecMotsPossible`) ;
  - « Ergebnis » ne cite la Prüfung que si elle peut poser une fiche, et le Quiz que si le cours a
    des chapitres ;
  - les comptes des textes, des exercices et des mots citent le titre de leur module.

  « Schemata » et « Arbeitsblätter » restent : ce sont des types de module. L'échelle suisse des notes
  reste aussi dans la consigne de l'examen, contrairement à ce que le lot I1 annonçait : le calcul de
  la note (`noteSuisse`) est le même pour tous les cours.
- **P1-D6. Le voisin.** Un cours inventé, `jardin`, en français, sans schéma, texte annoté,
  morphologie ni fiche, dans `e2e/voisin/`. Le parcours le pose à côté d'une copie de l'exemple. Il
  n'entre pas dans `exemple-contenu/`, pour que l'image et les parcours à un seul cours restent ce
  qu'ils sont. Le compte du parcours est celui du propriétaire, qui a tous les droits : il ne prouve
  pas l'invariant 1, que gardent les tests du serveur.
- **P1-D7. La version.** Ni le journal, ni l'API, ni le format, ni la base de l'appareil ne changent.

Hors périmètre : une séance du jour ou un examen communs à plusieurs cours.

## Ce que les revues ont changé

- Le contenu relu à chaque tour (P1-D3), et une panne limitée à son cours.
- Un module présent mais vide n'est plus nommé par la case de l'examen (P1-D5).

## Ce qui reste

- Un cours dont le droit est retiré avant l'ouverture de l'accueil quitte la liste, mais son contenu
  déjà gardé reste sur l'appareil, lisible hors ligne par son adresse. C'était déjà le cas avant ce
  lot ; le serveur ne livre rien de nouveau.
- L'essai sur le staging, sur un téléphone Android, avec une personne qui a deux cours.
