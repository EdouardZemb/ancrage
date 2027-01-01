import { expect, test } from 'vitest';
import type { Evenement } from '../../domaine/journal/evenement.js';
import { chapitresAAjuster, garderLesCartes, modulesDeCartes } from './cartes-a-ajuster.js';
import { coursDExemple } from './cours-exemple.fixture.js';
import { reponseInventee } from './ecrire-journal.fixture.js';

const parChapitre = coursDExemple({
  algorithme: 'par-chapitre',
  retention: 0.9,
  chapitres: ['n0sq3hfm'],
});
const sansChapitres = coursDExemple({ algorithme: 'fsrs', retention: 0.9 });
const [PREMIER = '', SECOND = '', TROISIEME = ''] = modulesDeCartes(parChapitre);

test('les_modules_de_cartes_sont_ceux_du_cours', () => {
  expect(modulesDeCartes(parChapitre)).toHaveLength(3);
  expect(new Set(parChapitre.unites.map((unite) => unite.module))).toEqual(
    new Set(modulesDeCartes(parChapitre)),
  );
});

test('sans_chapitre_demande_un_cours_par_chapitre_apprend_sur_ses_chapitres_fsrs', () => {
  expect(chapitresAAjuster(parChapitre, [])).toEqual({ chapitres: new Set(['n0sq3hfm']) });
});

test('sans_chapitre_demande_un_cours_en_fsrs_apprend_sur_tout_le_cours', () => {
  // En `fsrs`, l'ordonnanceur applique FSRS à toutes les unités, pas aux seules cartes : l'ajustement
  // lit ce que le rejeu lit.
  expect(chapitresAAjuster(sansChapitres, [])).toEqual({ chapitres: null });
});

test('sans_chapitre_demande_un_cours_en_leitner_apprend_sur_toutes_les_cartes', () => {
  const tous = { chapitres: new Set([PREMIER, SECOND, TROISIEME]) };
  expect(chapitresAAjuster(coursDExemple({ algorithme: 'leitner', retention: 0.9 }), [])).toEqual(
    tous,
  );
  // Sans `memoire` : de même.
  expect(chapitresAAjuster(coursDExemple(), [])).toEqual(tous);
});

test('un_chapitre_demande_l_emporte_meme_en_fsrs', () => {
  expect(chapitresAAjuster(sansChapitres, [SECOND])).toEqual({ chapitres: new Set([SECOND]) });
});

test('tout_le_cours_garde_toutes_les_reponses_sans_rien_ecarter', () => {
  const reponse = (rang: number, unite: string) =>
    reponseInventee(Date.UTC(2026, 0, 1, 10, rang), rang, unite, true, sansChapitres.cours.id);
  const journal = [reponse(1, 'mot00000'), reponse(2, 'c1000001')];
  const resultat = garderLesCartes([journal], sansChapitres, null);
  expect(resultat.ecartees).toBe(0);
  expect(resultat.journaux[0]).toHaveLength(2);
});

test('les_chapitres_demandes_l_emportent_et_un_chapitre_inconnu_est_rendu', () => {
  expect(chapitresAAjuster(parChapitre, [SECOND, TROISIEME])).toEqual({
    chapitres: new Set([SECOND, TROISIEME]),
  });
  expect(chapitresAAjuster(parChapitre, [SECOND, 'zzzzzzzz'])).toEqual({ inconnu: 'zzzzzzzz' });
  // Un module qui n'est pas un module de cartes est inconnu aussi.
  const autre = parChapitre.cours.modules.find((module) => module.type !== 'cartes');
  expect(autre).toBeDefined();
  expect(chapitresAAjuster(parChapitre, [autre?.id ?? ''])).toEqual({ inconnu: autre?.id });
});

test('les_reponses_hors_des_chapitres_choisis_sont_ecartees_et_comptees', () => {
  const duModule = (module: string) =>
    parChapitre.unites.find((unite) => unite.module === module)?.id ?? '';
  const reponse = (rang: number, unite: string) =>
    reponseInventee(Date.UTC(2026, 0, 1, 10, rang), rang, unite, true, parChapitre.cours.id);
  const journal = [
    reponse(1, duModule(PREMIER)),
    reponse(2, duModule(SECOND)),
    reponse(3, duModule(SECOND)),
    reponse(4, 'mot00000'),
  ];
  const resultat = garderLesCartes([journal, []], parChapitre, new Set([PREMIER]));
  expect(resultat.ecartees).toBe(3);
  expect(resultat.journaux.map((j) => j.length)).toEqual([1, 0]);
});

