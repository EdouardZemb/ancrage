/*
 * L'export des données d'une personne (ADR-0007, 1e-D5) : ce que l'instance garde d'elle, en un
 * texte JSON que la route rend en pièce jointe. C'est le droit d'accès du RGPD et de la nLPD, avec
 * des exceptions voulues : les événements d'un cours que la personne ne voit plus restent en base mais
 * ne sont pas exportés (invariant 1), et ce que dit « Ne sortent jamais », plus bas. La notice le dit,
 * et renvoie au responsable pour le reste.
 *
 * Il y a le profil, les passkeys (clé publique comprise, en base64url), les sessions et les noms des
 * groupes ; puis, pour chaque cours **que la personne voit**, son titre, tous ses événements et les
 * corrections qu'elle y a faites.
 *
 * Invariants 1 et 2 : ce module ne décide d'aucun droit. L'appelant lui donne les cours visibles
 * (`coursVisiblesPour`, dans `acces/`), et rien d'un autre cours n'est lu ni écrit : ni son
 * identifiant, ni son titre, ni ses unités, même si des événements en restent en base.
 *
 * Ne sortent jamais : l'empreinte d'une session, les liens, le `rang` du journal (une clé interne,
 * commune à toute la table) et tout ce qui touche une autre personne. Les événements sont lus
 * page après page jusqu'au dernier : l'export est complet. Il s'écrit au fil de l'envoi, une page en mémoire à la fois : un long journal ne coûte
 * pas plus au serveur qu'un court.
 */
import type { Base } from '../base/base.js';
import type * as schema from '../base/schema.js';
import { creerDepotCorrections } from '../corrections/depot-corrections.js';
import { lignesDuJournal } from '../journal/depot-journal.js';
import type { Depot, Langue } from './depot.js';

export interface EvenementExporte {
  id: string;
  numero: number;
  unite: string;
  type:
    | 'reponse'
    | 'examen'
    | 'absence'
    | 'annulation'
    | 'objectif'
    | 'decalage'
    | 'etape'
    | 'rythme';
  /** Le JSON de l'événement, relu tel qu'il a été reçu. */
  resultat: unknown;
  /** L'heure locale de l'appareil, avec son décalage. */
  reponduA: string;
  appareil: string;
  v: number;
  /** ISO 8601 UTC, l'heure du serveur. */
  recuA: string;
}

export interface CorrectionExportee {
  /** L'identifiant de la carte. */
  carte: string;
  champs: { champ: string; avant: unknown; apres: unknown }[];
  creeLe: string;
  annuleeLe: string | null;
}

export interface ExportPersonne {
  format: 'ancrage-export';
  version: 1;
  /** ISO 8601 UTC. */
  exporteLe: string;
  personne: {
    id: string;
    nomAffiche: string;
    langue: Langue;
    proprietaire: boolean;
    creeLe: string;
  };
  passkeys: {
    id: string;
    appareil: string;
    transports: string[];
    /** La clé publique, en base64url. */
    clePublique: string;
    compteur: number;
    creeLe: string;
    utiliseLe: string | null;
  }[];
  /** Toutes celles que la base garde, expirées comprises tant que la purge ne les a pas ôtées. */
  sessions: {
    id: string;
    appareil: string;
    creeLe: string;
    utiliseLe: string;
    expireLe: string;
    /** La révision de l'application de cet appareil ; nulle si elle ne l'a pas dite. */
    revision: string | null;
  }[];
  /** Les noms des groupes dont la personne est membre. */
  groupes: string[];
  /** `corrections` : celles qu'elle a faites dans ce cours, si elle en a fait (ADR-0024). */
  cours: {
    id: string;
    titre: string;
    evenements: EvenementExporte[];
    corrections?: CorrectionExportee[];
  }[];
}

function versEvenement(ligne: typeof schema.evenement.$inferSelect): EvenementExporte {
  return {
    id: ligne.id,
    numero: ligne.numero,
    unite: ligne.unite,
    type: ligne.type,
    resultat: JSON.parse(ligne.resultat),
    reponduA: ligne.repondu_a,
    appareil: ligne.appareil,
    v: ligne.v,
    recuA: ligne.recu_a,
  };
}

/** Les événements lus, et gardés en mémoire, à la fois. */
export const PAGE_EXPORT = 500;

/** `valeur` en JSON indenté de deux espaces, comme à `retrait` espaces du bord. */
function json(valeur: unknown, retrait: number): string {
  // Un retour à la ligne dans une chaîne est échappé : ceux du texte ne sont que de la mise en page.
  return JSON.stringify(valeur, null, 2).replaceAll('\n', `\n${' '.repeat(retrait)}`);
}

