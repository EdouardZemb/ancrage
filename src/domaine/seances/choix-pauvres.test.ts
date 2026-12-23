import { expect, it } from 'vitest';
import { analyserContenus } from '../contenu/analyse.js';
import type { ErreurContenu } from '../contenu/erreurs.js';
import { exempleAvecFicheAVenir, exempleDeCours, modifier } from '../contenu/exemple.fixture.js';
import { avertissementsDeChoix } from './choix-pauvres.js';

/* Le cours d'essai, factice, a peu de cartes : il est lui-même pauvre, sauf où un test le change. */

const CARTES_1 = 'essai/cartes/01-grundbegriffe.yaml';
const CARTES_2 = 'essai/cartes/02-vorsilben.yaml';

function avertissements(fichiers: ReadonlyMap<string, string>): ErreurContenu[] {
  // Le verrou n'importe pas ici : un test ajoute des cartes sans les y inscrire.
  const { cours } = analyserContenus(fichiers);
  expect(cours).toHaveLength(1);
  return cours.flatMap(avertissementsDeChoix);
}

/** Les lieux signalés dans un fichier. */
function lieux(fichiers: ReadonlyMap<string, string>, fichier: string): string[] {
  return avertissements(fichiers)
    .filter((a) => a.fichier === fichier)
    .map((a) => a.lieu);
}

function carte(id: string, recto: string, verso: string): string {
  return `  - id: "${id}"\n    type: "p"\n    recto: "${recto}"\n    verso: "${verso}"\n    statut: "source"\n`;
}

it('carte_pauvre_dite_dans_chaque_sens_avec_son_compte', () => {
  // Deux cartes : la bonne réponse et une seule autre, dans les deux sens.
  const pauvre = (sens: string) =>
    `Question trop pauvre en choix (sens ${sens}) : options montrées, 2 ; attendu au moins 3.`;

  expect(avertissements(exempleDeCours()).filter((a) => a.fichier === CARTES_2)).toEqual([
    { fichier: CARTES_2, lieu: 'cartes[0]', message: pauvre('direct') },
    { fichier: CARTES_2, lieu: 'cartes[0]', message: pauvre('inverse') },
    { fichier: CARTES_2, lieu: 'cartes[1]', message: pauvre('direct') },
    { fichier: CARTES_2, lieu: 'cartes[1]', message: pauvre('inverse') },
  ]);
});

it('trois_options_suffisent_a_une_carte', () => {
  const fichiers = exempleDeCours();
  fichiers.set(CARTES_2, `${fichiers.get(CARTES_2)}${carte('q0q0q0q1', 'mini-', 'klein')}`);

  expect(lieux(fichiers, CARTES_2)).toEqual([]);
});

it('deux_cartes_de_meme_reponse_ne_font_qu_une_option', () => {
  // Trois cartes, mais deux définitions : c'est le compte des options montrées qui juge. En sens
  // inverse, les deux termes de la même définition sont justes l'un pour l'autre.
  const fichiers = exempleDeCours();
  fichiers.set(CARTES_2, `${fichiers.get(CARTES_2)}${carte('q0q0q0q1', 'zimbo-', 'gegen')}`);

  expect(
    avertissements(fichiers)
      .filter((a) => a.fichier === CARTES_2)
      .map((a) => [a.lieu, a.message.includes('(sens inverse)')]),
  ).toEqual([
    ['cartes[0]', false],
    ['cartes[1]', false],
    ['cartes[1]', true],
    ['cartes[2]', false],
    ['cartes[2]', true],
  ]);
});

it('les_cartes_d_un_autre_chapitre_ne_comptent_pas', () => {
  // Le chapitre 1 a trois définitions, et deux termes qui se demandent en sens inverse.
  expect(
    avertissements(exempleDeCours())
      .filter((a) => a.fichier === CARTES_1)
      .map((a) => [a.lieu, a.message.includes('(sens inverse)')]),
  ).toEqual([
    ['cartes[0]', true],
    ['cartes[1]', true],
  ]);
});

it('morpheme_et_mot_pauvres_signales', () => {
  // Un morphème par catégorie : sa seule option est la bonne. Deux mots : deux sens.
  const dits = avertissements(exempleDeCours()).filter(
    (a) => a.fichier === 'essai/morphologie.yaml',
  );

  expect(dits.map((a) => a.lieu)).toEqual([
    'morphemes[0]',
    'morphemes[1]',
    'morphemes[2]',
    'mots[0]',
    'mots[1]',
  ]);
  expect(dits[0].message).toBe(
    'Question trop pauvre en choix : options montrées, 1 ; attendu au moins 3.',
  );
  expect(dits[3].message).toContain('options montrées, 2 ;');
});

