import { FSRS6_DEFAULT_WEIGHTS } from 'ts-fsrs/models/fsrs-6';
import { describe, expect, it } from 'vitest';
import { analyserContenus } from '../contenu/analyse.js';
import {
  EXPLICATIONS_D_ESSAI,
  exempleAvecExplications,
  exempleAvecFicheAVenir,
  exempleAvecManuels,
  exempleAvecVariantes,
  exempleDeCours,
  FICHE_A_VENIR,
  ID_MANUEL_ALPHA,
  ID_MANUEL_BETA,
  modifier,
  VARIANTES_D_ESSAI,
} from '../contenu/exemple.fixture.js';
import type { Manuel } from '../contenu/modele.js';
import { planningDuCours } from '../seances/planning.js';
import {
  coursAvecChampsDElement,
  coursAvecExplications,
  coursSans,
  coursServiDeTest,
  coursServiParLaV030,
  EXPLICATIONS_DE_TEST,
} from './cours.fixture.js';
import { preparerCours } from './prepare.js';
import type { CoursServi } from './servi.js';
import {
  coursServiUtilisable,
  memoireDuCours,
  poseDuCours,
  seuilDesRebelles,
  versCoursServi,
} from './servi.js';

/** Le cours de test, dont un module est remplacé par ce que rend `changer`. */
function avecModule(
  type: string,
  changer: (module: Record<string, unknown>) => unknown,
): Record<string, unknown> {
  const cours = coursServiDeTest();
  return {
    ...cours,
    modules: cours.modules.map((module) =>
      module.type === type ? changer({ ...module } as Record<string, unknown>) : module,
    ),
  };
}

/** Le cours de test, dont la feuille gagne une partie faite de cette seule tâche. */
function avecTache(tache: Record<string, unknown>): Record<string, unknown> {
  return avecModule('feuille', (feuille) => ({
    ...feuille,
    parties: [...(feuille.parties as unknown[]), { titre: 'Teil E', taches: [tache] }],
  }));
}

