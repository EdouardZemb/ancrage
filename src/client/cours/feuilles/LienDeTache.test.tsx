// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { afterEach, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import { contexteAppDeTest } from '../../contexte.fixture.js';
import { ContexteApp } from '../../contexte.js';
import { contexteDeTest } from '../contexte-cours.fixture.js';
import { ContexteDuCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { ErgebnisDeFeuille } from './ErgebnisDeFeuille.js';
import { LienDeTache } from './LienDeTache.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const LIEN = { texte: 'Rezept ansehen', adresse: 'https://example.org/rezept' };

function afficher(
  enfant: ComponentChild,
  {
    horsLigne = false,
    cours = coursServiDeTest(),
  }: { horsLigne?: boolean; cours?: CoursServi } = {},
) {
  return render(
    <ContexteApp.Provider value={contexteAppDeTest({ langue: 'de', horsLigne })}>
      <ContexteDuCours.Provider value={contexteDeTest({ cours })}>
        {enfant}
      </ContexteDuCours.Provider>
    </ContexteApp.Provider>,
  );
}

it('le_lien_dit_son_site_et_s_ouvre_hors_de_l_application', () => {
  const { container } = afficher(<LienDeTache lien={LIEN} />);
  const lien = screen.getByRole('link', { name: 'Rezept ansehen example.org' });
  expect(lien.getAttribute('href')).toBe(LIEN.adresse);
  expect(lien.getAttribute('target')).toBe('_blank');
  expect(lien.getAttribute('rel')).toBe('noopener noreferrer');
  expect(screen.queryByText(t.feuilles_lien_hors_ligne)).toBeNull();
  // Rien qui partirait vers le site avant le geste.
  expect(container.querySelector('img, iframe, video, audio, link')).toBeNull();
});

it('hors_ligne_il_dit_qu_il_demande_une_connexion', () => {
  afficher(<LienDeTache lien={LIEN} />, { horsLigne: true });
  const note = screen.getByText(t.feuilles_lien_hors_ligne);
  expect(screen.getByRole('link').getAttribute('aria-describedby')).toBe(note.id);
});

it.each([
  undefined,
  null,
  'https://example.org',
  { texte: 'Rezept', adresse: 'javascript:alert(1)' },
  { texte: 'Rezept', adresse: 'http://example.org' },
  { texte: 3, adresse: 'https://example.org' },
])('un_lien_servi_mal_forme_ne_s_affiche_pas : %j', (lien) => {
  const { container } = afficher(<LienDeTache lien={lien as typeof LIEN} />);
  expect(container.childElementCount).toBe(0);
});

it('la_correction_montre_le_lien_de_sa_tache_seule', () => {
  const cours = coursServiDeTest();
  const feuille = cours.modules.find((module) => module.type === 'feuille');
  if (feuille === undefined) throw new Error('pas de feuille');
  feuille.parties[0].taches[0].lien = LIEN;
  const { container } = afficher(<ErgebnisDeFeuille feuille={feuille} retour={vi.fn()} />, {
    cours,
  });
  const liens = screen.getAllByRole('link');
  expect(liens).toHaveLength(1);
  expect(container.querySelector('.tache')?.contains(liens[0])).toBe(true);
});
