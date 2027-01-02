// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import {
  contexteDeTest,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';

/*
 * Une phrase à trou répondue dans sa fiche revient dans « Heute », dans un cours de langue (LG5-D12).
 * Données factices, écrites à la main (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;
const PHRASE = 'Die Vorsilbe ___ bedeutet schnell.';

function rendre(langueApprise?: string) {
  const servi = {
    ...coursServiDeTest(),
    ...(langueApprise === undefined ? {} : { langueApprise }),
  } as CoursServi;
  const evenements = [reponseDeTest(1, 'fb000011', true, '2026-10-10')];
  rendreDansUnCoursVivant(<Heute />, contexteDeTest({ cours: servi, evenements }));
}

it('elle_revient_et_se_juge_comme_dans_sa_fiche', () => {
  rendre('en');
  expect(screen.getByText(PHRASE)).toBeTruthy();
  // Le tiret compte peu dans une fiche : la consigne de la graphie exacte ne vaut pas pour elle.
  expect(screen.queryByText(t.exercices_hinweis)).toBeNull();
  const champ = screen.getByRole('textbox');
  fireEvent.input(champ, { target: { value: 'tachy' } });
  fireEvent.submit(champ.closest('form') as HTMLFormElement);
  expect(screen.getByText(t.verdict_juste)).toBeTruthy();
});

it('elle_ne_revient_pas_dans_un_autre_cours', () => {
  rendre();
  expect(screen.queryByText(PHRASE)).toBeNull();
  expect(document.body.textContent).toContain(formater(t.heute_compte, { dues: 0, neues: 15 }));
});