describe('coursServiUtilisable', () => {
  it('cours_servi_de_test_utilisable', () => {
    expect(coursServiUtilisable(coursServiDeTest())).toBe(true);
    // Passé par JSON, comme sur le réseau et dans IndexedDB.
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(coursServiDeTest())))).toBe(true);
  });

  it('contenu_de_la_v0_3_0_refuse', () => {
    expect(coursServiUtilisable(coursServiParLaV030())).toBe(false);
  });

  it('leitner_absent_ou_mal_forme_refuse', () => {
    const cours = coursServiDeTest();
    const { leitner: _leitner, ...sansLeitner } = cours;
    expect(coursServiUtilisable(sansLeitner)).toBe(false);
    for (const leitner of [
      null,
      { intervalles: [0, 1, 2, 4, 8], nouvellesParSeance: 15 },
      { intervalles: [0, 1, 2, 4, 8, 16, 32], nouvellesParSeance: 15 },
      { intervalles: [0, 1, 2, 4, 8, 16.5], nouvellesParSeance: 15 },
      { intervalles: [0, 1, 2, 4, 8, '16'], nouvellesParSeance: 15 },
      { intervalles: [0, 1, 2, 4, 8, 16] },
      { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: 1.5 },
      { nouvellesParSeance: 15 },
    ]) {
      expect(coursServiUtilisable({ ...cours, leitner }), JSON.stringify(leitner)).toBe(false);
    }
  });

  it('memoire_absente_ou_valide_utilisable', () => {
    const cours = coursServiDeTest();
    expect(coursServiUtilisable(cours)).toBe(true);
    expect(memoireDuCours(cours)).toBeUndefined();
    const avecMemoire = { ...cours, memoire: { algorithme: 'fsrs', retention: 0.9 } };
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(avecMemoire)))).toBe(true);
    expect(memoireDuCours(avecMemoire as typeof cours)).toEqual({
      algorithme: 'fsrs',
      retention: 0.9,
    });
  });

  // Une version suivante peut servir un réglage que ce client ne connaît pas : le cours reste
  // utilisable, et le réglage est ignoré.
  it('memoire_inconnue_ou_hors_bornes_ignoree_sans_refuser_le_cours', () => {
    for (const memoire of [
      { algorithme: 'sm2', retention: 0.9 },
      { algorithme: 'fsrs', retention: 0.79 },
      { algorithme: 'fsrs', retention: 0.96 },
      { algorithme: 'fsrs' },
      'fsrs',
      null,
    ]) {
      const cours = { ...coursServiDeTest(), memoire } as unknown as CoursServi;
      expect(coursServiUtilisable(cours), JSON.stringify(memoire)).toBe(true);
      expect(memoireDuCours(cours), JSON.stringify(memoire)).toBeUndefined();
    }
  });

  it('reussite_d_un_texte_annote_absente_ou_non_numerique_refusee', () => {
    expect(
      coursServiUtilisable(
        avecModule('texte-annote', ({ reussite: _reussite, ...module }) => module),
      ),
    ).toBe(false);
    expect(
      coursServiUtilisable(
        avecModule('texte-annote', (module) => ({ ...module, reussite: '0.8' })),
      ),
    ).toBe(false);
  });

  it('champ_dont_le_rendu_depend_absent_refuse', () => {
    const cours = coursServiDeTest();
    const { titre: _titre, ...sansTitre } = cours;
    expect(coursServiUtilisable(sansTitre)).toBe(false);
    const { typesDeCarte: _types, ...sansTypes } = cours;
    expect(coursServiUtilisable(sansTypes)).toBe(false);
    expect(coursServiUtilisable({ ...cours, modules: undefined })).toBe(false);
    for (const [type, champ] of [
      ['cartes', 'cartes'],
      ['morphologie', 'mots'],
      ['schema', 'points'],
      ['texte-annote', 'textes'],
      ['exercices', 'familles'],
      ['feuille', 'parties'],
      ['examen', 'tirage'],
    ] as const) {
      const sansChamp = avecModule(type, (module) => ({ ...module, [champ]: undefined }));
      expect(coursServiUtilisable(sansChamp), `${type}.${champ}`).toBe(false);
    }
  });

  it('module_d_un_type_inconnu_ignore', () => {
    // Un type ajouté par une version suivante du serveur : le client ne le montre pas
    // (`preparerCours`), et le reste du cours s'affiche.
    const cours = coursServiDeTest();
    expect(
      coursServiUtilisable({ ...cours, modules: [...cours.modules, { type: 'audio', id: 'a1' }] }),
    ).toBe(true);
    // Un champ de plus, servi par une version suivante, ne gêne pas non plus.
    expect(coursServiUtilisable({ ...cours, auteur: 'Prüfer Test' })).toBe(true);
  });

  it('contenu_en_cache_sans_feuille_reste_utilisable', () => {
    // Vigilance 1 : le contenu servi par la v0.5.x, rangé dans IndexedDB, n'a pas de module
    // `feuille`.
    const cours = coursSans('feuille');

    expect(cours.modules.map((module) => module.type)).not.toContain('feuille');
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(cours)))).toBe(true);
  });

  it('contenu_en_cache_sans_tirage_feuille_reste_utilisable', () => {
    // Vigilance 1 et F1-D6 : la version précédente servait le tirage sans `feuille`. Présent, il
    // est un nombre.
    const avecTirage = (changer: (tirage: Record<string, unknown>) => unknown) =>
      avecModule('examen', (examen) => ({
        ...examen,
        tirage: changer({ ...(examen.tirage as Record<string, unknown>) }),
      }));

    expect(coursServiUtilisable(avecTirage(({ feuille: _feuille, ...tirage }) => tirage))).toBe(
      true,
    );
    expect(coursServiUtilisable(avecTirage((tirage) => ({ ...tirage, feuille: '0.35' })))).toBe(
      false,
    );
  });

  it('feuille_d_un_genre_inconnu_reste_utilisable', () => {
    // F1-D11 : une tâche d'un genre ajouté par une version suivante passe ; la vue l'ignorera.
    const futur = { id: 'fa000009', genre: 'futur', consigne: 'Neu.' };

    expect(coursServiUtilisable(avecTache(futur))).toBe(true);
    // Avec ses champs propres, inconnus de ce client.
    expect(coursServiUtilisable(avecTache({ ...futur, karten: [{ id: 'fb000099' }] }))).toBe(true);
  });

  it('feuille_malformee_refusee', () => {
    // Une tâche d'un genre connu a la forme de son genre.
    const qcm = { id: 'fa000009', genre: 'qcm', consigne: 'Wählen Sie.' };
    expect(coursServiUtilisable(avecTache(qcm))).toBe(false);
    expect(
      coursServiUtilisable(
        avecTache({
          ...qcm,
          questions: [{ id: 'fb000099', question: 'Was?', reponse: 'Das', distracteurs: 'X' }],
        }),
      ),
    ).toBe(false);
    expect(
      coursServiUtilisable(
        avecTache({
          id: 'fa000009',
          genre: 'vrai-faux',
          consigne: 'Richtig?',
          affirmations: [{ id: 'fb000099', affirmation: 'Ja.', vrai: 'true' }],
        }),
      ),
    ).toBe(false);
    // Toute tâche a un identifiant, un genre et une consigne, même d'un genre inconnu.
    expect(coursServiUtilisable(avecTache({ id: 'fa000009', genre: 'futur' }))).toBe(false);
    expect(coursServiUtilisable(avecTache({ id: 'fa000009', consigne: 'Neu.' }))).toBe(false);
  });

  it('valeur_qui_n_est_pas_un_cours_refusee', () => {
    for (const valeur of [undefined, null, 'cours', 42, [], {}]) {
      expect(coursServiUtilisable(valeur), JSON.stringify(valeur)).toBe(false);
    }
    const cours = coursServiDeTest();
    expect(coursServiUtilisable({ ...cours, modules: [null] })).toBe(false);
    expect(coursServiUtilisable({ ...cours, modules: [{ id: 'sans-type' }] })).toBe(false);
  });
});