test('une_reponse_de_pretest_est_ecartee_et_comptee_avec_des_chapitres_comme_sans', () => {
  const duModule = (module: string) =>
    parChapitre.unites.find((unite) => unite.module === module)?.id ?? '';
  const reponse = (rang: number, unite: string, mode?: 'pretest') =>
    reponseInventee(Date.UTC(2026, 0, 1, 10, rang), rang, unite, true, parChapitre.cours.id, mode);
  const journal = [
    reponse(1, duModule(PREMIER)),
    reponse(2, duModule(PREMIER), 'pretest'),
    reponse(3, duModule(PREMIER), 'pretest'),
    reponse(4, duModule(SECOND)),
  ];

  // Avec des chapitres : le pré-test d'une carte d'un chapitre gardé est écarté ; la carte d'un
  // autre chapitre l'est comme avant.
  const avecChapitres = garderLesCartes([journal], parChapitre, new Set([PREMIER]));
  expect(avecChapitres.ecartees).toBe(3);
  expect(avecChapitres.journaux[0]).toHaveLength(1);

  // Sans chapitre (`null`) : seuls les pré-tests sont écartés, et comptés.
  const toutLeCours = garderLesCartes([journal, [journal[1]]], parChapitre, null);
  expect(toutLeCours.ecartees).toBe(3);
  expect(toutLeCours.journaux.map((j) => j.length)).toEqual([2, 0]);
  expect(
    toutLeCours.journaux[0].every((e) => e.type === 'reponse' && e.resultat.mode !== 'pretest'),
  ).toBe(true);
});

test('une_reponse_anticipee_est_ecartee_et_comptee_comme_un_pretest', () => {
  const duModule = (module: string) =>
    parChapitre.unites.find((unite) => unite.module === module)?.id ?? '';
  const reponse = (rang: number, unite: string, mode?: 'anticipee') =>
    reponseInventee(Date.UTC(2026, 0, 1, 10, rang), rang, unite, true, parChapitre.cours.id, mode);
  const journal = [
    reponse(1, duModule(PREMIER)),
    reponse(2, duModule(PREMIER), 'anticipee'),
    reponse(3, duModule(SECOND), 'anticipee'),
  ];

  const toutLeCours = garderLesCartes([journal], parChapitre, null);
  expect(toutLeCours.ecartees).toBe(2);
  expect(toutLeCours.journaux).toEqual([[journal[0]]]);
  const avecChapitres = garderLesCartes([journal], parChapitre, new Set([PREMIER]));
  expect(avecChapitres.ecartees).toBe(2);
  expect(avecChapitres.journaux).toEqual([[journal[0]]]);
});

test('la_suite_d_une_notion_s_arrete_a_sa_premiere_reponse_haute', () => {
  const a = (rang: number, unite: string) =>
    reponseInventee(Date.UTC(2026, 0, rang, 10), rang, unite, true, sansChapitres.cours.id);
  const haute: Evenement = {
    ...a(3, 'c1000001'),
    type: 'reponse',
    resultat: { juste: true, niveau: 'discerner' },
  };
  const [un, deux, quatre, autre] = [
    a(1, 'c1000001'),
    a(2, 'c1000001'),
    a(4, 'c1000001'),
    a(5, 'c1000002'),
  ];
  // Le journal arrive dans le désordre : la suite se coupe à la date, non à l'arrivée.
  const resultat = garderLesCartes(
    [[quatre, haute, autre, deux, un], [quatre]],
    sansChapitres,
    null,
  );
  expect(resultat).toEqual({ journaux: [[un, deux, autre], [quatre]], ecartees: 2 });
});

test('la_suite_d_une_carte_s_arrete_a_sa_premiere_serie', () => {
  // « Juste » y veut dire « vitesse atteinte » : ce n'est pas un rappel (ADR-0026).
  const a = (rang: number, unite: string) =>
    reponseInventee(Date.UTC(2026, 0, rang, 10), rang, unite, true, sansChapitres.cours.id);
  const serie: Evenement = {
    ...a(2, 'c1000001'),
    type: 'reponse',
    resultat: { juste: true, mode: 'choix', vitesse: 0 },
  };
  const [un, trois, autre] = [a(1, 'c1000001'), a(3, 'c1000001'), a(4, 'c1000002')];
  expect(garderLesCartes([[trois, serie, autre, un]], sansChapitres, null)).toEqual({
    journaux: [[un, autre]],
    ecartees: 2,
  });
});
