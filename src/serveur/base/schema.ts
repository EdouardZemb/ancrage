import { sql } from 'drizzle-orm';
import {
  blob,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { MOTIFS } from '../../domaine/signalements.js';

// Les dates sont en ISO 8601 UTC, au format `text`. Les identifiants sont des UUID en `text`.

// Une seule ligne : l'identité de cette instance (ADR-0007). `cree_le` est en ISO 8601 UTC.
export const instance = sqliteTable('instance', {
  id: text('id').primaryKey(),
  cree_le: text('cree_le').notNull(),
});

// Une personne, identifiée par un identifiant opaque (ADR-0002, ADR-0007). Ni e-mail ni autre
// donnée personnelle : seulement le nom affiché et la langue.
export const personne = sqliteTable('personne', {
  id: text('id').primaryKey(),
  nom_affiche: text('nom_affiche').notNull(),
  langue: text('langue', { enum: ['de', 'fr'] }).notNull(),
  proprietaire: integer('proprietaire', { mode: 'boolean' }).notNull().default(sql`0`),
  cree_le: text('cree_le').notNull(),
});

// Les tables qui nomment une personne ont un index sur elle : la suppression d'un compte les parcourt
// en cascade, et ses écrans les lisent par personne (ancrage-donnees#133).

// `id` est l'identifiant de la clé, en base64url.
export const passkey = sqliteTable(
  'passkey',
  {
    id: text('id').primaryKey(),
    personne: text('personne')
      .notNull()
      .references(() => personne.id, { onDelete: 'cascade' }),
    cle_publique: blob('cle_publique', { mode: 'buffer' }).notNull(),
    compteur: integer('compteur').notNull(),
    // Tableau JSON des transports de l'authentificateur.
    transports: text('transports').notNull(),
    appareil: text('appareil').notNull(),
    cree_le: text('cree_le').notNull(),
    // Nul tant que la clé n'a servi à aucune connexion.
    utilise_le: text('utilise_le'),
  },
  (t) => [index('passkey_personne').on(t.personne)],
);

// Seule l'empreinte SHA-256 du jeton est stockée, jamais le jeton.
export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    empreinte: text('empreinte').notNull().unique(),
    personne: text('personne')
      .notNull()
      .references(() => personne.id, { onDelete: 'cascade' }),
    appareil: text('appareil').notNull(),
    cree_le: text('cree_le').notNull(),
    utilise_le: text('utilise_le').notNull(),
    expire_le: text('expire_le').notNull(),
    // La révision du code que l'application de cet appareil a dite à sa dernière ouverture (AD4-D5) ;
    // nulle tant qu'elle est trop ancienne pour la dire.
    revision: text('revision'),
  },
  (t) => [index('session_personne').on(t.personne)],
);

// Un lien à usage unique, identifié par l'empreinte de son jeton. Une invitation n'a pas de
// personne : le compte n'existe pas encore. `cree_par` est nul pour l'amorçage du propriétaire.
export const lien = sqliteTable(
  'lien',
  {
    empreinte: text('empreinte').primaryKey(),
    type: text('type', { enum: ['invitation', 'connexion'] }).notNull(),
    personne: text('personne').references(() => personne.id, { onDelete: 'cascade' }),
    proprietaire: integer('proprietaire', { mode: 'boolean' }).notNull().default(sql`0`),
    // JSON `{ groupes: string[]; cours: string[] }`, appliqué à la création du compte.
    octroi: text('octroi').notNull(),
    cree_par: text('cree_par').references(() => personne.id, { onDelete: 'cascade' }),
    cree_le: text('cree_le').notNull(),
    expire_le: text('expire_le').notNull(),
    utilise_le: text('utilise_le'),
  },
  (t) => [index('lien_personne').on(t.personne), index('lien_cree_par').on(t.cree_par)],
);

export const groupe = sqliteTable('groupe', {
  id: text('id').primaryKey(),
  nom: text('nom').notNull().unique(),
  cree_le: text('cree_le').notNull(),
});

export const membre = sqliteTable(
  'membre',
  {
    groupe: text('groupe')
      .notNull()
      .references(() => groupe.id, { onDelete: 'cascade' }),
    personne: text('personne')
      .notNull()
      .references(() => personne.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.groupe, t.personne] }),
    // La clé primaire commence par le groupe : elle ne sert pas à chercher par personne.
    index('membre_personne').on(t.personne),
  ],
);

// Le droit d'une personne ou d'un groupe sur un cours (ADR-0001). `cours` est l'identifiant du
// cours dans `cours.yaml` : ce n'est pas une clé étrangère, les cours ne sont pas en base.
export const autorisation = sqliteTable(
  'autorisation',
  {
    id: text('id').primaryKey(),
    cours: text('cours').notNull(),
    permission: text('permission', { enum: ['apprendre', 'modifier', 'verifier'] }).notNull(),
    personne: text('personne').references(() => personne.id, { onDelete: 'cascade' }),
    groupe: text('groupe').references(() => groupe.id, { onDelete: 'cascade' }),
    cree_le: text('cree_le').notNull(),
  },
  (t) => [
    // Exactement un sujet : une personne ou un groupe.
    check('autorisation_un_seul_sujet', sql`(${t.personne} IS NULL) <> (${t.groupe} IS NULL)`),
    // SQLite traite les NULL comme distincts dans un index unique : un seul index sur les quatre
    // colonnes laisserait passer les doublons. Un index partiel par sorte de sujet les attrape.
    uniqueIndex('autorisation_cours_permission_personne')
      .on(t.cours, t.permission, t.personne)
      .where(sql`${t.personne} IS NOT NULL`),
    uniqueIndex('autorisation_cours_permission_groupe')
      .on(t.cours, t.permission, t.groupe)
      .where(sql`${t.groupe} IS NOT NULL`),
    // Les droits d'une personne, et la cascade de sa suppression : les deux index du dessus commencent
    // par le cours.
    index('autorisation_personne').on(t.personne),
  ],
);