describe('versCoursServi', () => {
  it('cours_servi_sans_ce_qui_ne_regarde_que_le_serveur', () => {
    const [cours] = analyserContenus(exempleDeCours()).cours;
    const avecDerogation = {
      ...cours,
      derogationDiffusion: { motif: 'Motif', date: '2026-10-16' },
    };

    const servi = versCoursServi(avecDerogation);

    expect(Object.keys(servi).sort()).toEqual([
      'id',
      'langue',
      'leitner',
      'modules',
      'titre',
      'typesDeCarte',
    ]);
    expect(servi).toMatchObject({
      id: cours.id,
      titre: cours.titre,
      langue: cours.langue,
      typesDeCarte: cours.typesDeCarte,
      leitner: cours.leitner,
    });
    // Chaque module, tel quel, sans son `fichier`.
    expect(servi.modules).toEqual(cours.modules.map(({ fichier: _fichier, ...module }) => module));
    for (const module of servi.modules) expect(module).not.toHaveProperty('fichier');
    // Et ce que le client sait afficher.
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);
  });

  it('memoire_servie_telle_quelle_et_absente_sans_elle', () => {
    const [cours] = analyserContenus(exempleDeCours()).cours;
    expect(versCoursServi(cours)).not.toHaveProperty('memoire');

    const avecMemoire = { ...cours, memoire: { algorithme: 'fsrs' as const, retention: 0.85 } };
    const servi = versCoursServi(avecMemoire);
    expect(servi.memoire).toEqual({ algorithme: 'fsrs', retention: 0.85 });
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);
  });

  it('planning_servi_tel_quel_absent_sans_lui_et_jamais_bloquant', () => {
    const [cours] = analyserContenus(exempleDeCours()).cours;
    expect(versCoursServi(cours)).not.toHaveProperty('planning');

    const planning = {
      etapes: [{ titre: 'Woche 1', semaine: 1, genre: 'cours' as const, modules: ['aaaaaaaa'] }],
    };
    const servi = versCoursServi({ ...cours, planning });
    expect(servi.planning).toEqual(planning);
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);

    // Un planning que ce client ne comprend pas ne rend pas le cours inutilisable (A1-D9).
    const illisible = { ...coursServiDeTest(), planning: 42 };
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(illisible)))).toBe(true);
  });

  // Les trois clés nouvelles, du manifeste à ce que lit le client : une liste blanche qui en oublierait
  // une la perdrait sans erreur, et le cours resterait en Leitner.
  it('memoire_par_chapitre_traverse_du_yaml_au_client', () => {
    const poids = [...FSRS6_DEFAULT_WEIGHTS];
    const fichiers = modifier(
      exempleDeCours(),
      'essai/cours.yaml',
      'modules:\n',
      `memoire:\n  algorithme: "par-chapitre"\n  retention: 0.88\n  parametres: [${poids.join(', ')}]\n  examen: "2028-02-29"\n  chapitres: ["epas79zz"]\nmodules:\n`,
    );
    const { cours, erreurs } = analyserContenus(fichiers);
    expect(erreurs).toEqual([]);

    const servi = JSON.parse(JSON.stringify(versCoursServi(cours[0]))) as CoursServi;
    expect(servi.memoire).toEqual({
      algorithme: 'par-chapitre',
      retention: 0.88,
      parametres: poids,
      examen: '2028-02-29',
      chapitres: ['epas79zz'],
    });
    expect(coursServiUtilisable(servi)).toBe(true);
    expect(memoireDuCours(servi)).toEqual(servi.memoire);
  });

  it('langue_apprise_servie_et_lue_sans_rigueur_par_le_cours_prepare', () => {
    const [cours] = analyserContenus(exempleDeCours()).cours;
    expect(versCoursServi(cours)).not.toHaveProperty('langueApprise');
    const servi = versCoursServi({ ...cours, langue: 'fr', langueApprise: 'de' });
    expect(servi.langueApprise).toBe('de');
    expect(coursServiUtilisable({ ...servi, langueApprise: 'it' })).toBe(true);
    const unite = (x: CoursServi) => preparerCours(x).unites[0];
    expect(unite(servi).langueApprise).toBe('de');
    expect(unite({ ...servi, langueApprise: 'it' as 'de' })).not.toHaveProperty('langueApprise');
  });

  it('pose_des_cartes_servie_telle_quelle_absente_sans_elle_et_jamais_bloquante', () => {
    const [cours] = analyserContenus(exempleDeCours()).cours;
    const sans = versCoursServi(cours);
    expect(sans).not.toHaveProperty('poseDesCartes');
    expect(poseDuCours(sans)).toBe('ecrite');

    const servi = versCoursServi({ ...cours, poseDesCartes: 'retournee' });
    expect(servi.poseDesCartes).toBe('retournee');
    expect(poseDuCours(servi)).toBe('retournee');
    expect(poseDuCours({ ...servi, poseDesCartes: 'ecrite' })).toBe('ecrite');
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);

    // Une valeur d'une version suivante : l'écrite, et le cours reste admis.
    for (const inconnue of ['orale', 42, null, { pose: 'ecrite' }]) {
      const illisible = { ...coursServiDeTest(), poseDesCartes: inconnue } as unknown as CoursServi;
      expect(coursServiUtilisable(JSON.parse(JSON.stringify(illisible))), String(inconnue)).toBe(
        true,
      );
      expect(poseDuCours(illisible), String(inconnue)).toBe('ecrite');
    }
  });

  it('pose_des_cartes_traverse_du_yaml_au_client', () => {
    const fichiers = modifier(
      exempleDeCours(),
      'essai/cours.yaml',
      'modules:\n',
      'pose_des_cartes: "retournee"\nmodules:\n',
    );
    const { cours, erreurs } = analyserContenus(fichiers);
    expect(erreurs).toEqual([]);
    const servi = JSON.parse(JSON.stringify(versCoursServi(cours[0]))) as CoursServi;
    expect(poseDuCours(servi)).toBe('retournee');
  });

  it('rebelles_servie_telle_quelle_absente_sans_elle_et_jamais_bloquante', () => {
    const [cours] = analyserContenus(exempleDeCours()).cours;
    const sans = versCoursServi(cours);
    expect(sans).not.toHaveProperty('rebelles');
    expect(seuilDesRebelles(sans)).toBe(5);

    const servi = versCoursServi({ ...cours, rebelles: { fautes: 3 } });
    expect(servi.rebelles).toEqual({ fautes: 3 });
    expect(seuilDesRebelles(servi)).toBe(3);
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);

    // Une valeur d'une version suivante : le seuil par défaut, et le cours reste admis.
    for (const inconnue of ['trois', 42, null, { fautes: '3' }, { fautes: 99 }]) {
      const illisible = { ...coursServiDeTest(), rebelles: inconnue } as unknown as CoursServi;
      expect(coursServiUtilisable(JSON.parse(JSON.stringify(illisible))), String(inconnue)).toBe(
        true,
      );
      expect(seuilDesRebelles(illisible), String(inconnue)).toBe(5);
    }
  });

  it('rebelles_traverse_du_yaml_au_client', () => {
    const fichiers = modifier(
      exempleDeCours(),
      'essai/cours.yaml',
      'modules:\n',
      'rebelles:\n  fautes: 6\nmodules:\n',
    );
    const { cours, erreurs } = analyserContenus(fichiers);
    expect(erreurs).toEqual([]);
    const servi = JSON.parse(JSON.stringify(versCoursServi(cours[0]))) as CoursServi;
    expect(seuilDesRebelles(servi)).toBe(6);
  });

  it('planning_traverse_du_yaml_au_client', () => {
    const planning = [
      'planning:',
      '  etapes:',
      '    - titre: "Woche 1"',
      '      semaine: 1',
      '      modules: ["epas79zz"]',
      '    - titre: "Wiederholung"',
      '      semaine: 2',
      '      genre: "revision"',
      '      modules: []',
      'modules:',
      '',
    ].join('\n');
    const fichiers = modifier(exempleDeCours(), 'essai/cours.yaml', 'modules:\n', planning);
    const { cours, erreurs } = analyserContenus(fichiers);
    expect(erreurs).toEqual([]);

    const servi = JSON.parse(JSON.stringify(versCoursServi(cours[0]))) as CoursServi;
    expect(coursServiUtilisable(servi)).toBe(true);
    expect(planningDuCours(servi)).toStrictEqual({
      etapes: [
        { titre: 'Woche 1', semaine: 1, genre: 'cours', modules: ['epas79zz'] },
        { titre: 'Wiederholung', semaine: 2, genre: 'revision', modules: [] },
      ],
    });
  });

  it('manuels_servis_et_cles_des_modules_sans_leur_fichier', () => {
    const [sans] = analyserContenus(exempleDeCours()).cours;
    expect(versCoursServi(sans)).not.toHaveProperty('manuels');

    const { cours, erreurs } = analyserContenus(exempleAvecManuels());
    expect(erreurs).toEqual([]);
    const servi = versCoursServi(cours[0]);
    expect(servi.manuels).toStrictEqual([
      { id: ID_MANUEL_ALPHA, titre: 'Lehrbuch Alpha' },
      { id: ID_MANUEL_BETA, titre: 'Lehrbuch Beta' },
    ]);
    expect(servi.modules).toStrictEqual(
      cours[0].modules.map(({ fichier: _fichier, ...module }) => module),
    );
    const cartes = servi.modules.filter((module) => module.type === 'cartes');
    expect(cartes.map((module) => [module.manuel, module.chapitre, module.unit])).toEqual([
      [ID_MANUEL_ALPHA, 2, 1],
      [ID_MANUEL_BETA, 1, 2],
    ]);
    const schema = servi.modules.find((module) => module.type === 'schema');
    expect(schema).toHaveProperty('manuel', ID_MANUEL_ALPHA);
    // Un module sans ces clés ne les sert pas, même `undefined`.
    for (const module of versCoursServi(sans).modules) {
      for (const cle of ['manuel', 'chapitre', 'unit']) expect(module).not.toHaveProperty(cle);
    }
  });

  it('manuels_servis_champ_par_champ_sans_cle_de_trop', () => {
    const { cours } = analyserContenus(exempleAvecManuels());
    const manuels = [
      { id: ID_MANUEL_ALPHA, titre: 'Lehrbuch Alpha', en_trop: 'x' },
    ] as unknown as Manuel[];
    const servi = versCoursServi({ ...cours[0], manuels });
    expect(servi.manuels).toStrictEqual([{ id: ID_MANUEL_ALPHA, titre: 'Lehrbuch Alpha' }]);
  });

  it('manuels_et_cles_bien_ou_mal_formes_ne_bloquent_jamais_le_client', () => {
    const { cours } = analyserContenus(exempleAvecManuels());
    const servi = JSON.parse(JSON.stringify(versCoursServi(cours[0])));
    expect(coursServiUtilisable(servi)).toBe(true);

    const mal = {
      ...servi,
      manuels: 42,
      modules: servi.modules.map((module: Record<string, unknown>) => {
        if (module.type === 'cartes') return { ...module, manuel: 7, chapitre: 'x', unit: [] };
        return module.type === 'schema' ? { ...module, manuel: [] } : module;
      }),
    };
    expect(coursServiUtilisable(mal)).toBe(true);
  });

  it('cours_sans_memoire_servi_comme_avant', () => {
    const [cours] = analyserContenus(exempleDeCours()).cours;
    expect(Object.keys(versCoursServi(cours))).toEqual([
      'id',
      'titre',
      'langue',
      'typesDeCarte',
      'leitner',
      'modules',
    ]);
  });

  it('memoire_aux_cles_nouvelles_invalides_ignoree_sans_refuser_le_cours', () => {
    const poids = [...FSRS6_DEFAULT_WEIGHTS];
    for (const memoire of [
      { algorithme: 'par-chapitre', retention: 0.9 },
      { algorithme: 'par-chapitre', retention: 0.9, chapitres: [] },
      { algorithme: 'fsrs', retention: 0.9, parametres: poids.slice(1) },
      { algorithme: 'fsrs', retention: 0.9, examen: '2027-02-30' },
    ]) {
      const cours = { ...coursServiDeTest(), memoire } as unknown as CoursServi;
      expect(coursServiUtilisable(cours), JSON.stringify(memoire)).toBe(true);
      expect(memoireDuCours(cours), JSON.stringify(memoire)).toBeUndefined();
    }
  });

  // La liste blanche (`moduleServi`) sert ce que servait la liste noire : tout, sauf `fichier`.
  // `toStrictEqual` distingue une clé absente d'une clé `undefined`.
  it('liste_blanche_sert_ce_que_servait_la_liste_noire', () => {
    const [cours] = analyserContenus(exempleDeCours()).cours;

    expect(versCoursServi(cours).modules).toStrictEqual(
      cours.modules.map(({ fichier: _fichier, ...module }) => module),
    );
  });
});

