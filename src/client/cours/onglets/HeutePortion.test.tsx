// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { formater, type LangueDuCours, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer } from './onglets.fixture.js';
import { Progression } from './Progression.js';

/*
 * La portion du jour et ce qui vient, à l'écran (M20). Le cours de test a 25 unités de carte : les
 * `vues` premières ont été répondues justes, cinq par jour, du 1er au 5 octobre. Le 17, toutes sont
 * dues, et l'habitude (cinq par jour) donne la portion la plus petite, vingt. Données factices,
 * écrites à la main (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;

/** L'étape en cours s'ouvre le 14 octobre, la suivante le 21. */
const PLANNING = {
  etapes: [
    { titre: 'Woche 1', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_2] },
    { titre: 'Woche 2', seance: '2026-10-21', genre: 'cours', modules: [CHAPITRE_1] },
  ],
};

function contexteDe(vues: number, champs: Record<string, unknown> = {}): ContexteCours {
  const cours = { ...coursServiDeTest(), ...champs } as CoursServi;
  const { unites } = contexteDeTest({ cours }).cours;
  const evenements: Evenement[] = unites
    .slice(0, vues)
    .map(({ id }, i) => reponseDeTest(i, id, true, `2026-10-0${1 + Math.floor(i / 5)}`));
  const contexte = contexteDeTest({ cours, evenements });
  contexte.hasard = () => 0;
  const { cartes } = contexte.preferences;
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { ...cartes, chapitre: 'tous', saisie: false },
  };
  return contexte;
}

function repondreJuste(fois: number, textes = t) {
  for (let i = 0; i < fois; i++) {
    cliquer(textes.cartes_retourner);
    cliquer(textes.cartes_su);
  }
}

const page = () => document.body.textContent ?? '';
const compte = (dues: number, neues: number) => formater(t.heute_compte, { dues, neues });

it('sans_retard_rien_ne_change', () => {
  rendreDansLeCours(<Heute />, contexteDe(20));
  expect(page()).toContain(compte(20, 0));
  expect(page()).not.toContain('angestaut');
});

it('le_retard_ne_donne_qu_une_portion_sans_carte_neuve_et_le_dit', () => {
  rendreDansLeCours(<Heute />, contexteDe(23));
  expect(page()).toContain(compte(20, 0));
  expect(page()).toContain(
    'Es hat sich etwas angestaut. Heute reicht diese Portion, der Rest (3) kommt später. ' +
      'Morgen ist voraussichtlich alles aufgeholt. Bis dahin kommen keine neuen Karten.',
  );
});

it('la_portion_faite_la_journee_est_finie_et_continuer_reste_possible', () => {
  rendreDansUnCoursVivant(<Heute />, contexteDe(23));
  repondreJuste(1);
  // L'annonce ne se lit qu'avant la première réponse.
  expect(page()).not.toContain('angestaut');
  repondreJuste(19);

  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(page()).toContain('Der Rest (3) kommt in den nächsten Tagen.');
  expect(screen.queryByRole('button', { name: t.heute_encore })).toBeNull();
  // Demain : le reste, et ce que les réponses du jour y ont mis (aucune).
  expect(page()).toContain(formater(t.vient_demain, { dues: 3, neues: 2 }));

  cliquer(t.heute_portion_weiter);
  expect(page()).toContain(compte(3, 0));
  repondreJuste(3);
  expect(screen.getByText(t.heute_fertig)).toBeTruthy();
});

it('la_portion_faite_ailleurs_l_ecran_le_dit_et_propose_de_continuer', () => {
  const contexte = contexteDe(23);
  // Les vingt premières, répondues aujourd'hui dans un autre onglet.
  const duJour = contexte.evenements
    .slice(0, 20)
    .map(({ unite }, i) => reponseDeTest(500 + i, unite, true, contexte.aujourdhui));
  const { cours } = contexte;
  const apres = contexteDeTest({
    cours: coursServiDeTest(),
    evenements: [...contexte.evenements, ...duJour],
  });
  rendreDansLeCours(<Heute />, { ...apres, cours });
  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(screen.queryByText(t.heute_rien)).toBeNull();
  cliquer(t.heute_portion_weiter);
  expect(page()).toContain(compte(3, 0));
});

it('arretee_la_seance_laisse_son_reste_a_demain', () => {
  rendreDansUnCoursVivant(<Heute />, contexteDe(23));
  repondreJuste(15);
  cliquer(t.heute_arreter);
  expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
  expect(screen.queryByText(t.heute_portion_fertig)).toBeNull();
  expect(page()).toContain(formater(t.vient_demain, { dues: 8, neues: 2 }));
});

