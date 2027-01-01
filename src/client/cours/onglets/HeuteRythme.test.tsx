// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { formater, type LangueDuCours, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu } from './onglets.fixture.js';
import { Progression } from './Progression.js';

/*
 * Le but, le temps et la petite journée, à l'écran (M22). Le cours de test a 25 unités de carte, 15
 * au chapitre 1 et 10 au chapitre 2 ; le jour est le 17 octobre. Données factices, écrites à la main
 * (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;
const COURTE = formater(t.heute_courte, { n: 20 });

/** L'étape en cours, le chapitre 2, s'est ouverte le 14 ; le chapitre 1, le 7, est du retard. */
const PLANNING = {
  etapes: [
    { titre: 'Woche 1', seance: '2026-10-07', genre: 'cours', modules: [CHAPITRE_1] },
    { titre: 'Woche 2', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_2] },
    { titre: 'Woche 3', seance: '2026-10-21', genre: 'cours', modules: [] },
  ],
};

function repondreJuste(fois: number) {
  for (let i = 0; i < fois; i++) {
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
  }
}

const page = () => document.body.textContent ?? '';
const compte = (dues: number, neues: number) => formater(t.heute_compte, { dues, neues });
const choix = (nom: string) => screen.getByRole('radio', { name: nom, hidden: true });

it('les_reglages_changent_les_preferences_du_cours', () => {
  const contexte = contexteVu(5, { planning: PLANNING });
  contexte.changerPreferences = vi.fn();
  rendreDansLeCours(<Heute />, contexte);
  expect((choix(t.rythme_but_cours) as HTMLInputElement).checked).toBe(true);
  expect((choix(t.rythme_habitude) as HTMLInputElement).checked).toBe(true);

  choix(t.rythme_but_rattrapage).click();
  expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
    ...contexte.preferences,
    rythme: { but: 'rattrapage', temps: null },
  });
  choix('45 Min.').click();
  expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
    ...contexte.preferences,
    rythme: { but: 'cours', temps: 45 },
  });
  cleanup();
  contexte.preferences = { ...contexte.preferences, rythme: { but: 'cours', temps: 45 } };
  rendreDansLeCours(<Heute />, contexte);
  choix(t.rythme_habitude).click();
  expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
    ...contexte.preferences,
    rythme: { but: 'cours', temps: null },
  });
});

it('sans_planning_le_temps_seul_se_regle', () => {
  rendreDansLeCours(<Heute />, contexteVu(5));
  expect(page()).toContain('Zeit pro Tag (Wie gewohnt)');
  expect(screen.queryByText(t.rythme_but)).toBeNull();
  expect(choix('15 Min.')).toBeTruthy();
});

it('les_durees_vont_jusqu_a_120_minutes_dans_l_ordre', () => {
  const contexte = contexteVu(5);
  contexte.changerPreferences = vi.fn();
  rendreDansLeCours(<Heute />, contexte);
  const temps = [...document.querySelectorAll('input[name="rythme-temps"]')];
  expect(temps.map((entree) => entree.closest('label')?.textContent)).toEqual([
    t.rythme_habitude,
    ...['15', '30', '45', '60', '75', '90', '120'].map((n) => `${n} Min.`),
  ]);
  choix('120 Min.').click();
  expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
    ...contexte.preferences,
    rythme: { but: 'cours', temps: 120 },
  });
});

it('une_longue_duree_est_un_maximum_et_n_ajoute_rien_a_la_journee', () => {
  // Deux heures choisies pour une journée de deux minutes : le même compte, sans plafond annoncé.
  const contexte = contexteVu(5, { planning: PLANNING });
  contexte.preferences = { ...contexte.preferences, rythme: { but: 'cours', temps: 120 } };
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain(compte(5, 3));
  expect(page()).toContain('Mit dieser Wahl heute: 3 neu, 5 zum Wiederholen, etwa 2 Min.');
  expect(page()).not.toContain('haben etwa');
});

it('les_reglages_disent_ce_que_la_journee_donne_avec_ce_choix', () => {
  // Cinq dues et trois neuves (les dix du chapitre 2 sur les jours qui restent), à 8 secondes
  // supposées : deux minutes (U1-D3).
  const contexte = contexteVu(5, { planning: PLANNING });
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain(compte(5, 3));
  expect(page()).toContain('Mit dieser Wahl heute: 3 neu, 5 zum Wiederholen, etwa 2 Min.');
  expect(page()).toContain('Geschätzt mit 8 Sekunden pro Antwort');
  // Le temps choisi laisse la journée entière : son plafond en cartes ne se dit pas.
  expect(page()).not.toContain('haben etwa');
  cleanup();

  // Le but « rattraper aussi » change la journée, et la phrase le montre.
  contexte.preferences = { ...contexte.preferences, rythme: { but: 'rattrapage', temps: null } };
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).not.toContain('Mit dieser Wahl heute: 3 neu');
  expect(page()).toMatch(/Mit dieser Wahl heute: \d+ neu, 5 zum Wiederholen/);
});

