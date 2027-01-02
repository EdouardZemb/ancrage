// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHAPITRE_1,
  CHAPITRE_2,
  coursAvecDeuxGroupesDeTextes,
  coursServiDeTest,
} from '../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import type { CoursServi } from '../../domaine/cours/servi.js';
import {
  avecLesListesRelues,
  ecrirePreferences,
  effacerPreferences,
  lirePreferences,
  type Preferences,
  preferencesParDefaut,
} from './preferences.js';

const ALICE = 'p-alice';
const BERTHE = 'p-berthe';
const cours = preparerCours(coursServiDeTest());
const cle = (personne: string, idCours: string) => `ancrage.preferences.${personne}.${idCours}`;

const PAR_DEFAUT: Preferences = {
  // Le premier module de cartes : le prototype disait « 8 », son premier chapitre de cartes.
  cartes: { chapitre: CHAPITRE_1, sens: 'mix', saisie: true, saisieChoisie: false },
  quiz: { chapitre: CHAPITRE_1, sens: 'mix' },
  mots: { mode: 'mix' },
  examen: {
    chapitres: [CHAPITRE_1, CHAPITRE_2],
    chapitresChoisis: false,
    taille: 30,
    chrono: true,
    avecModules: true,
    invitationRefusee: null,
  },
  schemas: { schema: 'sc000001', mode: 'benennen' },
  textes: { indice: 0, propositionRefusee: null },
  exercices: { famille: 'mix' },
  rythme: { but: 'cours', temps: null },
  voix: { reponse: true },
  journee: { jour: null, passees: [], arretee: false },
};

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('preferences', () => {
  it('preferences_par_personne_et_cours_valeurs_par_defaut', () => {
    expect(lirePreferences(ALICE, cours)).toEqual(PAR_DEFAUT);

    const choisies: Preferences = {
      cartes: { chapitre: CHAPITRE_2, sens: 'inverse', saisie: false, saisieChoisie: true },
      quiz: { chapitre: 'tous', sens: 'direct' },
      mots: { mode: 'bilden' },
      examen: {
        chapitres: [CHAPITRE_2],
        chapitresChoisis: true,
        taille: 50,
        chrono: false,
        avecModules: false,
        invitationRefusee: null,
      },
      schemas: { schema: 'sc000001', mode: 'zeigen' },
      textes: { indice: 1, propositionRefusee: null },
      exercices: { famille: 'plural' },
      rythme: { but: 'rattrapage', temps: 45 },
      voix: { reponse: false },
      journee: { jour: '2026-10-17', passees: ['dialogue'], arretee: true },
    };
    ecrirePreferences(ALICE, cours.cours.id, choisies);

    expect(JSON.parse(localStorage.getItem(cle(ALICE, cours.cours.id)) ?? 'null')).toEqual(
      choisies,
    );
    expect(lirePreferences(ALICE, cours)).toEqual(choisies);
    // Une autre personne sur le même appareil, ou un autre cours : les valeurs par défaut.
    expect(lirePreferences(BERTHE, cours)).toEqual(PAR_DEFAUT);
    const autreCours = preparerCours({ ...coursServiDeTest(), id: 'cs000002' });
    expect(lirePreferences(ALICE, autreCours)).toEqual(PAR_DEFAUT);
  });

  it('un_texte_du_second_groupe_se_retient', () => {
    const deux = preparerCours(coursAvecDeuxGroupesDeTextes());
    const garder = (indice: number) => {
      localStorage.setItem(cle(ALICE, deux.cours.id), JSON.stringify({ textes: { indice } }));
      return lirePreferences(ALICE, deux).textes.indice;
    };
    expect(garder(2)).toBe(2);
    expect(garder(3)).toBe(0);
  });

  it('un_jour_de_refus_se_retient_s_il_se_lit', () => {
    const garder = (jour: unknown) => {
      const champs = { examen: { invitationRefusee: jour }, textes: { propositionRefusee: jour } };
      localStorage.setItem(cle(ALICE, cours.cours.id), JSON.stringify(champs));
      const { examen, textes } = lirePreferences(ALICE, cours);
      return [examen.invitationRefusee, textes.propositionRefusee];
    };
    expect(garder('2026-10-17')).toEqual(['2026-10-17', '2026-10-17']);
    expect(garder('hier')).toEqual([null, null]);
    expect(garder(20261017)).toEqual([null, null]);
  });

  it('preferences_inconnues_du_cours_remplacees_par_defaut', () => {
    // Le contenu a changé depuis : un chapitre, un schéma, une taille ou une famille ont disparu.
    localStorage.setItem(
      cle(ALICE, cours.cours.id),
      JSON.stringify({
        cartes: { chapitre: 'mc000099', sens: 'rueckwaerts', saisie: 'oui', saisieChoisie: 'oui' },
        quiz: { chapitre: CHAPITRE_2 },
        mots: { mode: 'zerlegen' },
        examen: {
          chapitres: [CHAPITRE_2, 'mc000099'],
          chapitresChoisis: true,
          taille: 40,
          chrono: false,
        },
        schemas: { schema: 'sc000099', mode: 'lernen' },
        textes: { indice: 2, propositionRefusee: null },
        exercices: { famille: 'endung' },
        rythme: { but: 'pause', temps: 20 },
      }),
    );

    expect(lirePreferences(ALICE, cours)).toEqual({
      cartes: { chapitre: CHAPITRE_1, sens: 'mix', saisie: true, saisieChoisie: false },
      quiz: { chapitre: CHAPITRE_2, sens: 'mix' },
      mots: { mode: 'zerlegen' },
      // Les chapitres connus seulement, dans l'ordre du cours.
      examen: {
        chapitres: [CHAPITRE_2],
        chapitresChoisis: true,
        taille: 30,
        chrono: false,
        avecModules: true,
        invitationRefusee: null,
      },
      schemas: { schema: 'sc000001', mode: 'lernen' },
      textes: { indice: 0, propositionRefusee: null },
      exercices: { famille: 'mix' },
      rythme: { but: 'cours', temps: null },
      voix: { reponse: true },
      journee: { jour: null, passees: [], arretee: false },
    });

    localStorage.setItem(cle(ALICE, cours.cours.id), 'pas du JSON');
    expect(lirePreferences(ALICE, cours)).toEqual(PAR_DEFAUT);
    localStorage.setItem(cle(ALICE, cours.cours.id), '[1, 2]');
    expect(lirePreferences(ALICE, cours)).toEqual(PAR_DEFAUT);
  });

  it('le_temps_par_jour_va_de_15_a_120_minutes', () => {
    const lu = (temps: unknown) => {
      localStorage.setItem(
        cle(ALICE, cours.cours.id),
        JSON.stringify({ rythme: { but: 'cours', temps } }),
      );
      return lirePreferences(ALICE, cours).rythme.temps;
    };
    for (const temps of [15, 30, 45, 60, 75, 90, 120]) expect(lu(temps)).toBe(temps);
    // Une durée que l'écran ne propose pas rend la journée à l'habitude.
    for (const temps of [0, 20, 105, 150, '60']) expect(lu(temps)).toBeNull();
  });

  it('le_temps_de_la_v0_30_0_30_n_etait_pas_un_choix', () => {
    const lu = (rythme: unknown) => {
      localStorage.setItem(cle(ALICE, cours.cours.id), JSON.stringify({ rythme }));
      return lirePreferences(ALICE, cours).rythme.temps;
    };
    expect(lu({ but: 'cours', minutes: 30 })).toBeNull();
    expect(lu({ but: 'cours', minutes: 15 })).toBe(15);
    expect(lu({ but: 'cours', minutes: 45 })).toBe(45);
    // Choisi depuis, 30 est un choix ; rendu à l'habitude aussi.
    expect(lu({ but: 'cours', temps: 30 })).toBe(30);
    expect(lu({ but: 'cours', temps: null })).toBeNull();
  });

  it('preferences_d_un_cours_sans_ces_modules', () => {
    const servi = coursServiDeTest();
    const sansModules: CoursServi = {
      ...servi,
      modules: servi.modules.filter((module) => module.type === 'morphologie'),
    };
    expect(lirePreferences(ALICE, preparerCours(sansModules))).toEqual({
      ...PAR_DEFAUT,
      cartes: { chapitre: 'tous', sens: 'mix', saisie: true, saisieChoisie: false },
      quiz: { chapitre: 'tous', sens: 'mix' },
      examen: {
        chapitres: [],
        chapitresChoisis: false,
        taille: 0,
        chrono: true,
        avecModules: true,
        invitationRefusee: null,
      },
      schemas: { schema: '', mode: 'benennen' },
    });
  });

  it('chapitres_de_l_examen_sans_marque_ne_sont_pas_un_choix', () => {
    const examenGarde = (examen: Record<string, unknown>) => {
      localStorage.setItem(cle(ALICE, cours.cours.id), JSON.stringify({ examen }));
      return lirePreferences(ALICE, cours).examen;
    };
    // Gardés par une version d'avant : les chapitres repartent, les autres réglages restent.
    expect(examenGarde({ chapitres: [CHAPITRE_2], taille: 50, chrono: false })).toEqual({
      chapitres: [CHAPITRE_1, CHAPITRE_2],
      chapitresChoisis: false,
      taille: 50,
      chrono: false,
      avecModules: true,
      invitationRefusee: null,
    });
    // Un choix vide est un choix.
    expect(examenGarde({ chapitres: [], chapitresChoisis: true })).toMatchObject({
      chapitres: [],
      chapitresChoisis: true,
    });
    // Une marque qui n'est pas `true`, ou sans liste : pas un choix.
    for (const examen of [
      { chapitres: [CHAPITRE_2], chapitresChoisis: 'oui' },
      { chapitres: 'alle', chapitresChoisis: true },
    ]) {
      expect(examenGarde(examen)).toMatchObject({
        chapitres: [CHAPITRE_1, CHAPITRE_2],
        chapitresChoisis: false,
      });
    }
  });

  describe('la pose des cartes du cours (M5-D5, M5-D6)', () => {
    const coursEn = (pose?: 'ecrite' | 'retournee') =>
      preparerCours({
        ...coursServiDeTest(),
        ...(pose === undefined ? {} : { poseDesCartes: pose }),
      });
    const garder = (idCours: string, cartes: Record<string, unknown>) =>
      localStorage.setItem(cle(ALICE, idCours), JSON.stringify({ cartes }));

    it('pose_des_cartes_le_defaut_suit_la_cle_du_cours', () => {
      expect(preferencesParDefaut(coursEn()).cartes).toMatchObject({
        saisie: true,
        saisieChoisie: false,
      });
      expect(preferencesParDefaut(coursEn('ecrite')).cartes.saisie).toBe(true);
      expect(preferencesParDefaut(coursEn('retournee')).cartes).toMatchObject({
        saisie: false,
        saisieChoisie: false,
      });
      expect(lirePreferences(ALICE, coursEn('retournee')).cartes.saisie).toBe(false);
    });

    it('pose_des_cartes_sans_marque_la_valeur_gardee_cede_au_cours_dans_les_deux_sens', () => {
      const id = coursEn().cours.id;
      garder(id, { chapitre: CHAPITRE_1, sens: 'mix', saisie: true });
      expect(lirePreferences(ALICE, coursEn('retournee')).cartes.saisie).toBe(false);
      garder(id, { chapitre: CHAPITRE_1, sens: 'mix', saisie: false });
      expect(lirePreferences(ALICE, coursEn('ecrite')).cartes.saisie).toBe(true);
      expect(lirePreferences(ALICE, coursEn()).cartes.saisie).toBe(true);
      // Une marque qui n'est pas exactement `true` n'en est pas une.
      garder(id, { saisie: false, saisieChoisie: 'oui' });
      expect(lirePreferences(ALICE, coursEn('ecrite')).cartes).toMatchObject({
        saisie: true,
        saisieChoisie: false,
      });
    });

    it('pose_des_cartes_avec_marque_le_choix_garde_l_emporte_dans_les_deux_sens', () => {
      const id = coursEn().cours.id;
      garder(id, { saisie: true, saisieChoisie: true });
      expect(lirePreferences(ALICE, coursEn('retournee')).cartes).toMatchObject({
        saisie: true,
        saisieChoisie: true,
      });
      garder(id, { saisie: false, saisieChoisie: true });
      expect(lirePreferences(ALICE, coursEn('ecrite')).cartes).toMatchObject({
        saisie: false,
        saisieChoisie: true,
      });
    });
  });

  it('effacer_preferences_ne_touche_que_les_siennes', () => {
    ecrirePreferences(ALICE, 'cs000001', PAR_DEFAUT);
    ecrirePreferences(BERTHE, 'cs000002', PAR_DEFAUT);
    localStorage.setItem('ancrage.appareil', '4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b17');
    localStorage.setItem('ancrage.preferencesX', 'autre');
    localStorage.setItem('autre.application', 'garde');

    effacerPreferences();

    expect(localStorage.getItem(cle(ALICE, 'cs000001'))).toBeNull();
    expect(localStorage.getItem(cle(BERTHE, 'cs000002'))).toBeNull();
    expect(localStorage.length).toBe(3);
    expect(localStorage.getItem('ancrage.appareil')).toBe('4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b17');
    expect(localStorage.getItem('ancrage.preferencesX')).toBe('autre');
    expect(localStorage.getItem('autre.application')).toBe('garde');
  });

  it('effacer_preferences_sauf_celles_d_une_personne', () => {
    // Une autre personne se connecte : les préférences de la précédente disparaissent (Review
    // Focus 3), celles de la personne qui arrive restent.
    ecrirePreferences(ALICE, 'cs000001', PAR_DEFAUT);
    ecrirePreferences(ALICE, 'cs000002', PAR_DEFAUT);
    ecrirePreferences(BERTHE, 'cs000001', PAR_DEFAUT);
    // Un identifiant qui commence comme celui d'Alice n'est pas le sien.
    ecrirePreferences(`${ALICE}x`, 'cs000001', PAR_DEFAUT);
    localStorage.setItem('ancrage.appareil', '4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b17');

    effacerPreferences(BERTHE);

    expect(localStorage.getItem(cle(ALICE, 'cs000001'))).toBeNull();
    expect(localStorage.getItem(cle(ALICE, 'cs000002'))).toBeNull();
    expect(localStorage.getItem(cle(`${ALICE}x`, 'cs000001'))).toBeNull();
    expect(localStorage.getItem(cle(BERTHE, 'cs000001'))).not.toBeNull();
    expect(localStorage.getItem('ancrage.appareil')).toBe('4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b17');
    expect(localStorage.length).toBe(2);
  });

  it('preferences_sans_stockage_valeurs_par_defaut', () => {
    // Une fenêtre privée, des données bloquées : le stockage refuse tout.
    const refus = () => {
      throw new DOMException('refusé', 'SecurityError');
    };
    vi.stubGlobal('localStorage', {
      getItem: refus,
      setItem: refus,
      removeItem: refus,
      key: refus,
      get length(): number {
        return refus();
      },
    });

    expect(lirePreferences(ALICE, cours)).toEqual(PAR_DEFAUT);
    expect(() => ecrirePreferences(ALICE, cours.cours.id, PAR_DEFAUT)).not.toThrow();
    expect(() => effacerPreferences()).not.toThrow();
  });

  it('preference_feuilles_refusee_sans_element_ferme', () => {
    localStorage.setItem(
      cle(ALICE, cours.cours.id),
      JSON.stringify({ quiz: { chapitre: 'feuilles' } }),
    );
    expect(lirePreferences(ALICE, cours).quiz.chapitre).toBe('feuilles');

    const servi = coursServiDeTest();
    const sansFeuille = preparerCours({
      ...servi,
      modules: servi.modules.filter((module) => module.type !== 'feuille'),
    });
    localStorage.setItem(
      cle(ALICE, sansFeuille.cours.id),
      JSON.stringify({ quiz: { chapitre: 'feuilles' } }),
    );
    expect(lirePreferences(ALICE, sansFeuille).quiz.chapitre).toBe(CHAPITRE_1);
  });

  it('les_listes_relues_ne_touchent_ni_un_onglet_ouvert_ni_un_autre_choix', () => {
    const avant: Preferences = {
      ...PAR_DEFAUT,
      cartes: { ...PAR_DEFAUT.cartes, chapitre: 'a', sens: 'inverse' },
      quiz: { chapitre: 'b', sens: 'direct' },
      schemas: { schema: 'c', mode: 'zeigen' },
      rythme: { but: 'rattrapage', temps: 15 },
    };
    const relues: Preferences = {
      ...PAR_DEFAUT,
      cartes: { ...PAR_DEFAUT.cartes, chapitre: 'x' },
      quiz: { ...PAR_DEFAUT.quiz, chapitre: 'y' },
      schemas: { ...PAR_DEFAUT.schemas, schema: 'z' },
    };
    const listes = (...ouverts: string[]) => {
      const { cartes, quiz, schemas, ...reste } = avecLesListesRelues(
        avant,
        relues,
        new Set(ouverts),
      );
      expect([cartes.sens, quiz.sens, schemas.mode]).toEqual(['inverse', 'direct', 'zeigen']);
      expect(reste.rythme).toEqual(avant.rythme);
      return [cartes.chapitre, quiz.chapitre, schemas.schema];
    };
    expect(listes()).toEqual(['x', 'y', 'z']);
    expect(listes('cartes')).toEqual(['a', 'y', 'z']);
    expect(listes('quiz')).toEqual(['x', 'b', 'z']);
    expect(listes('schemas')).toEqual(['x', 'y', 'c']);
  });

  it('sans_choix_garde_cartes_quiz_et_schemas_s_ouvrent_sur_l_etape_en_cours', () => {
    // Le 17/10, l'étape du chapitre 2 est la dernière ouverte (U1, partie D).
    const planifie = preparerCours({
      ...coursServiDeTest(),
      planning: {
        etapes: [
          { titre: 'Woche 1', seance: '2026-10-05', modules: [CHAPITRE_1] },
          { titre: 'Woche 2', seance: '2026-10-12', modules: [CHAPITRE_2] },
          { titre: 'Woche 3', seance: '2026-10-19', modules: ['sc000001'] },
        ],
      },
    } as CoursServi);
    const lues = lirePreferences(ALICE, planifie, '2026-10-17');
    expect(lues.cartes.chapitre).toBe(CHAPITRE_2);
    expect(lues.quiz.chapitre).toBe(CHAPITRE_2);
    // Aucune étape ouverte ne cite un schéma : le premier du cours.
    expect(lues.schemas.schema).toBe(planifie.schemas[0]?.id);
    expect(lirePreferences(ALICE, planifie, '2026-10-19').schemas.schema).toBe('sc000001');
    // Avant la première étape, sans jour, ou sans planning : le premier chapitre.
    expect(lirePreferences(ALICE, planifie, '2026-10-01').cartes.chapitre).toBe(CHAPITRE_1);
    expect(lirePreferences(ALICE, planifie).cartes.chapitre).toBe(CHAPITRE_1);
    expect(lirePreferences(ALICE, cours, '2026-10-17').cartes.chapitre).toBe(CHAPITRE_1);
    // Décalé, le programme est encore à la première étape.
    const decalable = preparerCours({
      ...planifie.cours,
      planning: { ...(planifie.cours.planning as object), decalage: true },
    });
    const poses = [{ depuis: '2026-10-06', semaines: 1 }];
    expect(
      lirePreferences(ALICE, decalable, '2026-10-17', '2026-10-05', poses).cartes.chapitre,
    ).toBe(CHAPITRE_1);
    // Compté en semaines, il suit le départ de la personne, et non le jour.
    const enSemaines = preparerCours({
      ...planifie.cours,
      planning: {
        etapes: [
          { titre: 'Woche 1', semaine: 1, modules: [CHAPITRE_1] },
          { titre: 'Woche 2', semaine: 2, modules: [CHAPITRE_2] },
        ],
      },
    });
    expect(lirePreferences(ALICE, enSemaines, '2026-10-17').cartes.chapitre).toBe(CHAPITRE_1);
    expect(lirePreferences(ALICE, enSemaines, '2026-10-17', '2026-10-10').cartes.chapitre).toBe(
      CHAPITRE_2,
    );
    // Un choix gardé reste.
    localStorage.setItem(
      cle(ALICE, planifie.cours.id),
      JSON.stringify({ cartes: { chapitre: CHAPITRE_1 } }),
    );
    expect(lirePreferences(ALICE, planifie, '2026-10-17').cartes.chapitre).toBe(CHAPITRE_1);
  });

  it('les_etapes_passees_gardent_les_genres_connus_et_un_jour_lisible', () => {
    const gardee = (journee: unknown) => {
      localStorage.setItem(cle(ALICE, cours.cours.id), JSON.stringify({ journee }));
      return lirePreferences(ALICE, cours).journee;
    };
    expect(
      gardee({ jour: '2026-10-17', passees: ['parler', 'chanter', 'regle'], arretee: 1 }),
    ).toEqual({ jour: '2026-10-17', passees: ['regle', 'parler'], arretee: false });
    expect(gardee({ jour: 'hier', passees: 'regle', arretee: true })).toEqual({
      jour: null,
      passees: [],
      arretee: true,
    });
  });
});
