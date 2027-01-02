import { expect, it } from 'vitest';
import { versCoursServi } from '../cours/servi.js';
import { analyserContenus } from './analyse.js';
import { exempleDeCours, modifier } from './exemple.fixture.js';

/*
 * Les deux clés du lot LG5 : l'étape d'une famille d'exercices, et la partie d'une fiche qui enseigne
 * la règle de la semaine.
 */

const CHAPITRE_1 = 'epas79zz';
const EXERCICES = 'essai/exercices.yaml';
const FEUILLE = 'essai/feuille.yaml';
const LA_FAMILLE = '    libelle: "Artikel"\n';
const LA_PARTIE = '  - titre: "Teil A: Zuordnungsaufgaben"\n';

const avecPlanning = () =>
  modifier(
    exempleDeCours(),
    'essai/cours.yaml',
    'modules:\n',
    `planning:\n  etapes:\n    - titre: "Woche 1"\n      semaine: 1\n      modules: ["${CHAPITRE_1}"]\nmodules:\n`,
  );

const avecEtape = (etape: string, fichiers = avecPlanning()) =>
  modifier(fichiers, EXERCICES, LA_FAMILLE, `${LA_FAMILLE}    etape: ${etape}\n`);

const avecRegle = (regle: string) =>
  modifier(exempleDeCours(), FEUILLE, LA_PARTIE, `${LA_PARTIE}    regle: ${regle}\n`);

/** Les familles et les parties du cours lu, puis du cours servi. */
function luEtServi(fichiers: Map<string, string>) {
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  return [cours[0].modules, versCoursServi(cours[0]).modules].map((modules) => ({
    familles: modules.flatMap((m) => (m.type === 'exercices' ? m.familles : [])),
    parties: modules.flatMap((m) => (m.type === 'feuille' ? m.parties : [])),
  }));
}

it('l_etape_d_une_famille_et_sa_regle_sont_lues_et_servies', () => {
  for (const { familles } of luEtServi(avecEtape(`"${CHAPITRE_1}"`))) {
    expect(familles[0]).toMatchObject({
      code: 'artikel',
      regle: 'Die Endung bestimmt das Geschlecht.',
      etape: CHAPITRE_1,
    });
    expect(Object.keys(familles[1]).sort()).toEqual(['code', 'exercices', 'libelle']);
  }
});

it('une_famille_sans_etape_se_lit_et_se_sert_comme_avant', () => {
  for (const { familles } of luEtServi(avecPlanning())) {
    for (const famille of familles) {
      expect(Object.keys(famille).sort()).toEqual(['code', 'exercices', 'libelle']);
    }
  }
});

it('la_partie_qui_enseigne_la_regle_est_lue_et_servie', () => {
  for (const { parties } of luEtServi(avecRegle('true'))) {
    expect(parties[0]).toMatchObject({ titre: 'Teil A: Zuordnungsaufgaben', regle: true });
    expect(Object.keys(parties[1]).sort()).toEqual(['taches', 'titre']);
  }
});

it('une_etape_que_le_planning_ne_cite_pas_est_refusee', () => {
  const refus = [
    {
      fichier: EXERCICES,
      lieu: 'familles[0].etape',
      message: 'Aucune étape du planning ne cite ce module.',
    },
  ];
  // Un module du cours, mais qu'aucune étape ne cite.
  expect(analyserContenus(avecEtape('"v1xmwpyr"')).erreurs).toEqual(refus);
  // Et un cours sans planning, qui n'a pas d'étape.
  expect(analyserContenus(avecEtape(`"${CHAPITRE_1}"`, exempleDeCours())).erreurs).toEqual(refus);
});

it('une_partie_dit_regle_true_ou_rien', () => {
  const { erreurs } = analyserContenus(avecRegle('false'));
  expect(erreurs).toMatchObject([{ fichier: FEUILLE, lieu: 'parties[0].regle' }]);
});