const AIDES = {
  avant: 'reponses: ["proto"]',
  apres: 'reponses: ["proto"]\n    aide: "Kleiner Merksatz"\n    confondu_avec: "rzbyrqna"',
};

function carteServieDe(servi: CoursServi, id: string) {
  return servi.modules
    .flatMap((module) => (module.type === 'cartes' ? module.cartes : []))
    .find((carte) => carte.id === id);
}

it('aide_et_confondu_avec_servis_pour_la_carte_qui_les_porte_et_pour_elle_seule', () => {
  const fichiers = modifier(
    exempleDeCours(),
    'essai/cartes/02-vorsilben.yaml',
    AIDES.avant,
    AIDES.apres,
  );
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  const servi = JSON.parse(JSON.stringify(versCoursServi(cours[0]))) as CoursServi;

  expect(carteServieDe(servi, '4g84caqa')).toMatchObject({
    aide: 'Kleiner Merksatz',
    confonduAvec: 'rzbyrqna',
  });
  for (const cle of ['aide', 'confonduAvec']) {
    expect(carteServieDe(servi, 'rzbyrqna')).not.toHaveProperty(cle);
  }
  // L'application précachée de la version précédente reçoit ces champs sans les connaître.
  expect(coursServiUtilisable(servi)).toBe(true);
});