it('un_rebelle_manque_aujourd_hui_revient_demain', () => {
  const servi = coursServiDeTest();
  const cours = {
    ...servi,
    rebelles: { fautes: 2 },
    leitner: { ...servi.leitner, nouvellesParSeance: 0 },
  };
  const evenements = [
    reponseDeTest(1, 'c1000001', true, '2026-10-09'),
    reponseDeTest(2, 'c1000001', false, '2026-10-10'),
    reponseDeTest(3, 'c1000001', false, '2026-10-11'),
  ];
  const contexte = contexteDeTest({ cours, evenements });
  rendreDansUnCoursVivant(<Heute />, contexte);
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  // Écarté pour aujourd'hui (T2-D3), il reste dû : demain le compte.
  const demain = formater(t.vient_demain, { dues: 1, neues: 0 });
  expect(page()).toContain(demain);
  cleanup();

  const apres = [...evenements, reponseDeTest(4, 'c1000001', false, contexte.aujourdhui)];
  rendreDansLeCours(<Progression />, contexteDeTest({ cours, evenements: apres }));
  expect(page()).toContain(demain);
  expect(page()).toContain('Heute insgesamt fällig: 0.');
});

it('l_effort_de_l_etape_en_cours_et_ce_que_heute_n_en_donne_pas', () => {
  // Le chapitre 2 a dix unités, aucune vue : quatre jours jusqu'au 21, trois par jour.
  const planning = { planning: PLANNING };
  const vue = rendreDansLeCours(<Progression />, contexteDe(5, planning));
  expect(page()).toContain(
    'Mit 3 neuen Karten pro Tag hast du «Woche 1» vor dem 21.10.2026 ganz gesehen. Noch nicht gesehen: 10.',
  );
  expect(page()).not.toContain('bringt höchstens');
  vue.unmount();

  const lent = { ...planning, leitner: { ...coursServiDeTest().leitner, nouvellesParSeance: 2 } };
  rendreDansLeCours(<Progression />, contexteDe(5, lent));
  expect(page()).toContain(
    '«Heute» bringt höchstens 2 pro Tag, mehr findest du in «Karteikarten».',
  );
});

it('pendant_un_rattrapage_l_ecran_n_invite_pas_a_prendre_plus_de_cartes_neuves', () => {
  const champs = {
    planning: { etapes: [{ ...PLANNING.etapes[0], modules: [CHAPITRE_1, CHAPITRE_2] }] },
    leitner: { ...coursServiDeTest().leitner, nouvellesParSeance: 0 },
  };
  rendreDansLeCours(<Progression />, contexteDe(23, champs));
  expect(page()).toContain('Mit 1 neuen Karte pro Tag hast du «Woche 1»');
  expect(page()).not.toContain('bringt höchstens');
});

it('l_effort_l_etape_toute_vue', () => {
  rendreDansLeCours(<Progression />, contexteDe(25, { planning: PLANNING }));
  expect(page()).toContain('Du hast alle Karten von «Woche 1» gesehen.');
});

it('fortschritt_le_retard_entier_et_les_sept_jours_sans_planning', () => {
  rendreDansLeCours(<Progression />, contexteDe(23));
  expect(page()).toContain('Heute insgesamt fällig: 23.');
  const jours = Array.from(
    document.querySelectorAll('.semaine li .hors-ecran'),
    (j) => j.textContent,
  );
  expect(jours).toHaveLength(7);
  expect(jours[0]).toBe('18.10.2026: 3 zum Wiederholen, 2 neu');
  expect(jours[6]).toBe('24.10.2026: 0 zum Wiederholen, 0 neu');
  expect(page()).toContain(t.vient_bouge);
  expect(page()).not.toContain('pro Tag');
  // Trop peu de réponses pour connaître le rythme : pas de minutes.
  expect(page()).not.toContain('Min.');
});

it('les_minutes_viennent_du_rythme_de_la_personne', () => {
  const contexte = contexteDe(0);
  // Cinquante éléments hier, un toutes les vingt secondes : 19,6 s par élément.
  const hier = Array.from({ length: 50 }, (_, i) =>
    reponseDeTest(i * 20, `zz${String(i).padStart(6, '0')}`, true, '2026-10-16'),
  );
  const { cours } = contexte;
  rendreDansLeCours(<Progression />, { ...contexteDeTest({ evenements: hier }), cours });
  expect(page()).toContain('Morgen: etwa 0 zum Wiederholen und 15 neu. Das dauert etwa 5 Min.');
});

it.each<LangueDuCours>(['de', 'fr'])('dans_la_langue_du_cours_%s', (langue) => {
  const contexte = contexteDe(23, { langue });
  rendreDansUnCoursVivant(<Heute />, contexte);
  const textes = TEXTES_COURS[langue];
  expect(page()).toContain(formater(textes.heute_portion, { n: 3 }));
  repondreJuste(20, textes);
  expect(screen.getByText(textes.heute_portion_fertig)).toBeTruthy();
  expect(screen.getByRole('heading', { name: textes.vient_titre })).toBeTruthy();
});
