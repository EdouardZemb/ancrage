/*
 * Le dépôt des corrections (ADR-0024). Il range et relit ; ce qu'une correction montre se décide dans
 * `src/domaine/corrections/`, et qui peut corriger, avant lui, dans `acces/`. Rien ne s'y supprime.
 */
import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { ChampCorrige, Correction } from '../../domaine/corrections/superposition.js';
import type { Base } from '../base/base.js';
import * as schema from '../base/schema.js';

export interface CorrectionRangee extends Correction {
  cours: string;
  /** Nul si le compte n'existe plus. */
  auteur: string | null;
  creeLe: string;
  annuleeLe: string | null;
  reporteeLe: string | null;
}

export interface NouvelleCorrection {
  cours: string;
  element: string;
  champs: readonly ChampCorrige[];
  verifieLe: string | null;
  auteur: string;
}

export interface DepotCorrections {
  ajouter(nouvelle: NouvelleCorrection, instant: Date): string;
  /** Toutes, ou celles d'un cours, de la plus ancienne à la dernière. */
  lire(cours?: string): CorrectionRangee[];
  /** Annule celles qui ne sont ni annulées ni reportées. */
  annuler(ids: readonly string[], par: string, instant: Date): void;
  /** Note que git les porte. */
  reporter(ids: readonly string[], instant: Date): void;
}

function versCorrection(ligne: typeof schema.correction.$inferSelect): CorrectionRangee {
  return {
    id: ligne.id,
    cours: ligne.cours,
    element: ligne.element,
    champs: JSON.parse(ligne.champs) as ChampCorrige[],
    verifieLe: ligne.verifie_le,
    auteur: ligne.auteur,
    creeLe: ligne.cree_le,
    annuleeLe: ligne.annulee_le,
    reporteeLe: ligne.reportee_le,
    annulee: ligne.annulee_le !== null,
    reportee: ligne.reportee_le !== null,
  };
}

export function creerDepotCorrections({ db }: Base): DepotCorrections {
  const { correction } = schema;
  /** Parmi ces corrections, celles qui vivent encore : une date de fin ne s'écrit qu'une fois. */
  const vivantes = (ids: readonly string[]) =>
    and(
      inArray(correction.id, [...ids]),
      isNull(correction.annulee_le),
      isNull(correction.reportee_le),
    );
  return {
    ajouter({ cours, element, champs, verifieLe, auteur }, instant) {
      const id = randomUUID();
      db.insert(correction)
        .values({
          id,
          cours,
          element,
          champs: JSON.stringify(champs),
          verifie_le: verifieLe,
          auteur,
          cree_le: instant.toISOString(),
        })
        .run();
      return id;
    },

    lire(cours) {
      return db
        .select()
        .from(correction)
        .where(cours === undefined ? undefined : eq(correction.cours, cours))
        .orderBy(asc(correction.rang))
        .all()
        .map(versCorrection);
    },

    annuler(ids, par, instant) {
      db.update(correction)
        .set({ annulee_le: instant.toISOString(), annulee_par: par })
        .where(vivantes(ids))
        .run();
    },

    reporter(ids, instant) {
      db.update(correction).set({ reportee_le: instant.toISOString() }).where(vivantes(ids)).run();
    },
  };
}