it('emploie_est_servi_pour_la_carte_qui_le_porte_ni_public_ni_acquis', () => {
  const fichiers = modifier(
    exempleDeCours(),
    'essai/cartes/02-vorsilben.yaml',
    AIDES.avant,
    `${AIDES.avant}\n    emploie: ["rzbyrqna"]`,
  );
  const cles = 'public: "Wer gerne übt"\nacquis: ["Organ"]\nmodules:\n';
  modifier(fichiers, 'essai/cours.yaml', 'modules:\n', cles);
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  const servi = JSON.parse(JSON.stringify(versCoursServi(cours[0]))) as CoursServi;
  const carte = carteServieDe(servi, '4g84caqa') as unknown as Record<string, unknown>;
  expect(carte.emploie).toEqual(['rzbyrqna']);

  // Une valeur que ce client ne lit pas ne bloque ni la garde ni la préparation (N2-D1).
  for (const illisible of [null, 42, 'x', { id: 'x' }]) {
    carte.emploie = illisible;
    expect(coursServiUtilisable(servi)).toBe(true);
    expect(() => preparerCours(servi)).not.toThrow();
  }

  // Sans cette clé, l'application reçoit, à l'octet près, le cours d'avant : les autres cartes n'en
  // portent aucune, et `public` et `acquis` restent à l'auteur (N1-D8).
  delete carte.emploie;
  const [sans] = analyserContenus(exempleDeCours()).cours;
  expect(JSON.stringify(servi)).toBe(JSON.stringify(versCoursServi(sans)));
});