/** Les événements de la personne dans ce cours, par numéro, une page à la fois. */
function* pagesDuJournal(
  base: Base,
  personne: string,
  cours: string,
): Generator<EvenementExporte[]> {
  let depuis = 0;
  for (;;) {
    const page = lignesDuJournal(base, personne, cours, depuis, PAGE_EXPORT).map(versEvenement);
    const dernier = page.at(-1);
    if (dernier === undefined) {
      return;
    }
    yield page;
    depuis = dernier.numero;
  }
}

/** Les corrections que la personne a faites dans ce cours, de la plus ancienne à la dernière. */
function correctionsDe(base: Base, personne: string, cours: string): CorrectionExportee[] {
  return creerDepotCorrections(base)
    .lire(cours)
    .filter(({ auteur }) => auteur === personne)
    .map(({ element, champs, creeLe, annuleeLe }) => ({
      carte: element,
      champs: champs.map(({ champ, avant, apres }) => ({ champ, avant, apres })),
      creeLe,
      annuleeLe,
    }));
}

/** Le texte de l'export, morceau par morceau : `entete`, puis chaque cours et ses événements. */
function* ecrire(
  base: Base,
  entete: Omit<ExportPersonne, 'cours'>,
  coursVisibles: readonly { id: string; titre: string }[],
): Generator<string> {
  yield `${JSON.stringify(entete, null, 2).slice(0, -'\n}'.length)},\n  "cours": [`;
  let avantLeCours = '\n    ';
  for (const { id, titre } of coursVisibles) {
    yield `${avantLeCours}${json({ id, titre }, 4).slice(0, -'\n    }'.length)},\n      "evenements": [`;
    let avantLEvenement = '\n        ';
    for (const page of pagesDuJournal(base, entete.personne.id, id)) {
      yield `${avantLEvenement}${page.map((e) => json(e, 8)).join(',\n        ')}`;
      avantLEvenement = ',\n        ';
    }
    yield avantLEvenement.startsWith(',') ? '\n      ]' : ']';
    const corrections = correctionsDe(base, entete.personne.id, id);
    if (corrections.length > 0) yield `,\n      "corrections": ${json(corrections, 6)}`;
    yield '\n    }';
    avantLeCours = ',\n    ';
  }
  yield avantLeCours.startsWith(',') ? '\n  ]\n}' : ']\n}';
}

/**
 * Les données de la personne, un texte JSON (`ExportPersonne`) par morceaux, ou `undefined` si elle
 * n'existe plus. `coursVisibles` est la liste des cours qu'elle peut lire, dans l'ordre où l'on veut
 * les rendre : il n'y a rien d'autre dans l'export, et aucun autre cours n'est lu.
 */
export function exporterPersonne(
  base: Base,
  depot: Depot,
  personne: string,
  coursVisibles: readonly { id: string; titre: string }[],
  instant: Date,
): Generator<string> | undefined {
  const profil = depot.personne(personne);
  if (profil === undefined) {
    return undefined;
  }

  const idsDesGroupes = new Set(depot.groupesDe(personne));
  const entete = {
    format: 'ancrage-export',
    version: 1,
    exporteLe: instant.toISOString(),
    personne: {
      id: profil.id,
      nomAffiche: profil.nomAffiche,
      langue: profil.langue,
      proprietaire: profil.proprietaire,
      creeLe: profil.creeLe,
    },
    passkeys: depot.passkeysDe(personne).map((passkey) => ({
      id: passkey.id,
      appareil: passkey.appareil,
      transports: passkey.transports,
      clePublique: Buffer.from(passkey.clePublique).toString('base64url'),
      compteur: passkey.compteur,
      creeLe: passkey.creeLe,
      utiliseLe: passkey.utiliseLe,
    })),
    // Sans `empreinte` : elle ne sert qu'à retrouver la session depuis son cookie.
    sessions: depot.sessionsDe(personne).map((session) => ({
      id: session.id,
      appareil: session.appareil,
      creeLe: session.creeLe,
      utiliseLe: session.utiliseLe,
      expireLe: session.expireLe,
      revision: session.revision,
    })),
    // `groupes()` est trié par nom.
    groupes: depot
      .groupes()
      .filter((groupe) => idsDesGroupes.has(groupe.id))
      .map((groupe) => groupe.nom),
  } as const;
  return ecrire(base, entete, coursVisibles);
}
