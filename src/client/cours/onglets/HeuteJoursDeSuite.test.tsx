// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import { ligneDeSerie } from '../composants-cours.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu } from './onglets.fixture.js';

/*
 * Les jours de suite à la fin de la séance du jour (lot U2, U2-D28). Le cours de test a 25 unités de
 * carte ; `contexteVu(n)` en a répondu `n`, cinq par jour, du 1er au 5 octobre, et le test se passe
 * le 17. Données factices, écrites à la main (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;

/** Ce qui suit le titre `titre` sur l'écran de fin : la ligne des jours de suite, s'il y en a une. */
function sousLeTitre(titre: string): string | null | undefined {
  return screen.getByRole('heading', { name: titre }).nextElementSibling?.textContent;
}

/**
 * Les classes des deux éléments qui suivent le titre `titre` : la ligne des jours de suite, puis le
 * compte à rebours de l'examen quand le cours en a un.
 */
function apresLeTitre(titre: string): (string | undefined)[] {
  const premier = screen.getByRole('heading', { name: titre }).nextElementSibling;
  return [premier?.className, premier?.nextElementSibling?.className];
}

/** Un cours dont l'examen est dans dix jours : les écrans de fin ont leur compte à rebours. */
const AVEC_EXAMEN = { memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-10-27' } };
const LIGNE_PUIS_EXAMEN = ['serie', 'examenline'];

/** La ligne des jours de suite, où qu'elle soit. */
const ligne = () => document.querySelector('.serie');

function repondreJuste() {
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);
}

/** Répond juste jusqu'au bout de la série : l'écran de fin est là. */
function finirLaSerie() {
  for (let i = 0; i < 60 && screen.queryByRole('heading', { name: t.heute_fin }) === null; i++) {
    expect(ligne(), 'pendant une série').toBeNull();
    repondreJuste();
  }
}

/** `contexteVu(vues)`, avec en plus une réponse juste à chacun de ces `jours`, sur d'autres unités. */
function contexteAvecDesJours(vues: number, jours: string[]): ContexteCours {
  const contexte = contexteVu(vues);
  const autres = contexte.cours.unites.slice(vues);
  const enPlus = jours.map((jour, i) => {
    const unite = autres[i];
    if (unite === undefined) throw new Error(`Pas d'unité pour le ${jour}`);
    return reponseDeTest(900 + i, unite.id, true, jour);
  });
  const { evenements, etats } = contexteDeTest({
    cours: coursServiDeTest(),
    evenements: [...contexte.evenements, ...enPlus],
  });
  return { ...contexte, evenements, etats };
}

it('la_ligne_dit_les_jours_au_singulier_pour_un_seul_et_rien_a_zero', () => {
  expect(ligneDeSerie(0, t)).toBeNull();
  render(
    <>
      {ligneDeSerie(1, t)}
      {ligneDeSerie(4, t)}
    </>,
  );
  expect([...document.querySelectorAll('.serie')].map((p) => p.textContent)).toEqual([
    '1 Tag in Folge',
    '4 Tage in Folge',
  ]);
});

it('une_serie_faite_dit_un_jour_de_suite_sous_son_titre', () => {
  // Les dernières réponses datent du 5 : la série d'aujourd'hui commence la suite.
  rendreDansUnCoursVivant(<Heute />, contexteVu(3));
  expect(ligne()).toBeNull();

  finirLaSerie();

  expect(sousLeTitre(t.heute_fin)).toBe('1 Tag in Folge');
  expect(document.querySelectorAll('.serie')).toHaveLength(1);
});

it('la_ligne_est_entre_le_titre_et_le_compte_a_rebours_d_une_serie_faite', () => {
  rendreDansUnCoursVivant(<Heute />, contexteVu(3, AVEC_EXAMEN));

  finirLaSerie();

  expect(apresLeTitre(t.heute_fin)).toEqual(LIGNE_PUIS_EXAMEN);
});

it('une_serie_faite_qui_laisse_du_retard_dit_aussi_les_jours_de_suite', () => {
  // Vingt-trois dues : la portion du jour en donne vingt, trois restent.
  rendreDansUnCoursVivant(<Heute />, contexteVu(23));

  finirLaSerie();

  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(sousLeTitre(t.heute_fin)).toBe('1 Tag in Folge');
});

it('la_reponse_que_le_journal_n_a_pas_encore_rangee_compte_pour_aujourd_hui', () => {
  // Un journal qui ne bouge pas : c'est l'instant où la dernière réponse part, avant son écriture.
  // Sans réponse d'avant, la séance fait le premier jour ; avec une réponse la veille, le second.
  rendreDansLeCours(<Heute />, contexteVu(3));
  finirLaSerie();
  expect(sousLeTitre(t.heute_fin)).toBe('1 Tag in Folge');
  cleanup();

  rendreDansLeCours(<Heute />, contexteAvecDesJours(3, ['2026-10-16']));
  finirLaSerie();
  expect(sousLeTitre(t.heute_fin)).toBe('2 Tage in Folge');
});