it('le_panneau_des_reglages_ouvert_le_reste_apres_un_choix', () => {
  // Un choix peut changer l'écran qui porte le panneau : remonté, il reste ouvert, et la phrase de
  // la journée se relit sans le rouvrir (U1-D4).
  const contexte = contexteVu(5, { planning: PLANNING });
  rendreDansLeCours(<Heute />, contexte);
  const panneau = () => choix(t.rythme_but_cours).closest('details') as HTMLDetailsElement;
  expect(panneau().open).toBe(false);
  fireEvent.click(panneau().querySelector('summary') as HTMLElement);
  expect(panneau().open).toBe(true);
  cleanup();

  rendreDansLeCours(<Heute />, contexte);
  expect(panneau().open).toBe(true);
});

it('le_plafond_en_cartes_ne_se_dit_que_s_il_retire_quelque_chose', () => {
  // Cinquante éléments hier, un toutes les vingt secondes : 19,6 s par élément, soit 45 en 15 min.
  const hier = Array.from({ length: 50 }, (_, i) =>
    reponseDeTest(i * 20, `zz${String(i).padStart(6, '0')}`, true, '2026-10-16'),
  );
  const large = contexteDeTest({ evenements: hier });
  large.preferences = { ...large.preferences, rythme: { but: 'cours', temps: 15 } };
  rendreDansLeCours(<Heute />, large);
  // Le rythme est connu : plus d'estimation. La journée tient dans les 45 : rien sur le plafond.
  expect(page()).not.toContain('Geschätzt');
  expect(page()).not.toContain('haben etwa');
  cleanup();

  // Cinquante éléments hier, un par minute : 15 tiennent en 15 minutes, et la journée en donne 15.
  const lent = Array.from({ length: 50 }, (_, i) =>
    reponseDeTest(i * 60, `zz${String(i).padStart(6, '0')}`, true, '2026-10-16'),
  );
  const plein = contexteDeTest({ evenements: lent });
  plein.preferences = { ...plein.preferences, rythme: { but: 'cours', temps: 15 } };
  rendreDansLeCours(<Heute />, plein);
  expect(page()).toContain('In 15 Min. haben etwa 15 Karten Platz');
});

it('sans_rien_a_donner_les_reglages_le_disent', () => {
  // Tout le cours est vu et rien n'est dû.
  const contexte = contexteVu(25);
  const vues = contexte.evenements.map(({ unite }, i) =>
    reponseDeTest(500 + i, unite, true, contexte.aujourdhui),
  );
  rendreDansLeCours(<Heute />, contexteDeTest({ evenements: [...contexte.evenements, ...vues] }));
  expect(page()).toContain(t.rythme_jour_rien);
});

it('une_seance_entamee_ne_montre_pas_les_reglages', () => {
  rendreDansUnCoursVivant(<Heute />, contexteVu(5));
  repondreJuste(1);
  expect(page()).not.toContain('Zeit pro Tag');
});

it('a_jour_le_retard_laisse_de_cote_se_dit', () => {
  // Tout le chapitre 2 est vu, rien n'est dû : plus de carte neuve, et quinze à côté.
  const contexte = contexteVu(10, { planning: PLANNING }, CHAPITRE_2);
  const vues = contexte.evenements.map(({ unite }, i) =>
    reponseDeTest(500 + i, unite, true, contexte.aujourdhui),
  );
  const apres = contexteDeTest({
    cours: { ...coursServiDeTest(), planning: PLANNING },
    evenements: [...contexte.evenements, ...vues],
  });
  rendreDansLeCours(<Heute />, apres);
  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  const aCote = 'Noch neu aus anderen Themen: 15. Mit dem Ziel «Auch Früheres aufholen» kommen';
  expect(page()).toContain(aCote);
  cleanup();

  // Au but « rattraper aussi », ces cartes viennent : quinze sur quatre jours.
  apres.preferences = { ...apres.preferences, rythme: { but: 'rattrapage', temps: 30 } };
  rendreDansLeCours(<Heute />, apres);
  expect(page()).toContain(compte(0, 4));
  expect(page()).not.toContain('Noch neu aus anderen Themen');
});

it('la_fin_propose_les_cartes_neuves_qui_restent_pour_aujourd_hui', () => {
  // Vingt-cinq cartes à voir avant demain : vingt, puis cinq.
  const demain = { titre: 'Woche 2', seance: '2026-10-18', genre: 'cours', modules: [] };
  const modules = [CHAPITRE_1, CHAPITRE_2];
  const planning = { etapes: [{ ...PLANNING.etapes[0], seance: '2026-10-17', modules }, demain] };
  rendreDansUnCoursVivant(<Heute />, contexteVu(0, { planning }));
  expect(page()).toContain(compte(0, 20));
  repondreJuste(20);
  expect(page()).toContain('Noch 5 neu für heute.');
  expect(screen.queryByText(t.heute_fertig)).toBeNull();
  // Ces cinq sont encore pour aujourd'hui : rien ne manquera demain.
  expect(page()).not.toContain('fehlen dir');
  cliquer(t.heute_encore);
  expect(page()).toContain(compte(0, 5));
  repondreJuste(5);
  expect(screen.getByText(t.heute_fertig)).toBeTruthy();
});

