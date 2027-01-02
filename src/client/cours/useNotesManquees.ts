/*
 * Les notes manquées d'une carte tirée, pour l'écran d'un cours (MU2-D4) : lues et gardées dans la base
 * locale, sous la personne et le cours. Un appareil qui ne se lit pas ne pèse rien, et ne garde rien.
 */
import { useMemo } from 'preact/hooks';
import { baseDeLaPage } from '../stockage/base-de-la-page.js';
import { garderLesNotesManquees, notesManquees } from '../stockage/notes-manquees-locales.js';
import type { ContexteCours } from './contexte-cours.js';

export function useNotesManquees(personne: string, cours: string): ContexteCours['notesManquees'] {
  return useMemo(
    () => ({
      lire: async (carte) => {
        try {
          return await notesManquees(await baseDeLaPage(), personne, cours, carte);
        } catch {
          return [];
        }
      },
      garder: async (carte, notes) => {
        try {
          await garderLesNotesManquees(await baseDeLaPage(), personne, cours, carte, notes);
        } catch {
          // La série suivante tirera sans poids.
        }
      },
    }),
    [personne, cours],
  );
}
