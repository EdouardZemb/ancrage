# Lot U4 : annuler la dernière réponse (ancrage#272)

Un toucher à côté ne coûte plus des jours : la dernière réponse à une carte s'annule, et la carte revient
comme elle était. Le lot vient de l'audit de l'interface (EdouardZemb/ancrage-donnees#313, axe 6).

Son plan a été supprimé à la clôture ; ce document en garde les décisions, auxquelles le code renvoie. **Le
comportement est fixé par le code et les tests.** Il a pris deux versions, comme les ADR-0018 et 0020 :

- la version qui comprend une annulation, sans rien changer à l'écran : ancrage#361, la `v0.35.0` ;
- celle qui l'émet, fusionnée une fois la première en prod : ancrage#367 (« Heute » et l'onglet des cartes)
  et ancrage#369 (l'écoute).

Le plan est venu par ancrage#357. Le seuil du retour arrière est à la `v0.35.0` (`docs/exploitation.md`).

## Les décisions

- **U4-D1. L'annulation est un événement du journal**, d'un type nouveau, `annulation`
  (ADR-0021). `unite` est celle de la réponse annulée ; `resultat` est
  `{ reponse: <id de la réponse> }`. Rien n'est effacé ni modifié (invariant 5), `v` reste à 1, et
  aucune migration n'est à faire.
- **U4-D2. Une réponse annulée ne compte nulle part**, comme si elle n'avait pas été donnée : ni la
  mémoire, ni le niveau, ni les fautes, ni le compte du jour, ni la série, ni le départ d'un planning
  relatif. Une annulation vise l'événement de même personne, de même cours, de type `reponse`, dont
  l'`id` est `resultat.reponse`. `unite` n'entre pas dans la règle : elle sert à la lecture de l'export.
  Tous les lecteurs appliquent cette même règle. L'annulation ne dépend ni de l'ordre d'arrivée ni de
  l'heure : elle vaut si elle est lue avant sa réponse, et reste sans effet si sa réponse manque, ou si
  elle nomme un examen, une absence ou une autre annulation. On ne revient pas sur une annulation : la
  personne répond de nouveau à la carte. Deux annulations de la même réponse en valent une.
- **U4-D3. Un seul endroit l'applique, par lecteur du journal.** Dans l'application, le domaine : une
  fonction rend les réponses et les examens qui comptent, et la copie tenue en mémoire (lot M11) garde
  la liste des réponses annulées, au lancement, à l'arrivée d'un événement et au changement de rejeu.
  Retirer une réponse ne rejoue que son unité, et l'enlève tout à fait si c'était la seule ; la copie
  égale toujours le rejeu complet du même journal, ordre des clés compris. Le jugement d'une fiche, qui
  relit le journal dans sa propre transaction, passe par la même fonction. Au serveur, les chiffres de
  classe et la liste de qui a répondu ; au poste, la lecture des journaux.
- **U4-D4. Un type inconnu est tenu à l'écart** : à partir de la `v0.35.0`, l'application ne lit comme
  progression que `reponse` et `examen`, et non plus « tout sauf une absence ». Un type à venir n'aura
  plus ce défaut chez elle.
- **U4-D5. Une réponse à une carte s'annule partout où elle se donne** : l'onglet des cartes,
  « Heute », la question d'un niveau haut, les notions de la descente, celle de l'horizon, et l'écoute.
  Une question à choix, une fiche, un examen, un mot, un schéma n'en sont pas : leur correction est
  déjà à l'écran quand la réponse est rangée, et la refaire ne dirait plus rien.
- **U4-D6. Annuler rend l'écran d'avant le geste.** La carte revient retournée, ses deux réponses
  offertes ; une réponse tapée revient avec son verdict et son lien de contestation ; une réponse en
  points, avec ses points cochés. La file, le compte, la descente ouverte par la faute, la carte
  difficile écartée pour la journée, les réussites de la séance et la pose des cartes (tapée ou
  retournée) reviennent avec elle.
- **U4-D7. L'offre vit dans l'état de l'onglet**, avec l'identifiant de sa réponse, la promesse de son
  rangement et l'état d'avant. Une séance composée, une série neuve, un contenu neuf ou un autre jour
  partent d'un état qui n'en porte pas : elle tombe avec eux. Elle s'efface aussi à la réponse suivante,
  carte ou non ; au montage de l'onglet, donc après un détour ; à l'arrêt de la séance ; à l'ouverture
  de l'écoute, du pré-test ou d'une notion proposée ; quand la case de la saisie ou un choix de l'onglet
  des cartes change. Sur l'écran de fin, elle tient jusqu'à ce qu'on le quitte.
- **U4-D8. Le journal d'abord, l'écran ensuite.** L'annulation attend que la réponse soit rangée, se
  range, puis l'écran revient. Entre les deux, un verrou : ni le doigt ni le clavier ne répondent à la
  carte affichée, et un second appui sur le bouton ne fait rien. Une réponse n'a donc qu'une
  annulation. Si l'appareil refuse de la ranger, le bandeau d'erreur existant le dit et la carte ne
  revient pas. Une réponse que l'appareil n'avait pas pu ranger n'a rien à annuler au journal : la carte
  revient. L'état rendu compte comme un geste, jusqu'à la réponse : une réponse d'un autre appareil,
  arrivée entre-temps, ne recompose pas la séance sous la carte. Au passage de minuit, « Heute » change
  de jour comme avant ce lot, et l'offre se perd.
