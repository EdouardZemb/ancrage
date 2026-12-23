import path from 'node:path';
import { expect, it } from 'vitest';
import { installerBasesDeTest } from './base.fixture.js';
import { appliquerMigrations } from './base.js';

let dossier: string;

const ouvrir = installerBasesDeTest((nouveau) => {
  dossier = nouveau;
});

it('le_signalement_ne_dit_ni_la_personne_ni_l_ordre_d_arrivee', () => {
  const base = ouvrir(path.join(dossier, 'x.sqlite'));
  appliquerMigrations(base);

  expect(base.sqlite.pragma("foreign_key_list('signalement')")).toStrictEqual([]);
  expect(
    (base.sqlite.pragma("table_info('signalement')") as { name: string }[]).map((c) => c.name),
  ).toEqual(['id', 'cours', 'element', 'motif', 'recu_le']);
  // Sans `rowid`, l'ordre des lignes est celui des identifiants tirés au hasard.
  expect(() => base.sqlite.prepare('select rowid from signalement')).toThrow(/no such column/);
});