// Le journal de progression (ADR-0004, invariant 5) : on y ajoute des événements, on n'en modifie
// ni n'en supprime aucun (sauf la cascade de la suppression d'une personne). `personne` vient de la
// session et `recu_a` de l'horloge du serveur, jamais du message. `cours` est l'identifiant du
// cours dans `cours.yaml` : ce n'est pas une clé étrangère, les cours ne sont pas en base.
//
// `numero` est le curseur de lecture : 1 pour le premier événement d'une personne dans un cours,
// puis +1. Il est propre à (personne, cours), pour que l'écart entre deux curseurs ne compte que
// les événements de cette personne dans ce cours, jamais ceux des autres (invariant 1). `rang`,
// commun à toute la table, n'est qu'une clé interne : il ne sort jamais du serveur.
export const evenement = sqliteTable(
  'evenement',
  {
    rang: integer('rang').primaryKey({ autoIncrement: true }),
    // L'UUIDv7 créé sur l'appareil.
    id: text('id').notNull(),
    personne: text('personne')
      .notNull()
      .references(() => personne.id, { onDelete: 'cascade' }),
    cours: text('cours').notNull(),
    numero: integer('numero').notNull(),
    unite: text('unite').notNull(),
    type: text('type', {
      enum: [
        'reponse',
        'examen',
        'absence',
        'annulation',
        'objectif',
        'decalage',
        'etape',
        'rythme',
      ],
    }).notNull(),
    // Objet JSON, relu tel quel : `{ juste }` ou `{ points, questions, note, minutes, chapitres }`,
    // ou `{ libre, pause }` pour une absence, ou `{ reponse }`, l'`id` d'une réponse annulée,
    // ou `{ atteint }` pour un objectif, ou `{ decalages }` pour le programme (ADR-0022),
    // ou `{ depuis }` pour une étape ouverte, `{ minutes }` pour le temps prévu (ADR-0029).
    resultat: text('resultat').notNull(),
    // L'heure locale de l'appareil, avec son décalage.
    repondu_a: text('repondu_a').notNull(),
    appareil: text('appareil').notNull(),
    v: integer('v').notNull(),
    // ISO 8601 UTC.
    recu_a: text('recu_a').notNull(),
  },
  (t) => [
    // Un `id` déjà reçu de cette personne est ignoré : le premier fait foi.
    uniqueIndex('evenement_personne_id').on(t.personne, t.id),
    // La lecture d'un journal : les événements d'une personne pour un cours, depuis un numéro. Un
    // numéro n'est attribué qu'une fois.
    uniqueIndex('evenement_personne_cours_numero').on(t.personne, t.cours, t.numero),
  ],
);

// Le registre des suppressions (ADR-0007 §2, 1e-D3) : rien d'autre que l'identifiant et la date.
// Pas de clé étrangère : la personne n'existe plus.
export const suppression = sqliteTable('suppression', {
  personne: text('personne').primaryKey(),
  supprime_le: text('supprime_le').notNull(),
});

// Un signalement d'erreur de contenu (ADR-0016). Aucune personne ni aucun appareil : rien ne dit
// qui l'a envoyé. `id` est tiré au hasard par le téléphone pour ce seul signalement ; `recu_le` est
// le jour UTC, `AAAA-MM-JJ`, sans l'heure, qui se rapprocherait de celle du journal. La migration
// crée la table `WITHOUT ROWID` : l'ordre d'arrivée ne se lit pas non plus.
export const signalement = sqliteTable('signalement', {
  id: text('id').primaryKey(),
  cours: text('cours').notNull(),
  element: text('element').notNull(),
  motif: text('motif', { enum: MOTIFS }).notNull(),
  recu_le: text('recu_le').notNull(),
});

// Une correction d'une carte, faite dans l'application (ADR-0024) : un geste, qui se pose par-dessus le
// texte de git. Rien ne s'y efface : annulée ou reportée dans git, la ligne prend une date, une seule
// fois. `rang` donne l'ordre des corrections d'une même carte ; il ne sort jamais du serveur. Un compte
// supprimé se détache de ses corrections, dont le texte reste au cours.
export const correction = sqliteTable(
  'correction',
  {
    rang: integer('rang').primaryKey({ autoIncrement: true }),
    id: text('id').notNull().unique(),
    cours: text('cours').notNull(),
    // L'identifiant de la carte.
    element: text('element').notNull(),
    // JSON `{ champ, base, avant, apres }[]` : chaque champ changé (`src/domaine/corrections/`).
    champs: text('champs').notNull(),
    // `AAAA-MM-JJ` si l'auteur avait le droit de vérifier ce cours ; sinon, la carte est à relire.
    verifie_le: text('verifie_le'),
    auteur: text('auteur').references(() => personne.id, { onDelete: 'set null' }),
    cree_le: text('cree_le').notNull(),
    annulee_le: text('annulee_le'),
    annulee_par: text('annulee_par').references(() => personne.id, { onDelete: 'set null' }),
    // Le premier chargement où git portait ce texte.
    reportee_le: text('reportee_le'),
  },
  (t) => [
    index('correction_cours_element').on(t.cours, t.element),
    index('correction_auteur').on(t.auteur),
    index('correction_annulee_par').on(t.annulee_par),
  ],
);
