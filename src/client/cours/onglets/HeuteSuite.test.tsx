// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { idsDeFeuille } from '../../../domaine/contenu/feuille.js';
import {
  CHAPITRE_1,
  coursAvecFicheAVenirDeTest,
  coursServiDeTest,
  ficheAVenirDeTest,
} from '../../../domaine/cours/cours.fixture.js';
import {
  FICHES_RENDUES,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu, finirLaSerie, repondreJuste, toutVuHier } from './onglets.fixture.js';

/*
 * La suite que propose la fin d'une séance (lot U2, U2-D31) : la fiche à remplir, celle que la liste
 * des fiches met en avant, sinon le plan du cours. Le cours de test, en allemand, a une fiche
 * corrigée, `fe000001`, que personne n'a remplie ; `contexteVu(n)` en a répondu `n` cartes début
 * octobre, et le test se passe le 17.
 */

const t = TEXTES_COURS.de;
const MEMOIRE_LONGUE = { memoire: { algorithme: 'fsrs', retention: 0.9 } };
const PLANNING = {
  planning: { etapes: [{ titre: 'Woche 1', seance: '2026-10-10', modules: [CHAPITRE_1] }] },
};
const FICHE = formater(t.heute_suite_fiche, { titre: 'Unit 1 – Übungsblatt' });

/** Le contexte, la fiche du cours de test une fois rendue : elle n'est plus à remplir. */
function ficheRendue(contexte: ContexteCours): ContexteCours {
  return { ...contexte, saisies: { ...contexte.saisies, fiches: FICHES_RENDUES } };
}

const bouton = (nom: string) => screen.queryByRole('button', { name: nom });
const pleins = () =>
  [...document.querySelectorAll('.done button.primary')].map((plein) => plein.textContent);

afterEach(cleanup);

it('une_serie_faite_propose_la_fiche_a_remplir_par_le_seul_bouton_plein', () => {
  const contexte = contexteVu(3);
  rendreDansUnCoursVivant(<Heute />, contexte);
  expect(bouton(t.heute_vers_feuilles), 'avant la fin').toBeNull();

  finirLaSerie(() => expect(bouton(t.heute_vers_feuilles), 'pendant la série').toBeNull());

  // Tout est fait : la phrase qui renvoyait aux autres onglets laisse sa place à la fiche.
  expect(screen.getByText(t.heute_fertig)).toBeTruthy();
  expect(screen.getByText(FICHE)).toBeTruthy();
  expect(screen.queryByText(t.heute_rien_suite)).toBeNull();
  expect(pleins()).toEqual([t.heute_vers_feuilles]);
  expect(bouton(t.heute_vers_plan)).toBeNull();

  cliquer(t.heute_vers_feuilles);
  expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('feuilles');
});

it('la_portion_faite_propose_la_fiche_en_bouton_plein_et_continuer_reste_possible_a_cote', () => {
  // Vingt-trois dues : la portion du jour en donne vingt, et la journée peut continuer.
  rendreDansUnCoursVivant(<Heute />, contexteVu(23));

  finirLaSerie();

  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(screen.getByText(FICHE)).toBeTruthy();
  expect(pleins()).toEqual([t.heute_vers_feuilles]);
  // Continuer reste possible, sans couleur : l'écran n'a qu'un bouton plein.
  expect(bouton(t.heute_portion_weiter)?.className).toBe('ghost');
});

it('sans_suite_a_proposer_la_portion_faite_garde_son_bouton_pour_continuer', () => {
  rendreDansUnCoursVivant(<Heute />, ficheRendue(contexteVu(23)));

  finirLaSerie();

  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(pleins()).toEqual([]);
  expect(bouton(t.heute_vers_feuilles)).toBeNull();
  expect(bouton(t.heute_portion_weiter)?.className).toBe('small-btn');
});

it('la_portion_faite_des_l_ouverture_propose_aussi_la_fiche', () => {
  // Tout le cours a été répondu hier, sauf la fiche, qui est encore à venir.
  const contexte = toutVuHier(true, { ...MEMOIRE_LONGUE, ...coursAvecFicheAVenirDeTest() });
  rendreDansLeCours(<Heute />, contexte);

  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(screen.getByText(FICHE)).toBeTruthy();
  expect(pleins()).toEqual([t.heute_vers_feuilles]);
});

it('arretee_la_seance_garde_la_serie_suivante_en_bouton_plein_et_propose_la_fiche_a_cote', () => {
  const contexte = contexteVu(8);
  rendreDansUnCoursVivant(<Heute />, contexte);
  repondreJuste();

  cliquer(t.heute_arreter);

  expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
  expect(screen.getByText(FICHE)).toBeTruthy();
  expect(pleins()).toEqual([t.heute_encore]);
  expect(bouton(t.heute_vers_feuilles)?.className).toBe('ghost');

  cliquer(t.heute_vers_feuilles);
  expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('feuilles');
});

