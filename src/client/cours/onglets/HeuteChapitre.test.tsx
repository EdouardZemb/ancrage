// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { type SensChoisi, unitesDuChoix } from '../../../domaine/seances/cartes.js';
import {
  AUJOURDHUI_DE_TEST,
  contexteDeTest,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, progression } from './onglets.fixture.js';

/*
 * Le chapitre choisi dans Karteikarten n'a plus de carte neuve, dans un cours sans planning. Le cours
 * de test a quinze unités au chapitre 1 et dix au chapitre 2. Données factices, écrites à la main
 * (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;

/** Toutes ces unités, sauf les `sauf` dernières, sues aujourd'hui : rien n'est dû. */
function apres(options: {
  vus: (string | 'tous')[];
  sauf?: number;
  chapitre?: string;
  sens?: SensChoisi;
  parJour?: number;
}): ContexteCours {
  const { vus, sauf = 0, chapitre = CHAPITRE_1, sens = 'mix', parJour = 20 } = options;
  const servi = coursServiDeTest();
  const cours = { ...servi, leitner: { ...servi.leitner, nouvellesParSeance: parJour } };
  const unites = vus.flatMap((id) => unitesDuChoix(contexteDeTest({ cours }).cours, id, sens));
  const evenements = unites
    .slice(0, unites.length - sauf)
    .map(({ id }, n) => reponseDeTest(n, id, true, AUJOURDHUI_DE_TEST));
  const contexte = contexteDeTest({ cours, evenements });
  const { preferences } = contexte;
  contexte.preferences = {
    ...preferences,
    cartes: { ...preferences.cartes, chapitre, sens, saisie: false },
  };
  return contexte;
}

function phrase({ cours }: ContexteCours, fini: string, suivant: string): string {
  const titre = (id: string) => cours.chapitres.find((c) => c.id === id)?.titre ?? '';
  return formater(t.heute_chapitre_fini, { fini: titre(fini), suivant: titre(suivant) });
}

const continuer = () => screen.queryByRole('button', { name: t.heute_chapitre_suivant });

it('le_chapitre_choisi_fini_heute_le_dit_et_passe_au_suivant_d_un_geste', () => {
  const contexte = apres({ vus: [CHAPITRE_1] });
  rendreDansUnCoursVivant(<Heute />, contexte);
  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  expect(screen.getByText(phrase(contexte, CHAPITRE_1, CHAPITRE_2))).toBeTruthy();
  expect(document.querySelectorAll('.done button.primary')).toHaveLength(1);

  cliquer(t.heute_chapitre_suivant);

  // Vingt par jour, quinze découvertes : cinq du chapitre 2, et le choix de Karteikarten a suivi.
  expect(progression()).toContain(formater(t.heute_compte, { dues: 0, neues: 5 }));
  expect(contexte.changerPreferences).toHaveBeenCalledWith({
    ...contexte.preferences,
    cartes: { ...contexte.preferences.cartes, chapitre: CHAPITRE_2 },
  });
});

it('la_derniere_carte_du_chapitre_faite_la_fin_de_seance_offre_le_suivant', () => {
  const contexte = apres({ vus: [CHAPITRE_1], sauf: 1 });
  rendreDansUnCoursVivant(<Heute />, contexte);
  expect(continuer()).toBeNull();
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);

  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  expect(screen.getByText(phrase(contexte, CHAPITRE_1, CHAPITRE_2))).toBeTruthy();
  expect(screen.queryByText(t.heute_fertig)).toBeNull();
  cliquer(t.heute_chapitre_suivant);

  expect(progression()).toContain(formater(t.heute_compte, { dues: 0, neues: 5 }));
});

it('le_dernier_chapitre_fini_reprend_au_premier_qui_a_des_cartes_neuves', () => {
  const contexte = apres({ vus: [CHAPITRE_2], chapitre: CHAPITRE_2 });
  rendreDansUnCoursVivant(<Heute />, contexte);
  expect(screen.getByText(phrase(contexte, CHAPITRE_2, CHAPITRE_1))).toBeTruthy();
});

it('le_chapitre_suivant_se_cherche_au_sens_choisi', () => {
  // Seules les cartes directes sont vues : au sens direct, plus rien n'est à découvrir.
  rendreDansUnCoursVivant(<Heute />, apres({ vus: [CHAPITRE_1, CHAPITRE_2], sens: 'direct' }));
  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  expect(continuer()).toBeNull();
});

it('rien_ne_se_propose_quand_le_jour_n_admet_plus_de_carte_neuve', () => {
  rendreDansUnCoursVivant(<Heute />, apres({ vus: [CHAPITRE_1], parJour: 15 }));
  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  expect(continuer()).toBeNull();
});

it('rien_ne_se_propose_quand_tous_les_chapitres_sont_choisis_et_vus', () => {
  rendreDansUnCoursVivant(<Heute />, apres({ vus: ['tous'], chapitre: 'tous', parJour: 99 }));
  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  expect(continuer()).toBeNull();
});