it('morpheme_sans_mot_et_mot_sans_examen_qui_en_tire_jamais_demandes', () => {
  const morphologie = 'essai/morphologie.yaml';
  const libre = modifier(
    exempleDeCours(),
    morphologie,
    'mots:\n',
    '  - id: "q0q0q0q3"\n    categorie: "p"\n    forme: "zimbo-"\n    sens: "seitlich"\nmots:\n',
  );
  expect(lieux(libre, morphologie)).not.toContain('morphemes[3]');

  const sansExamen = modifier(exempleDeCours(), 'essai/cours.yaml', '  - "examen.yaml"\n', '');
  sansExamen.delete('essai/examen.yaml');
  const sansPart = modifier(exempleDeCours(), 'essai/examen.yaml', '  mot: 0.12\n', '  mot: 0\n');
  for (const fichiers of [sansExamen, sansPart]) {
    expect(lieux(fichiers, morphologie)).toEqual(['morphemes[0]', 'morphemes[1]', 'morphemes[2]']);
  }
});

it('schema_de_deux_points_signale_de_trois_non', () => {
  const schema = 'essai/schemas/muster.yaml';
  expect(lieux(exempleDeCours(), schema)).toEqual([]);

  const deux = modifier(
    exempleDeCours(),
    schema,
    '  - id: "dws2s1yj"\n    x: 160\n    y: 70\n    terme: "Unterpol"\n    sens: "unteres Ende"\n',
    '',
  );
  expect(lieux(deux, schema)).toEqual(['points[0]', 'points[1]']);
});

it('jeton_pauvre_situe_dans_son_texte', () => {
  const textes = 'essai/textes.yaml';
  expect(lieux(exempleDeCours(), textes)).toEqual([
    'textes[0].texte.jetons[0]',
    'textes[0].texte.jetons[1]',
  ]);

  const trois = modifier(
    exempleDeCours(),
    textes,
    ' kühlen."',
    ' [[kühlen|kalt machen|q0q0q0q2]]."',
  );
  expect(lieux(trois, textes)).toEqual([]);
});

it('exercice_a_deux_options_signale_celui_a_taper_jamais', () => {
  const exercices = 'essai/exercices.yaml';
  expect(lieux(exempleDeCours(), exercices)).toEqual([]);

  const deux = modifier(
    exempleDeCours(),
    exercices,
    '        reponse: "Musteri"\n',
    '        reponse: "Musteri"\n        options: ["Musteri", "Musterus"]\n',
  );
  expect(lieux(deux, exercices)).toEqual(['familles[1].exercices[0]']);
});

it('options_de_famille_signalees_une_fois', () => {
  const exercices = 'essai/exercices.yaml';
  const deux = () =>
    modifier(exempleDeCours(), exercices, '["der", "die", "das"]', '["der", "die"]');
  expect(lieux(deux(), exercices)).toEqual(['familles[0]']);

  // Une liste propre à un exercice : chacun se dit à son lieu.
  const propre = modifier(
    deux(),
    exercices,
    '        reponse: "die"\n',
    '        reponse: "die"\n        options: ["die", "das"]\n',
  );
  expect(lieux(propre, exercices)).toEqual([
    'familles[0].exercices[0]',
    'familles[0].exercices[1]',
  ]);

  // Un seul exercice : son lieu est plus précis que celui de sa famille.
  const seul = modifier(
    deux(),
    exercices,
    '      - id: "301zktwp"\n        invite: "___ Probela"\n        reponse: "die"\n        regle: "Endung -a: Artikel die"\n',
    '',
  );
  expect(lieux(seul, exercices)).toEqual(['familles[0].exercices[0]']);
});

it('liste_de_deux_mots_signalee_une_fois_pour_sa_tache', () => {
  const feuille = 'essai/feuille.yaml';
  // Ni le vrai/faux, ni le QCM, ni la liste de trois mots.
  expect(lieux(exempleDeCours(), feuille)).toEqual([]);

  const deux = modifier(exempleDeCours(), feuille, ', "seitlicher Rand"]', ']');
  expect(lieux(deux, feuille)).toEqual(['parties[2].taches[0].liste']);

  // Sans liste, la phrase se tape.
  const aTaper = modifier(
    exempleDeCours(),
    feuille,
    '        liste: ["oberes Ende", "unteres Ende", "seitlicher Rand"]\n',
    '',
  );
  expect(lieux(aTaper, feuille)).toEqual([]);
});

it('une_fiche_a_venir_n_est_pas_jugee', () => {
  // Elle reprend le papier de la classe, sans réponse : sa correction, elle, le sera.
  expect(avertissements(exempleAvecFicheAVenir())).toEqual(avertissements(exempleDeCours()));
});

it('aucun_avertissement_ne_cite_le_cours', () => {
  for (const { message } of avertissements(exempleDeCours())) {
    expect(message).toMatch(
      /^Question trop pauvre en choix( \(sens (direct|inverse)\))? : options montrées, [12] ; attendu au moins 3\.$/,
    );
  }
});
