/*
 * Les niveaux d'une notion (ADR-0020), au-dessus de `retenir`, sa définition : trancher un cas, dire
 * pourquoi, s'en servir dans une situation neuve. Du plus bas au plus haut. Les noms entrent au journal
 * et dans les fichiers du cours : on n'en renomme pas.
 */
export const NIVEAUX_HAUTS = ['discerner', 'expliquer', 'transferer'] as const;

export type NiveauHaut = (typeof NIVEAUX_HAUTS)[number];
