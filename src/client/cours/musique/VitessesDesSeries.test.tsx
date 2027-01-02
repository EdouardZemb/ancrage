// @vitest-environment happy-dom
/* Les vitesses des séries dans la vue d'ensemble (MU2-D9). Données inventées. */
import { cleanup, screen, waitFor } from '@testing-library/preact';
import { useRef } from 'preact/hooks';
import { afterEach, expect, it } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import { reponseDeTest, serieDeTest } from '../../../domaine/evenements.fixture.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { contexteDeTest, rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import { useCours } from '../contexte-cours.js';
import { Apercu } from '../onglets/Apercu.js';
import { cliquer } from '../onglets/onglets.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const TIRAGE = { portee: 'sol', de: 'C', a: 'G', secondes: 30, seuil: 20 } as const;
const A = '2026-10-16T12:00:00.000+02:00';

/** Le cours de test, dont « Herz » et « Leber » sont des cartes tirées. */
function coursATirages(): CoursServi {
  const servi = coursServiDeTest();
  return {
    ...servi,
    modules: servi.modules.map((module) =>
      module.type === 'cartes'
        ? {
            ...module,
            cartes: module.cartes.map((carte) =>
              ['c1000001', 'c1000002'].includes(carte.id)
                ? { ...carte, musique: { tirage: TIRAGE } }
                : carte,
            ),
          }
        : module,
    ),
  } as CoursServi;
}

const ligneDe = (terme: string) =>
  screen.getByText(terme, { selector: '.vitesses b' }).parentElement;

it('la_vue_d_ensemble_dit_la_derniere_vitesse_et_la_meilleure_de_chaque_carte_tiree_repondue', () => {
  const evenements: Evenement[] = [
    serieDeTest(1, 'c1000001', false, 12, A),
    serieDeTest(2, 'c1000001', true, 40, A),
    serieDeTest(3, 'c1000001', true, 31, A),
    reponseDeTest(4, 'c1000003', true, A),
  ];
  rendreDansUnCoursVivant(<Apercu />, contexteDeTest({ cours: coursATirages(), evenements }));
  expect(screen.getByRole('heading', { name: t.apercu_vitesses })).toBeTruthy();
  expect(ligneDe('Herz')?.textContent).toBe('Herz zuletzt 31 pro Minute · Bestwert 40');
  // « Leber », tirée mais jamais répondue, et « Niere », répondue mais pas tirée, n'y sont pas.
  expect(document.querySelectorAll('.vitesses li')).toHaveLength(1);
});

it('sans_serie_repondue_la_vue_d_ensemble_ne_dit_rien', () => {
  rendreDansUnCoursVivant(<Apercu />, contexteDeTest({ cours: coursATirages() }));
  expect(screen.queryByRole('heading', { name: t.apercu_vitesses })).toBeNull();
});

it('une_serie_annulee_ne_compte_plus', async () => {
  function Serie() {
    const { enregistrer, annuler } = useCours();
    const rangee = useRef<Promise<boolean> | undefined>(undefined);
    return (
      <>
        <button
          type="button"
          onClick={() => {
            rangee.current = enregistrer('c1000001', true, 'choix', undefined, 55);
          }}
        >
          série
        </button>
        <button type="button" onClick={() => rangee.current && void annuler(rangee.current)}>
          annuler
        </button>
      </>
    );
  }
  const evenements: Evenement[] = [serieDeTest(1, 'c1000001', true, 40, A)];
  rendreDansUnCoursVivant(
    <>
      <Serie />
      <Apercu />
    </>,
    contexteDeTest({ cours: coursATirages(), evenements }),
  );
  cliquer('série');
  expect(ligneDe('Herz')?.textContent).toBe('Herz zuletzt 55 pro Minute · Bestwert 55');
  cliquer('annuler');
  await waitFor(() =>
    expect(ligneDe('Herz')?.textContent).toBe('Herz zuletzt 40 pro Minute · Bestwert 40'),
  );
});
