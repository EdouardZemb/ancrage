// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tache } from '../../../domaine/contenu/modele.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { TacheOuverte } from './TacheOuverte.js';

const t = TEXTES_COURS.de;

afterEach(cleanup);

/* Données factices, écrites à la main (invariant 7). */

const tache: Extract<Tache, { genre: 'ouverte' }> = {
  id: 'fa000061',
  genre: 'ouverte',
  consigne: 'Beantworten Sie die Fragen.',
  questions: [
    { id: 'fb000061', question: 'Was filtert die Milz?', reponse: 'Das Blut', statut: 'source' },
    {
      id: 'fb000062',
      question: 'Was ist die Aorta?',
      reponse: 'Der Backofen',
      statut: 'source',
    },
  ],
};

const bouton = (nom: string, rang = 0) => screen.getAllByRole('button', { name: nom })[rang];

describe('TacheOuverte', () => {
  it('ouverte_gewusst_enregistre_juste', () => {
    const onRepondu = vi.fn();
    rendreDansLeCours(<TacheOuverte tache={tache} onRepondu={onRepondu} />, contexteDeTest());
    expect(screen.queryByText('Das Blut')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Gewusst' })).toBeNull();

    fireEvent.click(bouton('Antwort zeigen'));
    expect(screen.getByText('Das Blut')).toBeTruthy();
    fireEvent.click(bouton('Gewusst'));
    // Une question jugée est rendue aussitôt (R17).
    expect(onRepondu).toHaveBeenCalledExactlyOnceWith([
      { id: 'fb000061', juste: true, mode: 'montree' },
    ]);

    fireEvent.click(bouton('Antwort zeigen'));
    expect(screen.getByText('Der Backofen')).toBeTruthy();
    fireEvent.click(bouton('Nicht gewusst'));

    expect(onRepondu.mock.calls).toEqual([
      [[{ id: 'fb000061', juste: true, mode: 'montree' }]],
      [[{ id: 'fb000062', juste: false, mode: 'montree' }]],
    ]);
    expect(screen.queryByRole('button', { name: 'Gewusst' })).toBeNull();
  });
  it('la_saisie_gardee_parait_au_dessus_de_la_reponse_et_part_au_jugement', () => {
    // La question remplie avant la correction (F4-C3, F4-E11) : sa saisie est gardée jusqu'ici.
    const contexte = contexteDeTest({
      saisies: new Map([
        [
          'fe000061',
          {
            rendue: true,
            elements: {
              fb000061: { valeur: 'Den Saft', saisiA: '2026-10-16T09:00:00.000+02:00' },
            },
          },
        ],
      ]),
    });
    rendreDansLeCours(<TacheOuverte tache={tache} onRepondu={vi.fn()} />, contexte);

    const [premiere, seconde] = screen
      .getAllByText(/Was (filtert|ist)/)
      .map((q) => q.parentElement);
    expect(premiere?.textContent).toContain(t.feuilles_antwort_vor_der_korrektur);
    expect(premiere?.textContent).toContain('Den Saft');
    // Sans saisie, rien ne change.
    expect(seconde?.textContent).not.toContain(t.feuilles_antwort_vor_der_korrektur);

    fireEvent.click(bouton('Antwort zeigen'));
    const texte = premiere?.textContent ?? '';
    expect(texte.indexOf('Den Saft')).toBeLessThan(texte.indexOf('Das Blut'));
    expect(contexte.saisies.retirer).not.toHaveBeenCalled();
    fireEvent.click(bouton('Gewusst'));
    expect(contexte.saisies.retirer).toHaveBeenCalledExactlyOnceWith('fe000061', 'fb000061');

    fireEvent.click(bouton('Antwort zeigen'));
    fireEvent.click(bouton('Nicht gewusst'));
    expect(contexte.saisies.retirer).toHaveBeenCalledTimes(1);
  });
});
