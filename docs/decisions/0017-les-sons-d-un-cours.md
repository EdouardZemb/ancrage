# ADR-0017 — Les sons d'un cours : du contenu, fabriqué d'avance, un fichier par texte dit

- **Statut** : accepté le 2026-12-25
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
- **La sortie** : `GET /api/cours/:id/sons/:unite/:cote`, après le même contrôle que le cours, sans cache.
  Un son se demande par sa carte et son côté : les règles du texte dit restent au serveur, et le client
  construit n'en porte aucun mot. Un son que le cours n'a pas répond comme un cours inexistant.
- **Sur le téléphone** : la séance reste en mémoire. Rien ne se range, donc rien n'est à effacer.

## Conséquences

- L'image d'une version précédente refuse un cours qui porte des sons. Ils n'entrent dans un cours monté
  qu'à partir de la version qui suit celle qui les connaît (invariant 8).
- Une PR qui corrige un texte relance la fabrication. `contenus:verifier` compte ce qui manque.
- Chaque instantané du contenu, sur le serveur, porte les sons. Le ménage de la chaîne en borne le nombre.
- Fermer l'écran perd la séance : la rouvrir demande du réseau.
- Changer de voix refait tous les sons, et double leur place dans l'historique du dépôt de données.

## Confirmation

- `routes-cours.test.ts` : les droits, la personne nommée, un son inconnu.
- `chargeur.test.ts` : les sons de l'exemple sont complets et leurs trames se mettent bout à bout ; un
  autre fichier du dossier est refusé.
- `sons.test.ts` : des clés figées, qu'un changement d'empreinte ferait échouer.

## Révision

Si le dépôt de données dépasse 500 Mo, ou si un second cours demande une autre langue : revoir l'option 2,
ou la voix.
