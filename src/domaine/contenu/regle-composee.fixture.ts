import { exempleDeCours, modifier } from './exemple.fixture.js';

/* Un cours dont une famille d'exercices compose ses phrases (lot LG6), pour les tests. */

export const CHAPITRE_1 = 'epas79zz';
export const EXERCICES = 'essai/exercices.yaml';
const LA_FAMILLE = '    libelle: "Artikel"\n';

export const outils = Array.from({ length: 15 }, (_, n) => `Werkzeug ${n}`);

/** Deux débuts, quinze outils : trente phrases. Chaque morceau se remplace dans un test. */
export const compose = {
  id: 'gr0zzzz1',
  invite: '{debut} ___ {nom}.',
  reponse: '{nom.article}',
  formes: { f: { article: 'die', autre: 'der' } } as Record<string, Record<string, string>>,
  places: {
    debut: [{ texte: 'Hier ist' }, { texte: 'Dort ist' }],
    nom: outils.map((texte) => ({ texte, forme: 'f' })),
  } as Record<string, Record<string, unknown>[]>,
  fautes: [
    {
      code: 'genre',
      nom: 'das falsche Geschlecht',
      reponses: ['{nom.autre}'],
      explication: '{nom} ist weiblich.',
    },
  ],
};

export type Compose = typeof compose;

/** Le contenu d'exemple, sa première famille composée ; le JSON est du YAML. */
export function contenuQuiCompose(
  champs: Partial<Compose> = {},
  etape = `    etape: "${CHAPITRE_1}"\n`,
) {
  const avecPlanning = modifier(
    exempleDeCours(),
    'essai/cours.yaml',
    'modules:\n',
    `planning:\n  etapes:\n    - titre: "Woche 1"\n      semaine: 1\n      modules: ["${CHAPITRE_1}"]\nmodules:\n`,
  );
  const regle = JSON.stringify({ ...compose, ...champs });
  const verrou = avecPlanning.get('ids.lock') ?? '';
  avecPlanning.set('ids.lock', `${verrou}${compose.id}\n`);
  return modifier(
    avecPlanning,
    EXERCICES,
    LA_FAMILLE,
    `${LA_FAMILLE}${etape}    compose: ${regle}\n`,
  );
}