it('une_serie_faite_qui_laisse_des_cartes_neuves_garde_la_serie_suivante_en_bouton_plein', () => {
  // Vingt-trois dues, en deux séries ; les deux cartes neuves du cours restent pour une troisième.
  rendreDansUnCoursVivant(<Heute />, contexteVu(23));
  finirLaSerie();
  cliquer(t.heute_portion_weiter);

  finirLaSerie();

  expect(screen.getByText(new RegExp(formater(t.heute_reste_neues, { n: 2 })))).toBeTruthy();
  expect(screen.getByText(FICHE)).toBeTruthy();
  expect(pleins()).toEqual([t.heute_encore]);
  expect(bouton(t.heute_vers_feuilles)?.className).toBe('ghost');
});

it('sans_fiche_a_remplir_la_fin_propose_le_plan_du_cours', () => {
  const contexte = ficheRendue(contexteVu(3, PLANNING));
  rendreDansUnCoursVivant(<Heute />, contexte);

  finirLaSerie(() => expect(bouton(t.heute_vers_plan), 'pendant la série').toBeNull());

  expect(screen.getByText(t.heute_suite_plan)).toBeTruthy();
  expect(screen.queryByText(t.heute_rien_suite)).toBeNull();
  expect(pleins()).toEqual([t.heute_vers_plan]);
  expect(bouton(t.heute_vers_feuilles)).toBeNull();

  cliquer(t.heute_vers_plan);
  expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('planning');
});

it('une_fiche_a_remplir_passe_avant_le_plan', () => {
  rendreDansUnCoursVivant(<Heute />, contexteVu(3, PLANNING));

  finirLaSerie();

  expect(screen.getByText(FICHE)).toBeTruthy();
  expect(pleins()).toEqual([t.heute_vers_feuilles]);
  expect(screen.queryByText(t.heute_suite_plan)).toBeNull();
  expect(bouton(t.heute_vers_plan)).toBeNull();
});

it('avec_un_plan_la_fiche_proposee_est_celle_de_l_etape_la_plus_avancee', () => {
  // La Unit 2, à venir, a le plus grand numéro, mais le plan la cite avant la Unit 1 : la liste des
  // fiches commence par la Unit 1, et la fin de la séance la nomme.
  const unit2 = {
    ...ficheAVenirDeTest(),
    id: 'fe000002',
    numero: 2,
    titre: 'Unit 2 – Übungsblatt',
  };
  const etapes = [
    { titre: 'Woche 1', seance: '2026-10-03', modules: [CHAPITRE_1, unit2.id] },
    { titre: 'Woche 2', seance: '2026-10-10', modules: ['fe000001'] },
  ];
  const modules = [...coursServiDeTest().modules, unit2];
  rendreDansUnCoursVivant(<Heute />, contexteVu(3, { modules, planning: { etapes } }));

  finirLaSerie();

  expect(screen.getByText(FICHE)).toBeTruthy();
  expect(screen.queryByText(formater(t.heute_suite_fiche, { titre: unit2.titre }))).toBeNull();
});

it('sans_fiche_a_remplir_ni_plan_la_fin_garde_sa_phrase_et_ne_propose_rien', () => {
  rendreDansUnCoursVivant(<Heute />, ficheRendue(contexteVu(3)));

  finirLaSerie();

  expect(screen.getByText(t.heute_fertig)).toBeTruthy();
  expect(screen.getByText(t.heute_rien_suite)).toBeTruthy();
  expect(pleins()).toEqual([]);
  expect(bouton(t.heute_vers_feuilles)).toBeNull();
  expect(bouton(t.heute_vers_plan)).toBeNull();
});

it('une_fiche_corrigee_deja_repondue_n_est_plus_proposee', () => {
  // Une question de la fiche a une réponse au journal : sa correction est ouverte.
  const contexte = toutVuHier(true, { ...MEMOIRE_LONGUE, ...PLANNING });
  const [question] = idsDeFeuille(contexte.cours.feuilles[0]);
  const repondue = reponseDeTest(900, question, true, '2026-10-16');
  rendreDansLeCours(<Heute />, { ...contexte, evenements: [...contexte.evenements, repondue] });

  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(screen.queryByText(FICHE)).toBeNull();
  expect(pleins()).toEqual([t.heute_vers_plan]);
});

it('tant_que_les_saisies_ne_sont_pas_lues_la_fin_ne_propose_ni_fiche_ni_plan', () => {
  // La lecture peut dire la fiche rendue : rien ne se propose avant elle, pas même le plan.
  const contexte = contexteVu(3, PLANNING);
  rendreDansUnCoursVivant(<Heute />, {
    ...contexte,
    saisies: { ...contexte.saisies, lues: false },
  });

  finirLaSerie();

  expect(screen.getByText(t.heute_rien_suite)).toBeTruthy();
  expect(screen.queryByText(FICHE)).toBeNull();
  expect(bouton(t.heute_vers_feuilles)).toBeNull();
  expect(bouton(t.heute_vers_plan)).toBeNull();
});

it('l_ecran_sans_rien_a_faire_garde_son_bouton_et_ne_propose_pas_la_fiche', () => {
  const contexte = toutVuHier(false, { ...MEMOIRE_LONGUE, ...coursAvecFicheAVenirDeTest() });
  rendreDansLeCours(<Heute />, contexte);

  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  expect(pleins()).toEqual([t.heute_vers_apercu]);
  expect(bouton(t.heute_vers_feuilles)).toBeNull();
});
