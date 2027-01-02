import { expect, it } from 'vitest';
import type { Module } from './contenu/modele.js';
import { coursServiDeTest } from './cours/cours.fixture.js';
import { elementsSignalables, MOTIFS, schemaSignalement } from './signalements.js';

const ID = '3f0c1b52-6a1e-4c55-9d5e-2b8f0a7c4d11';
const SIGNALEMENT = { id: ID, element: 'c1000001', motif: 'reponse_fausse' };

/** Les modules du cours de test, avec un fichier inventé, tiré de leur identifiant. */
function modules(): Module[] {
  return coursServiDeTest().modules.map(
    (module) => ({ ...module, fichier: `essai/${module.id}.yaml` }) as Module,
  );
}

it('les_motifs_sont_une_liste_fermee', () => {
  expect(MOTIFS).toEqual([
    'reponse_fausse',
    'reponse_refusee',
    'question_confuse',
    'faute_de_frappe',
    'autre',
  ]);
});

it('le_schema_accepte_chaque_motif', () => {
  for (const motif of MOTIFS) {
    const lu = schemaSignalement.safeParse({ ...SIGNALEMENT, motif });
    expect(lu.success && lu.data, motif).toEqual({ ...SIGNALEMENT, motif });
  }
});

it('le_schema_refuse_le_reste', () => {
  for (const [cas, valeur] of [
    ['un texte libre', { ...SIGNALEMENT, texte: 'à moi' }],
    ['une personne', { ...SIGNALEMENT, personne: ID }],
    ['un motif inconnu', { ...SIGNALEMENT, motif: 'illisible' }],
    ['un id qui n’est pas un UUID', { ...SIGNALEMENT, id: 'un' }],
    [
      'un UUID v7, qui porte l’heure',
      { ...SIGNALEMENT, id: '019a0f3e-7c11-7a55-8d5e-2b8f0a7c4d11' },
    ],
    ['un élément mal formé', { ...SIGNALEMENT, element: 'c1000001:inverse' }],
    ['sans élément', { id: ID, motif: 'autre' }],
  ] as const) {
    expect(schemaSignalement.safeParse(valeur).success, cas).toBe(false);
  }
});

it('les_elements_signalables_sont_ceux_qu_une_question_pose', () => {
  const elements = elementsSignalables(modules());

  expect([...elements.keys()]).toEqual([
    ...['c1000001', 'c1000002', 'c1000003', 'c1000004', 'c1000005', 'c1000006', 'c1000007'],
    'c1000008',
    ...['c2000001', 'c2000002', 'c2000003', 'c2000004', 'c2000005'],
    ...['w0000001', 'w0000002', 'w0000003'],
    ...['q0000001', 'q0000002', 'q0000003', 'q0000004', 'q0000005'],
    ...['t1000001', 'j1000001', 'j1000002', 'k1000001', 't1000002', 'j1000003', 'j1000004'],
    ...['e1000001', 'e1000002', 'e1000003', 'e2000001', 'e2000002'],
    ...['fb000001', 'fb000002', 'fb000003', 'fb000004', 'fb000005', 'fb000006', 'fb000007'],
    ...['fb000008', 'fb000009', 'fb000010', 'fb000011', 'fb000012', 'fb000013'],
  ]);
});

it('chaque_sorte_d_element_dit_son_texte_sa_reponse_et_son_fichier', () => {
  const elements = elementsSignalables(modules());

  for (const [id, module, texte, reponse] of [
    ['c1000001', 'mc000001', 'Herz', 'Organ im Brustkorb'],
    ['w0000001', 'mm000001', 'Gastritis', 'Schmerz im Oberbauch'],
    ['q0000001', 'sc000001', 'Das Musterorgan: Oberpol', 'oberes Ende'],
    ['t1000001', 'te000001', 'Bericht 1'],
    ['j1000001', 'te000001', 'Bericht 1: EL', 'Esslöffel'],
    ['k1000001', 'te000001', 'Was kommt in die Pfanne?', 'Butter'],
    ['e1000001', 'ex000001', '___ Musterus', 'der'],
    ['fb000001', 'fe000001', 'Herz', 'Organ im Brustkorb'],
    ['fb000004', 'fe000001', 'tachy-', 'Tempo'],
    ['fb000007', 'fe000001', 'Was bedeutet hyper-?', 'über dem Mass'],
    ['fb000008', 'fe000001', 'Die Milz filtert das Blut.', 'vrai'],
    [
      'fb000009',
      'fe000001',
      'Der Magen ist ein paariges Organ.',
      'faux : Der Magen ist ein Hohlorgan.',
    ],
    ['fb000010', 'fe000001', 'Das ___ hat vier Kammern, die ___ bildet den Harn.', 'Herz · Niere'],
    ['fb000012', 'fe000001', 'Tachykardi', 'Tachykardie'],
    ['fb000013', 'fe000001', 'Wozu dient die Leber?', 'Sie verarbeitet Nährstoffe.'],
  ]) {
    // Un texte annoté entier n'a pas de réponse : la clé manque.
    expect(elements.get(id), id).toStrictEqual({
      fichier: `essai/${module}.yaml`,
      texte,
      ...(reponse === undefined ? {} : { reponse }),
    });
  }
});

it('une_fiche_a_venir_n_a_rien_a_signaler', () => {
  const aVenir: Module = {
    type: 'feuille-a-venir',
    id: 'fv000001',
    fichier: 'essai/a-venir.yaml',
    numero: 2,
    titre: 'Unit 2 – Übungsblatt',
    parties: [
      {
        titre: 'Teil A',
        taches: [
          {
            id: 'fv000002',
            genre: 'orthographe',
            consigne: 'Korrigieren Sie.',
            mots: [{ id: 'fv000003', fautif: 'Hertz' }],
          },
        ],
      },
    ],
  };

  expect(elementsSignalables([aVenir]).size).toBe(0);
});

it('une_regle_composee_se_signale_par_son_libelle', () => {
  const exercices = modules().find((module) => module.type === 'exercices');
  if (exercices?.type !== 'exercices') throw new Error('le cours a des exercices');
  const compose = { id: 'gr000001', invite: '', reponse: '', places: [], fautes: [] };
  const familles = exercices.familles.slice(0, 1).map((famille) => ({ ...famille, compose }));

  // Une phrase composée n'a pas d'identifiant : le signalement nomme sa règle, sans réponse.
  expect(elementsSignalables([{ ...exercices, familles }]).get('gr000001')).toStrictEqual({
    fichier: exercices.fichier,
    texte: exercices.familles[0]?.libelle,
  });
});