it('une_aide_qui_n_est_pas_un_texte_ne_bloque_pas_le_client', () => {
  const fichiers = modifier(
    exempleDeCours(),
    'essai/cartes/02-vorsilben.yaml',
    AIDES.avant,
    AIDES.apres,
  );
  const [cours] = analyserContenus(fichiers).cours;
  const servi = JSON.parse(JSON.stringify(versCoursServi(cours))) as CoursServi;
  const carte = carteServieDe(servi, '4g84caqa') as unknown as Record<string, unknown>;
  carte.aide = 42;
  carte.confonduAvec = { id: 'x' };

  expect(coursServiUtilisable(servi)).toBe(true);
});

it('distracteurs_et_seuil_servis_et_leur_valeur_illisible_ne_bloque_pas_le_client', () => {
  const avecDistracteurs = modifier(
    exempleDeCours(),
    'essai/cartes/02-vorsilben.yaml',
    AIDES.avant,
    'reponses: ["proto"]\n    distracteurs: { recto: ["meta-"], verso: ["zuletzt"] }',
  );
  const { cours, erreurs } = analyserContenus(
    modifier(
      avecDistracteurs,
      'essai/examen.yaml',
      'seuil_chapitre: 0.6',
      'seuil_chapitre: 0.6\nseuil_note_4: 0.55',
    ),
  );
  expect(erreurs).toEqual([]);
  const servi = JSON.parse(JSON.stringify(versCoursServi(cours[0]))) as CoursServi;
  const carte = carteServieDe(servi, '4g84caqa') as unknown as Record<string, unknown>;
  const examen = servi.modules.find((module) => module.type === 'examen') as unknown as Record<
    string,
    unknown
  >;

  expect(carte.distracteurs).toEqual({ recto: ['meta-'], verso: ['zuletzt'] });
  expect(carteServieDe(servi, 'rzbyrqna')).not.toHaveProperty('distracteurs');
  expect(examen.seuilNote4).toBe(0.55);
  expect(coursServiUtilisable(servi)).toBe(true);

  for (const illisible of [null, 42, 'x', { recto: 3 }]) {
    carte.distracteurs = illisible;
    examen.seuilNote4 = illisible;
    expect(coursServiUtilisable(servi)).toBe(true);
    expect(() => preparerCours(servi)).not.toThrow();
  }
});

/** Les éléments de feuille du cours servi, par identifiant. */
function elementsDeFeuille(servi: CoursServi): Map<string, Record<string, unknown>> {
  const elements = new Map<string, Record<string, unknown>>();
  for (const module of servi.modules) {
    if (module.type !== 'feuille') continue;
    for (const partie of module.parties) {
      for (const tache of partie.taches) {
        const liste = (
          'paires' in tache
            ? tache.paires
            : 'questions' in tache
              ? tache.questions
              : 'phrases' in tache
                ? tache.phrases
                : []
        ) as { id: string }[];
        for (const element of liste) elements.set(element.id, element as Record<string, unknown>);
      }
    }
  }
  return elements;
}

it('explications_servies_pour_l_element_qui_les_porte_et_pour_lui_seul', () => {
  const { cours, erreurs } = analyserContenus(exempleAvecExplications());
  expect(erreurs).toEqual([]);
  const servi = versCoursServi(cours[0]);

  // Rien n'est partagé avec le modèle : l'objet des distracteurs est une copie.
  const question = elementsDeFeuille(servi).get('x9wzygy4');
  const duModele = cours[0].modules
    .flatMap((module) => (module.type === 'feuille' ? module.parties : []))
    .flatMap((partie) => partie.taches)
    .flatMap((tache) => (tache.genre === 'qcm' ? tache.questions : []))
    .find((q) => q.id === 'x9wzygy4');
  expect(question?.explicationsDistracteurs).toStrictEqual(duModele?.explicationsDistracteurs);
  expect(question?.explicationsDistracteurs).not.toBe(duModele?.explicationsDistracteurs);

  const apresJson = JSON.parse(JSON.stringify(servi)) as CoursServi;
  const elements = elementsDeFeuille(apresJson);
  expect(elements.get('x9wzygy4')).toMatchObject({
    explication: EXPLICATIONS_D_ESSAI.question,
    explicationsDistracteurs: EXPLICATIONS_D_ESSAI.distracteur,
  });
  expect(elements.get('4bc2tbhe')).toMatchObject({ explication: EXPLICATIONS_D_ESSAI.paire });
  expect(elements.get('ymn0s16n')).toMatchObject({ explication: EXPLICATIONS_D_ESSAI.phrase });
  const paireSans = elements.get('m68hg1re');
  expect(paireSans).toBeDefined();
  expect(paireSans).not.toHaveProperty('explication');
  expect(coursServiUtilisable(apresJson)).toBe(true);
});

