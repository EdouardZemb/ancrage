# ADR-0016 — Le signalement d'une erreur de contenu : un élément, un motif, sans auteur

- **Statut** : accepté le 2026-12-23
- **Contexte amont** : `ancrage#36` (le lot) ; `ancrage-donnees#92` (la réflexion) ; ADR-0001 (les
  droits), ADR-0004 (le journal), ADR-0007 (ce que l'application collecte), ADR-0008 (l'application
  de la version précédente), ADR-0009 (les journaux techniques).

## Contexte

- Un cours neuf entre « à vérifier ». Une erreur vue sur le téléphone ne remonte aujourd'hui que de
  vive voix. Le lot met un bouton près de chaque question, et une liste dans l'administration.
- Un signalement ne sert qu'à relire un élément. Répondre à la personne est hors périmètre : savoir
  qui a signalé ne sert à rien.
- L'application marche hors ligne : un signalement peut partir plus tard, et partir deux fois si la
  réponse du serveur se perd.
- Une classe est petite. Une heure exacte, rapprochée de celle du journal des réponses, suffirait à
  retrouver l'auteur d'un signalement.

## Options

1. **Sans auteur.** Le serveur garde le cours, l'élément, le motif, le jour, et un identifiant tiré
   au hasard par le téléphone pour ce seul signalement, qui évite le doublon d'un second envoi.
2. **Avec la personne.** Une ligne par personne, élément et motif : ni doublon ni abus, mais une
   donnée personnelle de plus, à exporter et à effacer avec le compte, pour un nom qui ne sert pas.
3. **Un événement du journal.** Un serveur d'une version précédente refuserait le lot entier qui le
   porte : deux versions, et un signalement lié à la personne pour toujours (invariant 5).
4. **Un texte libre.** Plus précis, mais on peut y écrire un nom, le sien ou celui d'une autre.

## Décision

**Option 1.**

- **Ce qui est gardé** : la table `signalement`, `id` (un UUID version 4,
  tiré par le téléphone : une version 7 porterait l'heure), `cours`,
  `element`, `motif`, `recu_le` (le jour UTC, sans l'heure). Aucune personne, aucun appareil, aucun
  texte. Le serveur vérifie la session et le droit sur le cours, puis n'écrit pas qui a envoyé.
- **Rien ne rend l'heure ni l'ordre.** La table est `WITHOUT ROWID` : l'ordre d'arrivée ne s'y lit pas.
  Un envoi réussi n'écrit aucune ligne au journal technique : son heure, rapprochée de celle des
  réponses (`recu_a`), dirait qui a signalé.
- **Les motifs**, liste fermée : `reponse_fausse`, `reponse_refusee` (« ma réponse devrait aussi
  être juste »), `question_confuse`, `faute_de_frappe`, `autre`.
- **Qui le lit** : le propriétaire de l'instance, dans l'administration, par élément, avec le nombre
  de chaque motif. Ni le jour ni l'identifiant du signalement ne sortent du serveur.
- **Combien de temps** : jusqu'à ce que le propriétaire marque l'élément « traité », ce qui efface
  ses signalements, et 180 jours au plus : la purge planifiée efface le reste.
- **L'export et la suppression d'un compte** n'y touchent pas : rien ne relie un signalement à une
  personne. La notice le dit.
- **Hors ligne** : le signalement attend sur le téléphone, dans le magasin `etat`, sous
  `signalements/<personne>/<cours>`, sans changer la version de la base. Il part au plus tôt : tout
  de suite, à l'ouverture du cours, au retour du réseau. L'appareil réservé à une autre personne
  l'efface, la déconnexion et la perte du droit sur le cours aussi : une perte rare et sans
  gravité, plutôt qu'une trace.
- **La notice** change avec le bouton, dans les deux langues.

## Conséquences

- La même personne peut signaler deux fois : un nombre compte des signalements, pas des personnes.
  L'application masque le bouton d'un élément déjà signalé, le temps de l'écran du cours.
- Rien n'est garanti anonyme dans une classe de quelques personnes : qui lit la liste peut deviner.
  La notice dit « sans ton nom ni ton identifiant », pas « anonyme ».
- Les sauvegardes gardent un signalement effacé aussi longtemps que le reste.
- Un serveur d'une version précédente ne connaît ni la table ni la route : la migration ne fait
  qu'ajouter, et le signalement reste sur le téléphone jusqu'au retour d'un serveur qui la connaît.
- Un élément retiré du cours depuis : le serveur répond comme pour un autre, sans rien ranger, et le
  téléphone l'oublie.
- **Difficile à changer** : relier un jour un signalement à une personne serait une donnée de plus,
  donc une notice neuve et des personnes prévenues (ADR-0007). Les motifs déjà rangés restent
  lisibles : on en ajoute, on n'en renomme pas.

## Confirmation

- `src/serveur/base/migration-0004.test.ts` : les colonnes de la table, ni clé étrangère ni
  `rowid`.
- `src/serveur/routes-signalements.test.ts` : ce qui est rangé, le second envoi, le droit, la liste
  sans personne, jour ni identifiant, et le journal technique muet.
- `src/serveur/comptes/purge.test.ts` : les 180 jours.
- `src/client/stockage/signalements-locaux.test.ts` et `base-locale.test.ts` : l'attente, l'envoi, et
  l'effacement pour une autre personne.
- `src/domaine/notice-gabarit.test.ts` : les deux langues.

## Révision

À rouvrir si les motifs ne suffisent pas à corriger (un texte libre), si la personne doit savoir ce
qu'est devenu son signalement, ou si des envois abusifs faussent les nombres.
