import { FSRS6_DEFAULT_WEIGHTS } from 'ts-fsrs/models/fsrs-6';
import { expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import { reponseDeTest } from '../../domaine/evenements.fixture.js';
import { etatsDesUnites } from '../../domaine/progression/etat.js';
import { etatsFsrs, memoiresFsrs } from '../../domaine/progression/fsrs.js';
import { memoiresDuCours, ordonnanceurDuCours, rejeuDuCours } from './ordonnanceur-du-cours.js';

/** Un cours de test dont le premier chapitre seul est en FSRS. */
function coursParChapitre() {
  return preparerCours({
    ...coursServiDeTest(),
    memoire: { algorithme: 'par-chapitre', retention: 0.9, chapitres: [CHAPITRE_1] },
  });
}

it('un cours par chapitre : les cartes du chapitre nommé, dans les deux sens, suivent FSRS', () => {
  const cours = coursParChapitre();
  const du = (module: string) => cours.unites.filter((unite) => unite.module === module);
  const [directe, inverse] = [du(CHAPITRE_1)[0], du(CHAPITRE_1).find((u) => u.sens === 'inverse')];
  const autre = du(CHAPITRE_2)[0];
  expect(directe && inverse && autre).toBeTruthy();
  const unites = [directe?.id ?? '', inverse?.id ?? '', autre?.id ?? '', 'mot-quelconque'];
  const journal = unites.flatMap((unite, rang) =>
    [0, 1, 3].map((jour, passage) =>
      reponseDeTest(rang * 10 + passage + 1, unite, passage !== 1, `2026-03-0${2 + jour}`),
    ),
  );
  const etats = ordonnanceurDuCours(cours)(journal);
  const fsrs = etatsFsrs(journal, { retention: 0.9 });
  const leitner = etatsDesUnites(journal, cours.cours.leitner);
  expect(etats.get(unites[0] ?? '')).toEqual(fsrs.get(unites[0] ?? ''));
  expect(etats.get(unites[1] ?? '')).toEqual(fsrs.get(unites[1] ?? ''));
  expect(etats.get(unites[2] ?? '')).toEqual(leitner.get(unites[2] ?? ''));
  expect(etats.get('mot-quelconque')).toEqual(leitner.get('mot-quelconque'));
  expect(fsrs.get(unites[0] ?? '')).not.toEqual(leitner.get(unites[0] ?? ''));
});

it('un cours sans réglage de mémoire reste en Leitner', () => {
  const cours = preparerCours(coursServiDeTest());
  const unite = cours.unites[0]?.id ?? '';
  const journal = [
    reponseDeTest(1, unite, true, '2026-03-02'),
    reponseDeTest(2, unite, true, '2026-03-03'),
  ];
  expect(ordonnanceurDuCours(cours)(journal)).toEqual(etatsDesUnites(journal, cours.cours.leitner));
});

it('le_rejeu_du_cours_met_le_chapitre_en_fsrs_d_abord', () => {
  const cours = coursParChapitre();
  const du = (module: string) => cours.unites.find((unite) => unite.module === module)?.id ?? '';
  const rejeu = rejeuDuCours(cours);
  expect(rejeu.part(du(CHAPITRE_1))).toBe(0);
  expect(rejeu.part(du(CHAPITRE_2))).toBe(1);
  expect(rejeu.part('mot-quelconque')).toBe(1);
  const unites = [du(CHAPITRE_1), du(CHAPITRE_2), 'mot-quelconque'];
  const journal = unites.flatMap((unite, rang) =>
    [0, 1].map((jour, passage) =>
      reponseDeTest(rang * 10 + passage + 1, unite, passage === 0, `2026-03-0${2 + jour}`),
    ),
  );
  expect(rejeu.ordonnanceur(journal)).toEqual(ordonnanceurDuCours(cours)(journal));
});

it('les_questions_du_cours_donnent_leurs_crans_aux_deux_algorithmes', () => {
  const servi = coursServiDeTest();
  const cours = (memoire?: unknown) =>
    preparerCours({
      ...servi,
      ...(memoire === undefined ? {} : { memoire }),
      modules: servi.modules.map((module) =>
        module.type === 'cartes'
          ? {
              ...module,
              cartes: module.cartes.map((carte) => ({
                ...carte,
                questions: [
                  { id: `q-${carte.id}`, niveau: 'discerner', question: 'Fall?', reponse: 'Ja' },
                ],
              })),
            }
          : module,
      ),
    });
  for (const prepare of [cours(), cours({ algorithme: 'fsrs', retention: 0.9 })]) {
    const unite = prepare.unites[0]?.id ?? '';
    const journal = [
      reponseDeTest(1, unite, true, '2026-03-02'),
      reponseDeTest(2, `${unite}:inverse`, true, '2026-03-02'),
    ];
    const etats = ordonnanceurDuCours(prepare)(journal);
    expect(etats.get(unite)?.notion?.niveau).toBe('retenir');
    expect(etats.get(`${unite}:inverse`)).not.toHaveProperty('notion');
  }
});

it('les_memoires_du_cours_sont_celles_d_un_cours_tout_en_fsrs', () => {
  const poids = FSRS6_DEFAULT_WEIGHTS.map((valeur, rang) => (rang === 2 ? 5 : valeur));
  const memoire = { algorithme: 'fsrs', retention: 0.9, parametres: poids } as const;
  const cours = preparerCours({ ...coursServiDeTest(), memoire });
  const journal = [reponseDeTest(1, 'u1', true, '2026-03-02')];
  const memoires = memoiresDuCours(cours)?.(journal);
  expect(memoires).toEqual(memoiresFsrs(journal, { retention: 0.9, parametres: poids }));
  expect(memoires?.get('u1')?.stabilite).toBe(5);
  // Un cours `par-chapitre`, ou sans réglage de mémoire, n'en a pas (M25-D6).
  expect(memoiresDuCours(coursParChapitre())).toBeUndefined();
  expect(memoiresDuCours(preparerCours(coursServiDeTest()))).toBeUndefined();
});

it('les_memoires_du_cours_gardent_leur_dernier_rejeu', () => {
  const memoire = { algorithme: 'fsrs', retention: 0.9 } as const;
  const cours = preparerCours({ ...coursServiDeTest(), memoire });
  const memoires = memoiresDuCours(cours);
  const un = reponseDeTest(1, 'u1', true, '2026-03-02');
  const deux = reponseDeTest(2, 'u2', false, '2026-03-02');
  const premier = memoires?.([un, deux]);
  // Une autre liste des mêmes événements : le même rejeu, rendu tel quel.
  expect(memoires?.([un, deux])).toBe(premier);
  // Un événement changé, une liste plus courte ou plus longue : un rejeu neuf, et juste.
  const trois = reponseDeTest(3, 'u2', true, '2026-03-04');
  for (const journal of [[un, trois], [un], [un, deux, trois]]) {
    expect(memoires?.(journal)).toEqual(memoiresFsrs(journal, { retention: 0.9 }));
  }
  // Un autre cours a son propre rejeu.
  expect(memoiresDuCours(cours)?.([un, deux])).not.toBe(premier);
});