it('une_explication_qui_n_est_pas_un_texte_ne_bloque_pas_le_client', () => {
  let cours = coursAvecChampsDElement(coursServiDeTest(), 'fb000007', {
    explication: 42,
    explicationsDistracteurs: 'x',
  });
  cours = coursAvecChampsDElement(cours, 'fb000010', { explication: { a: 1 } });
  cours = coursAvecChampsDElement(cours, 'fb000001', { explication: [] });
  expect(coursServiUtilisable(JSON.parse(JSON.stringify(cours)))).toBe(true);
});

it('variantes_servies_en_copie_pour_la_seule_phrase_qui_les_porte', () => {
  const { cours, erreurs } = analyserContenus(exempleAvecVariantes());
  expect(erreurs).toEqual([]);
  const servi = versCoursServi(cours[0]);
  expect(elementsDeFeuille(servi).get('ymn0s16n')).toMatchObject({ variantes: VARIANTES_D_ESSAI });
  expect(
    elementsDeFeuille(versCoursServi(analyserContenus(exempleDeCours()).cours[0])).get('ymn0s16n'),
  ).not.toHaveProperty('variantes');
  expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);
});

it('ordre_libre_et_graphie_exacte_servis_a_la_seule_phrase_qui_les_porte', () => {
  const cles = '\n            ordre_libre: true\n            exacte: true';
  const phrase = (contenus: Map<string, string>) =>
    elementsDeFeuille(versCoursServi(analyserContenus(contenus).cours[0])).get('ymn0s16n');
  const avec = phrase(exempleAvecVariantes(`[["Ende oben"], []]${cles}`));
  expect(avec).toMatchObject({ ordreLibre: true, exacte: true });
  const sans = phrase(exempleAvecVariantes());
  expect(sans).not.toHaveProperty('ordreLibre');
  expect(sans).not.toHaveProperty('exacte');
});

it('variantes_illisibles_ne_bloquent_pas_le_client', () => {
  const cours = coursAvecChampsDElement(coursServiDeTest(), 'fb000011', { variantes: 42 });
  expect(coursServiUtilisable(JSON.parse(JSON.stringify(cours)))).toBe(true);
});

it('cours_de_test_avec_explications_utilisable', () => {
  const cours = coursAvecExplications(coursServiDeTest());
  expect(coursServiUtilisable(JSON.parse(JSON.stringify(cours)))).toBe(true);
  expect(elementsDeFeuille(cours).get('fb000007')).toMatchObject(EXPLICATIONS_DE_TEST.fb000007);
});

/** Le cours d'essai servi, avec sa fiche à venir (F4-S2), et cette fiche telle qu'elle est servie. */
function servirAvecFicheAVenir() {
  const [cours] = analyserContenus(exempleAvecFicheAVenir()).cours;
  const servi = versCoursServi(cours);
  const fiche = servi.modules.find((module) => module.type === 'feuille-a-venir');
  if (fiche === undefined) throw new Error('pas de fiche à venir servie');
  return { cours, servi, fiche };
}

/** Le cours servi, dont la fiche à venir est remplacée par ce que rend `changer`. */
function avecFicheChangee(changer: (fiche: Record<string, unknown>) => unknown) {
  const { servi } = servirAvecFicheAVenir();
  return {
    ...servi,
    modules: servi.modules.map((module) =>
      module.type === 'feuille-a-venir' ? changer(JSON.parse(JSON.stringify(module))) : module,
    ),
  };
}

