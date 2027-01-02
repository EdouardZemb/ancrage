# ADR-0017 — Les sons d'un cours : du contenu, fabriqué d'avance, un fichier par texte dit

- **Statut** : accepté le 2026-12-25
- **Amendé** le 2026-12-28 : un cours de langue a deux voix, une par langue (`ancrage#354`) ; le 2026-12-29 : une
  troisième voix, pour l'anglais (`ancrage#397`) ; le 2026-12-30 : un texte annoté d'un cours de langue s'écoute,
  avec une seconde voix allemande pour les dialogues ; le 2027-01-02 : les mots affichés ont leur son, et une
  seconde voix anglaise (`ancrage#485`)
- **Contexte amont** : `ancrage#226` (le lot) ; `EdouardZemb/ancrage-donnees#301` (le retour) ;
  ADR-0001 (les droits), ADR-0003 (le contenu), ADR-0008 (hors ligne et compatibilité), ADR-0011 (le
  contenu de l'instance hors de l'image).

## Contexte

- L'apprenante veut réviser ses cartes en marchant ou en voiture, écran verrouillé et sans réseau.
- La voix du téléphone ne convient pas : le navigateur la coupe écran verrouillé, et certaines envoient
  le texte à un tiers. Un fichier son, lui, continue de jouer (essai du 25/12/2026 sur un Android).
- Un son dit un texte du cours : il est du contenu, donc soumis à l'invariant 3.
- Le cours de l'instance demande environ 6 000 textes, soit une cinquantaine de mégaoctets.

## Options

1. **Des fichiers au dépôt de données, avec le contenu.** La chaîne de déploiement les vérifie et les
   monte déjà. Le dépôt grossit, une fois, puis à chaque texte corrigé.
2. **Un stockage à part** (une publication, un volume du serveur). Le dépôt reste léger, mais il faut
   un second chemin de déploiement, son retour arrière et sa sauvegarde.
3. **Fabriquer à la demande, sur le serveur.** Rien à ranger, mais une voix et son moteur dans
   l'image, et un serveur partagé qui calcule pendant qu'une élève attend.
4. **Un service de synthèse d'un tiers.** Meilleures voix, mais les textes du cours sortent.

## Décision

**Option 1.**

- **La place** : `<cours>/sons/<clé>.mp3`. La clé est l'empreinte du texte dit et de la voix. Un texte
  corrigé n'a plus de son : sa carte sort de l'écoute jusqu'à la prochaine fabrication, et aucun son
  ne dit un ancien texte. Un son qui manque n'est jamais une erreur.
- **Le format** : MP3 mono, 24 kHz, 32 kbit/s constants, sans en-tête, sans étiquette ni réservoir. Les
  fichiers se mettent bout à bout sur le téléphone, en une seule séance : enchaîner deux fichiers écran
  verrouillé est fragile sur iPhone.
- **La fabrication** : `contenus:sons` dit ce qui manque, `scripts/fabriquer-sons.py` le fabrique sur le
  poste, par une voix libre (Piper, `de_DE-thorsten-high`, données CC0). Aucun texte ne sort.
- **Un cours de langue** (`langue_apprise`) a deux voix : chaque côté
  d'une carte se dit dans sa langue. La française est `fr_FR-siwis-medium` de Piper, **dans sa version
  réentraînée fin 2026** : corpus SIWIS (Honnet, Lazaridis, Garner, Yamagishi), sur une voix de base du
  corpus Hi-Fi TTS (Bakhturina, Lavrukhin, Ginsburg, Zhang), les deux en CC BY 4.0. L'écran d'écoute de ces
  cours porte ce crédit. Son `MODEL_CARD` nomme `hifi_tts_92` ; l'ancienne, qui cite « lessac », descend
  d'un corpus réservé à la recherche et ne sert pas, sous le même nom de fichier.
- **L'anglais** se dit par `en_US-ljspeech-high` de Piper, une voix américaine. Son `MODEL_CARD` la dit entraînée
  depuis zéro sur le corpus LJ Speech, du domaine public : elle ne demande aucun crédit. Une langue de plus pèse
  quelques mégaoctets par cours, et ne remet pas l'option 1 en cause.
- **Un texte annoté d'un cours de langue** a un son par réplique, et le serveur les sert bout à bout, en un
  seul son, sous le côté `texte`. Le cours servi dit lesquels sont complets. Dans un dialogue allemand,
  `de_DE-kerstin-medium` de Piper ouvre et la voix des cartes répond : on n'entend qui parle que si les voix
  diffèrent. Ses données sont en CC0, et son `MODEL_CARD` la dit réglée depuis la voix de base du corpus
  Hi-Fi TTS (CC BY 4.0), que l'écran crédite.
- **Un dialogue anglais** s'ouvre par `en_US-norman-medium` de Piper, une voix d'homme. Son `MODEL_CARD` la dit
  entraînée sur des livres lus du domaine public : aucun crédit.
- **Les mots affichés d'un cours de langue** ont chacun leur son, par la voix des cartes, sous la même règle de
  clé. Le lexique se calcule des textes du cours, sans rien à écrire. Ils sortent par
  `GET /api/cours/:id/mots` (la table : chaque mot, la taille de son son) et `GET /api/cours/:id/mots/:paquet`
  (une soixantaine de paquets, nommés par ce qu'ils contiennent), sous les mêmes contrôles.
- **La sortie** : `GET /api/cours/:id/sons/:unite/:cote`, après le même contrôle que le cours, sans cache.
  Un son se demande par sa carte et son côté : les règles du texte dit restent au serveur, et le client
  construit n'en porte aucun mot. Un son que le cours n'a pas répond comme un cours inexistant.
- **Sur le téléphone** : la séance reste en mémoire, et n'est pas à effacer. Les mots d'un cours de langue et
  les sons des cartes du jour, eux, se gardent dans la base locale, par personne, avec le contenu du cours : ils
  partent comme lui, à la déconnexion et au changement de personne.

## Conséquences

- L'image d'une version précédente refuse un cours qui porte des sons. Ils n'entrent dans un cours monté
  qu'à partir de la version qui suit celle qui les connaît (invariant 8).
- Une PR qui corrige un texte relance la fabrication. `contenus:verifier` compte ce qui manque.
- Chaque instantané du contenu, sur le serveur, porte les sons. Le ménage de la chaîne en borne le nombre.
- Fermer l'écran perd la séance : la rouvrir demande du réseau.
- Changer de voix refait tous les sons de sa langue, et double leur place dans l'historique du dépôt de
  données.
- La voix allemande est dans la qualité `high`, qui descend elle aussi de « lessac » : ses propres données
  sont en CC0, et l'application n'est pas commerciale. La version `medium` a été réentraînée sans ce corpus ;
  y passer referait tous les sons allemands.

## Confirmation

- `routes-cours.test.ts` : les droits, la personne nommée, un son inconnu, un texte complet ou non.
- `chargeur.test.ts` : les sons de l'exemple sont complets et leurs trames se mettent bout à bout ; un
  autre fichier du dossier est refusé.
- `sons.test.ts` : des clés figées, qu'un changement d'empreinte ferait échouer.

## Révision

Si le dépôt de données dépasse 500 Mo, ou si un cours demande une quatrième langue : revoir l'option 2,
ou la voix.