it('arretee_la_seance_laisse_ses_cartes_neuves_aux_jours_suivants', () => {
  // Quinze cartes neuves aujourd'hui sans planning, dont une vue : demain, quinze autres.
  rendreDansUnCoursVivant(<Heute />, contexteVu(0));
  repondreJuste(1);
  cliquer(t.heute_arreter);
  expect(page()).toContain(formater(t.vient_demain, { dues: 1, neues: 15 }));
});

it('peu_de_temps_borne_la_journee_a_une_seance_et_se_defait', () => {
  // Vingt-trois dues : la portion est déjà de vingt. À vingt dues et deux neuves, la journée dépasse.
  rendreDansUnCoursVivant(<Heute />, contexteVu(18));
  expect(page()).toContain(compte(18, 2));
  cliquer(COURTE);
  expect(page()).toContain(compte(18, 2));
  expect(page()).toContain(t.heute_courte_ja);
  expect(screen.queryByRole('button', { name: COURTE })).toBeNull();
  cliquer(t.heute_courte_non);
  expect(page()).not.toContain(t.heute_courte_ja);
  cliquer(COURTE);

  repondreJuste(20);
  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  // Tout ce qui était dû est fait : pas de reste à annoncer, mais la journée peut continuer.
  expect(page()).not.toContain('Der Rest (');
  cliquer(t.heute_portion_weiter);
  expect(page()).toContain(compte(0, 5));
});

it('peu_de_temps_les_plus_anciennes_dues_d_abord_puis_la_portion_entiere', () => {
  // Une habitude de vingt-quatre éléments : la portion entière serait de trente.
  const contexte = contexteVu(25);
  const hier = Array.from({ length: 24 }, (_, i) =>
    reponseDeTest(500 + i, `zz${String(i).padStart(6, '0')}`, true, '2026-10-16'),
  );
  const { cours, preferences } = contexte;
  const evenements = [...contexte.evenements, ...hier];
  rendreDansUnCoursVivant(<Heute />, { ...contexteDeTest({ evenements }), cours, preferences });
  expect(page()).toContain(compte(25, 0));
  cliquer(COURTE);
  expect(page()).toContain(compte(20, 0));
  expect(page()).not.toContain('angestaut');
  repondreJuste(20);
  expect(page()).toContain('Der Rest (5) kommt in den nächsten Tagen.');
  cliquer(t.heute_portion_weiter);
  expect(page()).toContain(compte(5, 0));
});

it('peu_de_temps_ne_se_propose_ni_pour_une_petite_journee_ni_une_fois_commencee', () => {
  // Cinq dues et quinze neuves : la journée tient déjà en une séance.
  rendreDansLeCours(<Heute />, contexteVu(5));
  expect(screen.queryByRole('button', { name: COURTE })).toBeNull();
  cleanup();

  const contexte = contexteVu(18);
  const { cours, preferences } = contexte;
  const evenements = [
    ...contexte.evenements,
    reponseDeTest(500, 'zz000000', true, contexte.aujourdhui),
  ];
  rendreDansLeCours(<Heute />, { ...contexteDeTest({ evenements }), cours, preferences });
  expect(page()).toContain(compte(18, 2));
  expect(screen.queryByRole('button', { name: COURTE })).toBeNull();
});

it('la_petite_journee_vaut_aussi_dans_fortschritt_et_pour_ce_jour_seulement', () => {
  const contexte = contexteVu(20);
  const memoire = new Map<string, unknown>([['heute/courte', contexte.aujourdhui]]);
  const lire = (aujourdhui: string) => {
    rendreDansLeCours(<Progression />, {
      ...contexteDeTest({ evenements: [...contexte.evenements], memoire, aujourdhui }),
      preferences: contexte.preferences,
    });
    const texte = page();
    cleanup();
    return texte;
  };
  // Vingt dues, aucune place pour les cinq neuves : elles sont pour demain.
  expect(lire('2026-10-17')).toContain(formater(t.vient_demain, { dues: 0, neues: 5 }));
  // Le lendemain, la journée est de nouveau entière : les cinq neuves sont pour ce jour-là.
  // Elles reviennent le jour d'après, à leur premier retour (U1-D6).
  expect(lire('2026-10-18')).toContain(formater(t.vient_demain, { dues: 5, neues: 0 }));
});

it.each<LangueDuCours>(['de', 'fr'])('dans_la_langue_du_cours_%s', (langue) => {
  const textes = TEXTES_COURS[langue];
  rendreDansLeCours(<Heute />, contexteVu(18, { langue, planning: PLANNING }));
  expect(page()).toContain(textes.rythme_titre);
  expect(page()).toContain(textes.rythme_but_rattrapage);
  expect(page()).toContain(textes.rythme_revisions);
});