describe('la fiche à venir servie (F4-S2)', () => {
  it('fiche_a_venir_servie_telle_que_le_modele_sans_le_fichier_choix_dans_l_ordre', () => {
    const { cours, fiche } = servirAvecFicheAVenir();
    const modele = cours.modules.find((module) => module.type === 'feuille-a-venir');
    const { fichier: _fichier, ...sansFichier } = modele ?? {};
    expect(fiche).toStrictEqual(sansFichier);
    if (fiche.type !== 'feuille-a-venir') throw new Error('type');
    const qcm = fiche.parties[1].taches[0];
    if (qcm.genre !== 'qcm') throw new Error('genre');
    expect(qcm.questions[0].options).toEqual([
      'die Musterhüllenwand',
      'die Probekernzone',
      'der Probefaserstrang',
      'der Musterpol',
    ]);
  });

  it('cours_qui_porte_une_fiche_a_venir_utilisable', () => {
    const { servi } = servirAvecFicheAVenir();
    expect(coursServiUtilisable(servi)).toBe(true);
    expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);
  });

  it('fiche_a_venir_mal_formee_refusee', () => {
    const premiereTache = (fiche: Record<string, unknown>) =>
      (fiche.parties as { taches: Record<string, unknown>[] }[])[0].taches[0];
    const qcm = (fiche: Record<string, unknown>) =>
      (fiche.parties as { taches: Record<string, unknown>[] }[])[1].taches[0];
    for (const [nom, changer] of [
      ['sans parties', (fiche: Record<string, unknown>) => ({ ...fiche, parties: undefined })],
      ['sans numéro', (fiche: Record<string, unknown>) => ({ ...fiche, numero: '2' })],
      [
        'des cibles qui ne sont pas une liste',
        (fiche: Record<string, unknown>) => {
          premiereTache(fiche).cibles = 'x';
          return fiche;
        },
      ],
      [
        'une paire sans terme',
        (fiche: Record<string, unknown>) => {
          premiereTache(fiche).paires = [{ id: 'q2ave001' }];
          return fiche;
        },
      ],
      [
        'des options qui ne sont pas une liste',
        (fiche: Record<string, unknown>) => {
          (qcm(fiche).questions as Record<string, unknown>[])[0].options = 'x';
          return fiche;
        },
      ],
      [
        'une tâche sans consigne',
        (fiche: Record<string, unknown>) => {
          delete premiereTache(fiche).consigne;
          return fiche;
        },
      ],
    ] as const) {
      expect(coursServiUtilisable(avecFicheChangee(changer)), nom).toBe(false);
    }
  });

  it('fiche_a_venir_d_un_genre_inconnu_reste_utilisable', () => {
    const futur = { id: 'fa000009', genre: 'futur', consigne: 'Neu.', karten: [{ id: 'x' }] };
    const avecFutur = avecFicheChangee((fiche) => ({
      ...fiche,
      parties: [...(fiche.parties as unknown[]), { titre: 'Teil E', taches: [futur] }],
    }));
    expect(coursServiUtilisable(avecFutur)).toBe(true);
  });

  it('preparer_cours_ne_montre_pas_la_fiche_a_venir', () => {
    // La version N ne la montre nulle part : `feuilles` ne garde que les feuilles corrigées.
    const prepare = preparerCours(servirAvecFicheAVenir().servi);
    expect(prepare.feuilles.map((feuille) => feuille.id)).toEqual(['9wjxv82j']);
    // Ni ses éléments parmi les unités qui peuvent recevoir une réponse (décision 8).
    expect([...prepare.unitesConnues].filter((id) => id.startsWith('q2av'))).toEqual([]);
  });
});

describe('la fiche à venir servie, chaque genre contrôlé (F4-D7)', () => {
  /** La tâche `n` de la partie `p` de la fiche servie. */
  const tacheDe = (fiche: Record<string, unknown>, p: number, n: number) =>
    (fiche.parties as { taches: Record<string, unknown>[] }[])[p].taches[n];
  /** Retire `cle` du premier élément de la liste `liste` de la tâche (p, n). */
  const sansCle =
    (p: number, n: number, liste: string, cle: string) => (fiche: Record<string, unknown>) => {
      delete (tacheDe(fiche, p, n)[liste] as Record<string, unknown>[])[0][cle];
      return fiche;
    };

  it.each([
    ['appariement, une paire sans id', sansCle(0, 0, 'paires', 'id')],
    ['classement, un élément sans terme', sansCle(0, 1, 'elements', 'terme')],
    ['qcm, une question sans texte', sansCle(1, 0, 'questions', 'question')],
    ['vrai-faux, une affirmation sans texte', sansCle(1, 1, 'affirmations', 'affirmation')],
    ['trous, une phrase sans texte', sansCle(2, 0, 'phrases', 'texte')],
    ['orthographe, un mot sans forme fautive', sansCle(2, 1, 'mots', 'fautif')],
    ['ouverte, une question sans texte', sansCle(3, 0, 'questions', 'question')],
    [
      'classement sans catégories',
      (fiche: Record<string, unknown>) => {
        delete tacheDe(fiche, 0, 1).categories;
        return fiche;
      },
    ],
    [
      'trous, une liste qui n’en est pas une',
      (fiche: Record<string, unknown>) => {
        tacheDe(fiche, 2, 0).liste = 'x';
        return fiche;
      },
    ],
    ['une fiche sans titre', ({ titre: _titre, ...fiche }: Record<string, unknown>) => fiche],
    [
      'une partie sans titre',
      (fiche: Record<string, unknown>) => {
        delete (fiche.parties as Record<string, unknown>[])[0].titre;
        return fiche;
      },
    ],
  ] as const)('fiche_a_venir_refusee : %s', (_nom, changer) => {
    expect(coursServiUtilisable(avecFicheChangee(changer))).toBe(false);
  });

  it('fiche_a_venir_aux_trous_sans_liste_servie_sans_la_cle', () => {
    const [cours] = analyserContenus(
      exempleAvecFicheAVenir(
        FICHE_A_VENIR.replace('        liste: ["ganz weit aussen", "ganz weit innen"]\n', ''),
      ),
    ).cours;
    const fiche = versCoursServi(cours).modules.find((module) => module.type === 'feuille-a-venir');
    if (fiche?.type !== 'feuille-a-venir') throw new Error('pas de fiche à venir');
    expect(fiche.parties[2].taches[0]).not.toHaveProperty('liste');
    expect(coursServiUtilisable(versCoursServi(cours))).toBe(true);
  });
});
