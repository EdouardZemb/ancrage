import { expect, it } from 'vitest';
import { CHAPITRE_1 } from '../cours/cours.fixture.js';
import type { CoursPrepare } from '../cours/prepare.js';
import { reponseDeTest } from '../evenements.fixture.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours } from '../journal/temps.js';
import { etatsDesUnites } from '../progression/etat.js';
import { posablesDuCours } from './heute.js';
import { neuvesDuJour } from './neuves.js';
import { etape, leCours } from './rythme.fixture.js';
import { placesDesTextesLus, texteALire } from './textes-a-lire.js';

/*
 * Le texte proposé à la place de cartes neuves (lot M32). Le cours de test a deux textes de deux
 * termes, le premier avec une question ; chaque test leur donne ses termes. Données factices,
 * écrites à la main (invariant 7).
 */

const JOUR = '2026-10-17';
const T1 = 't1000001';
const T2 = 't1000002';
const midi = (jour: string) => `${jour}T12:00:00.000+02:00`;
const ilYA = (jours: number) => ajouterJours(JOUR, -jours);
const vue = (n: number, unite: string, juste = true) =>
  reponseDeTest(n, unite, juste, midi(ilYA(20)));
const lu = (n: number, texte: string, jour: string) => reponseDeTest(n, texte, true, midi(jour));
const HERZ = vue(1, 'c1000001');
const LEBER = vue(2, 'c1000002:inverse', false);

/** Le cours de test, ses deux textes avec ces termes-là ; le premier garde sa question. */
function coursAux(premier: string[], second: string[] = ['Zimt']): CoursPrepare {
  const cours = leCours();
  const formes = [premier, second];
  const segments = (termes: string[]) =>
    termes.map((forme, i) => ({ jeton: { id: `j900000${i}`, forme, sens: `Sinn ${i}` } }));
  return {
    ...cours,
    textes: cours.textes.map((module) => ({
      ...module,
      textes: module.textes.map((texte, i) => ({ ...texte, segments: segments(formes[i]) })),
    })),
  };
}

function propose(
  cours: CoursPrepare,
  evenements: Evenement[],
  { refuse = null, neuves = 20 }: { refuse?: string | null; neuves?: number } = {},
): string | undefined {
  const etats = etatsDesUnites(evenements, cours.cours.leitner);
  const choisi = texteALire(cours, { etats, evenements, aujourdhui: JOUR }, { refuse, neuves });
  return choisi && `${choisi.rang} ${choisi.texte.id} ${choisi.reponses}`;
}

it('texte_a_lire_le_premier_dont_les_mots_sont_connus', () => {
  const journal = [HERZ, LEBER];
  // Deux termes et une question : trois réponses.
  expect(propose(coursAux(['Herz', 'Leber']), journal)).toBe(`0 ${T1} 3`);
  // Le premier n'a aucun terme en carte : le second passe, avec son rang dans tout le cours.
  expect(propose(coursAux(['Zimt'], ['Herz']), journal)).toBe(`1 ${T2} 1`);
  expect(propose(coursAux(['Zimt']), journal)).toBeUndefined();
  expect(propose({ ...coursAux(['Herz']), textes: [] }, journal)).toBeUndefined();
});

it('texte_a_lire_la_moitie_des_termes_au_moins_a_une_carte', () => {
  const journal = [HERZ, LEBER];
  expect(propose(coursAux(['Herz', 'Zimt']), journal)).toBe(`0 ${T1} 3`);
  expect(propose(coursAux(['Herz', 'Zimt', 'Mehl']), journal)).toBeUndefined();
  expect(propose(coursAux([]), journal)).toBeUndefined();
});

it('texte_a_lire_une_carte_jamais_vue_au_plus', () => {
  expect(propose(coursAux(['Herz', 'Leber', 'Niere']), [HERZ, LEBER])).toBe(`0 ${T1} 4`);
  expect(propose(coursAux(['Herz', 'Milz', 'Niere']), [HERZ, LEBER])).toBeUndefined();
});

it('texte_a_lire_un_terme_s_ecrit_comme_sa_carte_casse_et_parentheses_a_part', () => {
  const cours = coursAux(['HERZ', 'leber']);
  const avec = {
    ...cours,
    unites: cours.unites.map((unite) =>
      unite.id === 'c1000001' ? { ...unite, question: 'Herz (gr. kardia)' } : unite,
    ),
  };
  expect(propose(avec, [HERZ, LEBER])).toBe(`0 ${T1} 3`);
  // Une définition n'est pas un terme, même tapée dans l'autre sens.
  const definitions = coursAux(['Organ im Brustkorb', 'Grosse Drüse im Oberbauch']);
  expect(propose(definitions, [HERZ, LEBER])).toBeUndefined();
});

it('texte_a_lire_deux_cartes_du_meme_terme_une_vue_suffit', () => {
  const cours = coursAux(['Herz', 'Leber']);
  const memeTerme = (id: string) => ({
    ...cours,
    unites: cours.unites.map((unite) => (unite.id === id ? { ...unite, question: 'Herz' } : unite)),
  });
  // `c1000003` passe après `c1000001`, que la personne a vue ; Leber reste la seule pas vue.
  expect(propose(memeTerme('c1000003'), [HERZ])).toBe(`0 ${T1} 3`);
  expect(propose(memeTerme('c1000003'), [vue(1, 'c1000003')])).toBe(`0 ${T1} 3`);
  expect(propose(memeTerme('c1000003'), [vue(1, 'c1000005')])).toBeUndefined();
});