it('une_serie_faite_compte_les_jours_d_avant', () => {
  // Une réponse le 15 et une le 16 : avec celles d'aujourd'hui, trois jours de suite.
  rendreDansUnCoursVivant(<Heute />, contexteAvecDesJours(3, ['2026-10-15', '2026-10-16']));

  finirLaSerie();

  expect(sousLeTitre(t.heute_fin)).toBe('3 Tage in Folge');
});

it('un_jour_libre_sans_reponse_ne_coupe_pas_la_suite', () => {
  // Une réponse le 14 et une le 15, le 16 est un jour libre : avec aujourd'hui, trois jours de
  // suite, comme dans l'aperçu et la progression (M24-D7).
  const contexte = contexteAvecDesJours(3, ['2026-10-14', '2026-10-15']);
  rendreDansUnCoursVivant(<Heute />, {
    ...contexte,
    joursLibres: (jour) => jour === '2026-10-16',
  });

  finirLaSerie();

  expect(sousLeTitre(t.heute_fin)).toBe('3 Tage in Folge');
});

it('en_francais_la_ligne_est_en_francais', () => {
  const contexte = contexteAvecDesJours(3, ['2026-10-16']);
  const fr = TEXTES_COURS.fr;
  rendreDansUnCoursVivant(<Heute />, { ...contexte, t: fr });
  for (let i = 0; i < 60 && screen.queryByRole('heading', { name: fr.heute_fin }) === null; i++) {
    cliquer(fr.cartes_retourner);
    cliquer(fr.cartes_su);
  }

  expect(sousLeTitre(fr.heute_fin)).toBe('Jours d’affilée : 2');
});

it('la_seance_arretee_dit_les_jours_de_suite', () => {
  rendreDansUnCoursVivant(<Heute />, contexteAvecDesJours(8, ['2026-10-16']));
  repondreJuste();

  cliquer(t.heute_arreter);

  expect(sousLeTitre(t.heute_arretee)).toBe('2 Tage in Folge');
});

it('la_ligne_est_entre_le_titre_et_le_compte_a_rebours_de_la_seance_arretee', () => {
  rendreDansUnCoursVivant(<Heute />, contexteVu(8, AVEC_EXAMEN));
  repondreJuste();

  cliquer(t.heute_arreter);

  expect(apresLeTitre(t.heute_arretee)).toEqual(LIGNE_PUIS_EXAMEN);
});

it('la_portion_faite_ailleurs_dit_les_jours_de_suite_des_l_ouverture', () => {
  // Les vingt premières des vingt-trois dues, répondues aujourd'hui dans un autre onglet : la
  // portion du jour est faite, et l'écran le dit sans aucune réponse donnée ici.
  const contexte = contexteVu(23);
  const duJour = contexte.evenements
    .slice(0, 20)
    .map(({ unite }, i) => reponseDeTest(500 + i, unite, true, contexte.aujourdhui));
  const apres = contexteDeTest({
    cours: coursServiDeTest(),
    evenements: [...contexte.evenements, ...duJour],
  });
  rendreDansLeCours(<Heute />, { ...apres, cours: contexte.cours });

  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(sousLeTitre(t.heute_fin)).toBe('1 Tag in Folge');
});

/**
 * Tout le cours répondu juste la veille, sous la mémoire du cours à examen : rien n'est dû, rien
 * n'est neuf. Avec `courte`, la journée est une petite séance, déjà faite : c'est l'écran de la
 * portion faite, sans réponse du jour.
 */
function toutVuHier(courte: boolean): ContexteCours {
  const cours = { ...coursServiDeTest(), ...AVEC_EXAMEN } as CoursServi;
  const hier = contexteVu(0).cours.unites.map(({ id }, i) =>
    reponseDeTest(700 + i, id, true, '2026-10-16'),
  );
  const memoire = new Map<string, unknown>(courte ? [['heute/courte', '2026-10-17']] : []);
  return contexteDeTest({ cours, evenements: hier, memoire });
}

it('la_portion_faite_sans_reponse_du_jour_dit_la_suite_d_hier_sous_le_titre', () => {
  rendreDansLeCours(<Heute />, toutVuHier(true));

  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(sousLeTitre(t.heute_fin)).toBe('1 Tag in Folge');
  expect(apresLeTitre(t.heute_fin)).toEqual(LIGNE_PUIS_EXAMEN);
  cleanup();

  // La même journée sans la petite séance : rien à faire, et pas de ligne.
  rendreDansLeCours(<Heute />, toutVuHier(false));
  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  expect(ligne()).toBeNull();
});

it('sans_rien_a_faire_l_ecran_ne_dit_pas_les_jours_de_suite', () => {
  // Tout est vu et rien n'est dû : l'écran renvoie à l'aperçu, ce n'est pas une fin de séance.
  const contexte = contexteVu(0);
  const tout = contexte.cours.unites.map(({ id }, i) =>
    reponseDeTest(700 + i, id, true, contexte.aujourdhui),
  );
  const apres = contexteDeTest({ cours: coursServiDeTest(), evenements: tout });
  rendreDansLeCours(<Heute />, { ...apres, cours: contexte.cours });

  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  expect(ligne()).toBeNull();
});
