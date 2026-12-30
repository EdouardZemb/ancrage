import path from 'node:path';
import { expect, it } from 'vitest';
import { installerBasesDeTest } from './base.fixture.js';
import { appliquerMigrations } from './base.js';
import { tablesDe } from './schema.fixture.js';

let dossier: string;

const ouvrir = installerBasesDeTest((nouveau) => {
  dossier = nouveau;
});

it('chaque_colonne_qui_nomme_une_personne_a_un_index_qui_commence_par_elle', () => {
  // La suppression d'un compte parcourt ces tables en cascade : sans index, chacune se lit en entier.
  // Un index partiel ne sert pas à la cascade, qui ne porte pas sa condition.
  const base = ouvrir(path.join(dossier, 'x.sqlite'));
  appliquerMigrations(base);
  const lire = <T>(demande: string): T[] => base.sqlite.pragma(demande) as T[];

  const colonnes = tablesDe(base.sqlite).flatMap((table) =>
    lire<{ table: string; from: string }>(`foreign_key_list('${table}')`)
      .filter((cle) => cle.table === 'personne')
      .map((cle) => ({ table, colonne: cle.from })),
  );
  const sansIndex = colonnes.filter(
    ({ table, colonne }) =>
      !lire<{ name: string; partial: number }>(`index_list('${table}')`).some(
        ({ name, partial }) =>
          partial === 0 && lire<{ name: string }>(`index_info('${name}')`)[0]?.name === colonne,
      ),
  );

  // Le garde ne joue pas dans le vide.
  expect(colonnes).toContainEqual({ table: 'lien', colonne: 'cree_par' });
  expect(sansIndex).toEqual([]);
});
