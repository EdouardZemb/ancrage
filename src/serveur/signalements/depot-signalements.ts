/*
 * Le dépôt des signalements (ADR-0016). Il ne reçoit aucune personne, et n'a donc rien à en garder :
 * qui peut signaler est décidé avant lui par `acces/` (classement `cours`), et la forme d'un
 * signalement par `schemaSignalement`.
 */
import { and, asc, count, eq } from 'drizzle-orm';
import type { Motif, Signalement } from '../../domaine/signalements.js';
import type { Base } from '../base/base.js';
import * as schema from '../base/schema.js';

/** Le jour UTC d'un instant, `AAAA-MM-JJ` : tout ce que la base garde du moment. */
export function jourDuServeur(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

/** Le nombre de signalements d'un élément pour un motif. */
export interface CompteDeMotif {
  cours: string;
  element: string;
  motif: Motif;
  nombre: number;
}

export interface DepotSignalements {
  /** Range un signalement ; un `id` déjà reçu est ignoré. */
  ajouter(cours: string, signalement: Signalement, instant: Date): void;
  /** Les comptes par cours, élément et motif. */
  compter(): CompteDeMotif[];
  /** Efface les signalements d'un élément, et rend leur nombre. */
  effacer(cours: string, element: string): number;
}

export function creerDepotSignalements({ db }: Base): DepotSignalements {
  const { signalement } = schema;
  return {
    ajouter(cours, { id, element, motif }, instant) {
      db.insert(signalement)
        .values({ id, cours, element, motif, recu_le: jourDuServeur(instant) })
        .onConflictDoNothing()
        .run();
    },

    compter() {
      const { cours, element, motif } = signalement;
      return db
        .select({ cours, element, motif, nombre: count() })
        .from(signalement)
        .groupBy(cours, element, motif)
        .orderBy(asc(cours), asc(element), asc(motif))
        .all();
    },

    effacer(cours, element) {
      return db
        .delete(signalement)
        .where(and(eq(signalement.cours, cours), eq(signalement.element, element)))
        .run().changes;
    },
  };
}
