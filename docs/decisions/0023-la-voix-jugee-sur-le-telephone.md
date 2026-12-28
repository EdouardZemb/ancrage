# ADR-0023 — Une réponse dite est jugée sur le téléphone, par un modèle que porte l'image

- **Statut** : accepté le 2026-12-28
- **Contexte amont** : `ancrage#377` (le lot E2) ; `EdouardZemb/ancrage-donnees#301` (le retour) ;
  ADR-0001 (les droits), ADR-0008 (hors ligne), ADR-0017 (les sons).

## Contexte

- L'apprenante veut répondre à voix haute pendant l'écoute, téléphone en poche, écran verrouillé.
- La reconnaissance du navigateur envoie la voix à un tiers, demande du réseau et s'arrête écran
  verrouillé.
- L'étude : un modèle allemand libre de 130 Mo, à qui l'on demande si le son ressemble à la réponse
  attendue, accepte environ huit bonnes réponses sur dix. Lui faire écrire ce qu'il entend en donne
  deux. Un mot se juge en moins d'une seconde sur un téléphone Android courant.
- La politique de contenu interdit de compiler du WebAssembly.

## Options

1. **Un service d'un tiers.** Le meilleur jugement, mais la voix sort, et il faut du réseau.
2. **Le serveur juge.** Rien à télécharger, mais la voix y arrive, et un serveur partagé calcule.
3. **Le téléphone juge.** Rien ne sort, et la séance tient sans réseau. En échange : un
   téléchargement de 130 Mo, du calcul sur le téléphone, une politique de contenu un peu plus large.

## Décision

**Option 3.**

- **Le modèle** : `stt_de_fastconformer_hybrid_large_pc` de NVIDIA (CC BY 4.0), dans sa conversion par
  sherpa-onnx. L'écran qui le propose porte ce crédit. La construction de l'image le prend chez son
  éditeur et vérifie deux empreintes, celle de l'archive et celle du modèle.
- **La sortie** : `GET /api/voix` le décrit, `GET /api/voix/modele` le donne, à une personne connectée. Ce
  n'est pas du contenu d'un cours. En production, les deux répondent « introuvable » tant que le lot
  n'est pas ouvert à tous.
- **Sur le téléphone** : la personne le demande, sa taille lui est dite, l'empreinte est vérifiée, et un
  bouton l'efface. Il n'est dans aucun précache.
- **Le moteur** : onnxruntime-web (MIT), en WebAssembly, avec un seul fil, dans un worker.
- **La politique de contenu** gagne `'wasm-unsafe-eval'` pour les scripts. Ce mot permet de compiler du
  WebAssembly, et rien d'autre : `eval` et les scripts en ligne restent refusés.
- **La voix** reste en mémoire le temps d'être jugée. Elle n'est ni rangée, ni envoyée, ni journalisée.

## Conséquences

- L'image grossit d'environ 130 Mo, et sa construction dépend d'un fichier d'un tiers. Absent ou
  changé, il fait échouer la construction, jamais la mise en ligne.
- Un code injecté pourrait compiler du WebAssembly ; il lui faudrait d'abord s'exécuter, ce que la
  politique refuse toujours.
- La déconnexion efface tous les caches, le modèle avec : il se reprend à la connexion suivante.
- Seul l'allemand est jugé. Un cours dans une autre langue demande un autre modèle.

## Confirmation

- `routes-voix.test.ts` : la session, l'absence en production, le fichier entier.
- `app.test.ts` : la politique de contenu, entière, sur chaque sorte de réponse.
- `image.test.ts` : le modèle est là où le serveur le cherche. La construction vérifie son empreinte.

## Révision

Si l'essai de vingt minutes écran verrouillé échoue : retirer le modèle, les routes et le mot ajouté à la
politique de contenu.