- **U4-D9. Au retour, rien ne répond par mégarde.** L'écran n'écoute pas le doigt pendant 400 ms
  (U3-D12), et le focus va à la carte, jamais à « Weiter » ni à un point : une seconde
  touche de validation ne juge rien.
- **U4-D10. Le bouton est en haut, loin du pouce.** Il est au bout de la ligne des compteurs,
  « Rückgängig », « Annuler » en français, nommé en entier pour un lecteur d'écran (« Letzte Antwort
  rückgängig machen », « Annuler la dernière réponse »), de 44 px au doigt, sans touche du clavier. La
  halte de la descente a la même ligne. Un écran de fin, qui n'en a pas, le porte sous son titre et son
  bilan. À 320 et à 360 px, dans les deux langues, il ne fait pas descendre la question de plus d'une
  ligne.
- **U4-D11. L'écoute** garde ses deux boutons. L'écran de la page en a un de plus, qui retire le dernier
  verdict et ramène le son à la réponse de cette carte ; l'écran verrouillé et le casque ne changent
  pas. Après la dernière carte, l'écran de fin l'offre aussi, et rouvre l'écoute, en pause, à cette
  réponse. À voix haute (lot E2), un verdict s'annule de même une fois rangé. Dès qu'une réponse est
  jugée, l'offre du verdict d'avant tombe : d'ici au rangement, les deux boutons corrigent. Un jugement
  qui tombe pendant une annulation ne la perd pas, et une carte redite puis annulée ne se rejuge pas
  seule. L'écoute rouverte n'a plus le micro : son texte redevient celui des deux boutons. Elle garde le
  compte de la voix.
- **U4-D12. Les chiffres.** `memoire:rapport` écarte la réponse annulée de tout, et dit à part les
  réponses annulées, chacune comptée une fois : leur nombre pour une personne, leur part pour l'ensemble ;
  avec `--depuis`, d'après le jour de la réponse. Le rapport d'ensemble les tait sous les mêmes seuils que
  ses autres cases. `memoire:ajuster` l'écarte aussi. « Utilisation » ne compte ni l'une ni l'autre ; une
  personne dont la seule réponse est annulée n'a pas répondu.
- **U4-D13. La notice et les nouveautés** changent à la version qui émet : le journal garde la réponse
  annulée et son annulation. L'export les porte toutes les deux.

## Ce que la relecture a changé

- **L'écran de fin arrive sourd.** Un double toucher sur la dernière carte relançait une série, ou annulait la
  réponse qu'il venait de donner : la page n'écoute pas le doigt pendant 400 ms, là aussi.
- **Le bouton partage la ligne des compteurs.** À certaines largeurs, il prenait une rangée à lui et poussait
  la question de 31 px : les compteurs et lui tiennent dans une même boîte, qui ne revient pas à la ligne
  entre eux.
- **Une explication ouverte cache l'offre**, et la rend à sa fermeture.
- **La fin de l'écoute attend une annulation en route.** Rangée, elle ramène à la réponse ; refusée, l'écoute
  finit.

## Ce que le lot laisse

- **Le nombre de réponses en attente compte les événements.** Hors ligne, une réponse et son annulation y font
  deux. Une déconnexion forcée peut donc abandonner une annulation que l'écran nomme « réponse » : la réponse
  annulée, déjà partie, compte alors de nouveau. Les absences et les objectifs cochés avaient déjà ce défaut.
- **L'écoute rouverte sur un iPhone** n'a pas été essayée.

## L'essai

Fait le 29/12/2026 sur un Android 15 émulé (Chrome 124, 360 px de large), sur `main` à 1613b21, avec le cours
d'exemple servi par un poste, en vrais touchers ; seuls la connexion et le choix du chapitre et du sens sont passés
par script. Tout est conforme : annuler dans « Heute », l'onglet des cartes et l'écoute ; une définition en points,
avec ses points cochés ; la dernière carte et son écran de fin ; l'offre qui tombe à la réponse suivante et après
un détour ; hors ligne, puis au retour du réseau. Huit doubles touchers sur « Rückgängig » n'ont jamais jugé la
carte revenue. Le bouton fait 44 px de haut.

La réponse tapée s'est essayée à part, dans Chromium à 360 px, la frappe de l'émulateur n'étant pas sûre : fausse,
elle revient barrée, avec son lien de contestation ; contestée puis annulée, elle revient de même.

Le même jour au staging, dans le Chrome d'un ordinateur, avec les vrais cours et à la même révision : conforme aussi.
Une réponse tapée dans « Heute », une carte retournée dans l'onglet des cartes, l'écran de fin d'une séance en
français, et le compte du jour, encore exact après un rechargement. À l'écoute : le verdict d'un bouton, celui de la voix
(avec un micro simulé), et l'écran de fin, d'où l'écoute repart en pause et sans micro. L'encart des nouveautés et la
notice disent le changement.

Deux gênes, sans être des défauts : l'écoute rouverte depuis son écran de fin reste en pause après le verdict
redonné, et rien ne dit de toucher ▶ pour entendre la carte suivante ; et, pendant l'écoute, « Rückgängig »
est à côté de « Beenden » : un toucher à côté se rattrape sur l'écran de fin.

Pas essayés : l'écoute en français, un second appareil (le parcours `annuler.spec.ts` le tient), l'application
installée, un vrai téléphone, l'écran verrouillé et le casque.
