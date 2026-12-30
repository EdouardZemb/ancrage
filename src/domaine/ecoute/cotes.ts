/*
 * Ce qu'un son dit : le nom que porte sa route (`GET /api/cours/:id/sons/:unite/:cote`). À part, pour que
 * le client les nomme sans porter les règles du texte dit.
 */

/** Ce que dit un son d'une carte : le thème qui l'annonce, sa question ou sa réponse. */
export const COTES = ['theme', 'question', 'reponse'] as const;
export type Cote = (typeof COTES)[number];

/** Le « côté » d'un texte annoté : toutes ses répliques, en un seul son. */
export const COTE_D_UN_TEXTE = 'texte';
export type CoteDemande = Cote | typeof COTE_D_UN_TEXTE;