it('texte_a_lire_jamais_un_texte_deja_lu', () => {
  const cours = coursAux(['Herz'], ['Leber']);
  const journal = [HERZ, LEBER];
  expect(propose(cours, [...journal, lu(3, T1, ilYA(30))])).toBe(`1 ${T2} 1`);
  expect(propose(cours, [...journal, lu(3, T1, ilYA(30)), lu(4, T2, ilYA(9))])).toBeUndefined();
});

it('texte_a_lire_sept_jours_apres_une_lecture_ou_un_refus', () => {
  const cours = coursAux(['Herz'], ['Leber']);
  const journal = [HERZ, LEBER];
  expect(propose(cours, [...journal, lu(3, T1, ilYA(6)), lu(4, T1, ilYA(30))])).toBeUndefined();
  expect(propose(cours, [...journal, lu(3, T1, ilYA(7))])).toBe(`1 ${T2} 1`);
  expect(propose(cours, journal, { refuse: JOUR })).toBeUndefined();
  expect(propose(cours, journal, { refuse: ilYA(6) })).toBeUndefined();
  expect(propose(cours, journal, { refuse: ilYA(7) })).toBe(`0 ${T1} 2`);
});

it('texte_a_lire_seulement_s_il_reste_autant_de_cartes_neuves', () => {
  const cours = coursAux(['Herz', 'Leber']);
  const journal = [HERZ, LEBER];
  expect(propose(cours, journal, { neuves: 3 })).toBe(`0 ${T1} 3`);
  expect(propose(cours, journal, { neuves: 2 })).toBeUndefined();
  expect(propose(cours, journal, { neuves: 0 })).toBeUndefined();
});

it('places_des_textes_lus_ce_jour_la_a_chaque_lecture', () => {
  const cours = coursAux(['Herz', 'Leber']);
  const journal = [HERZ, lu(3, T1, ilYA(1)), lu(4, T1, JOUR), lu(5, T2, JOUR), lu(6, T1, JOUR)];
  expect([...placesDesTextesLus(cours, journal, JOUR)]).toEqual([
    [T1, 6],
    [T2, 1],
  ]);
  expect(placesDesTextesLus(cours, [HERZ], JOUR).size).toBe(0);
});

/** Le quota de cartes neuves, et le nombre de celles que la séance mêle, après ces réponses. */
function quota(evenements: Evenement[], capacite: number, avecPlanning = false) {
  const cours = coursAux(['Herz', 'Leber']);
  const etats = etatsDesUnites(evenements, cours.cours.leitner);
  const { candidates, quota, melees } = neuvesDuJour(
    cours,
    posablesDuCours(cours),
    { etats, evenements, aujourdhui: JOUR },
    { chapitre: 'tous', sens: 'mix' },
    { but: 'cours', capacite },
    avecPlanning
      ? {
          depart: '2026-10-01',
          examen: '2026-12-01',
          planning: {
            etapes: [
              etape('Eins', { seance: '2026-10-15' }, [CHAPITRE_1]),
              etape('Zwei', { seance: '2026-10-19' }, []),
            ],
          },
        }
      : undefined,
  );
  return { quota, candidates: candidates.length, melees: melees.size };
}

it('un_texte_lu_prend_la_place_de_cartes_neuves_sans_planning', () => {
  const texte = lu(3, T1, JOUR);
  expect(quota([], 1000).quota).toBe(15);
  expect(quota([texte], 1000).quota).toBe(12);
  // La place bornait : trois cartes de moins, pas quatre.
  expect(quota([], 10).quota).toBe(10);
  expect(quota([texte], 10).quota).toBe(7);
  expect(quota([texte], 2).quota).toBe(0);
  // Lu hier, il ne compte plus.
  expect(quota([lu(3, T1, ilYA(1))], 1000).quota).toBe(15);
});

it('un_texte_lu_remplace_des_cartes_meme_s_il_en_reste_peu', () => {
  // Cinq cartes jamais vues, moins que le plafond : le texte en retire trois, et la journée baisse.
  const vues = posablesDuCours(leCours())
    .slice(5)
    .map(({ id }, i) => vue(100 + i, id));
  // Sans texte lu, le quota reste celui du plafond : les cinq passent.
  expect(quota(vues, 1000)).toMatchObject({ quota: 15, candidates: 5 });
  expect(quota([...vues, lu(3, T1, JOUR)], 1000)).toMatchObject({ quota: 2, candidates: 5 });
});

it('un_texte_lu_prend_la_place_de_cartes_neuves_du_planning', () => {
  const avant = quota([], 1000, true);
  const apres = quota([lu(3, T1, JOUR)], 1000, true);
  expect(avant.quota).toBeGreaterThan(3);
  expect(apres).toEqual({
    quota: avant.quota - 3,
    candidates: avant.candidates - 3,
    melees: avant.melees - 3,
  });
  const beaucoup = [3, 4, 5, 6, 7, 8].map((n) => lu(n, T1, JOUR));
  expect(quota(beaucoup, 1000, true).quota).toBe(0);
});

it('dans_un_cours_de_langue_un_texte_ne_se_propose_pas_et_ne_retire_rien', () => {
  const cours = coursAux(['Herz', 'Leber']);
  const deLangue = { ...cours, cours: { ...cours.cours, langueApprise: 'en' } } as CoursPrepare;
  expect(propose(cours, [HERZ, LEBER])).toBe(`0 ${T1} 3`);
  expect(propose(deLangue, [HERZ, LEBER])).toBeUndefined();
  const lectures = [lu(3, T1, JOUR)];
  expect(placesDesTextesLus(cours, lectures, JOUR).size).toBe(1);
  expect(placesDesTextesLus(deLangue, lectures, JOUR).size).toBe(0);
});
