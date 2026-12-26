// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { coursAvecChampsDeCarte, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import {
  contexteDeTest,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer } from './onglets.fixture.js';

/*
 * Ce que la séance a vu manqué, sur l'écran de fin et d'arrêt de « Heute » (M16). Données factices,
 * écrites à la main (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const LEBER = 'c1000002';

/** Chaque carte juste, puis fausse `fautes` fois, avant aujourd'hui : elle est due. */
function contexteDe(cartes: string[], fautes = 1, neuves = 0): ContexteCours {
  let n = 0;
  const evenements: Evenement[] = cartes.flatMap((id) => [
    reponseDeTest(++n, id, true, '2026-10-09'),
    ...Array.from({ length: fautes }, (_, i) => reponseDeTest(++n, id, false, `2026-10-1${i}`)),
  ]);
  const servi = coursServiDeTest();
  const cours = coursAvecChampsDeCarte(
    {
      ...servi,
      rebelles: { fautes: 2 },
      // Aucune carte neuve par défaut : la séance ne compte que ce qui est dû.
      leitner: { ...servi.leitner, nouvellesParSeance: neuves },
    },
    HERZ,
    { aide: 'Herz pumpt, Leber filtert.' },
  );
  const contexte = contexteDeTest({ cours, evenements });
  contexte.hasard = () => 0;
  // Les cartes se retournent, quel que soit leur sens.
  const { cartes: reglages } = contexte.preferences;
  contexte.preferences = { ...contexte.preferences, cartes: { ...reglages, saisie: false } };
  return contexte;
}

function repondre(contexte: ContexteCours, juste: (id: string) => boolean): string {
  const recto = document.querySelector('.card .front')?.textContent;
  const id = contexte.cours.unites.find((u) => u.question === recto)?.id ?? '';
  cliquer(t.cartes_retourner);
  cliquer(juste(id) ? t.cartes_su : t.cartes_pas_su);
  return id;
}

/** Les termes de la liste, dans l'ordre ; `null` sans liste. */
function termesManques(): (string | null)[] | null {
  const titre = screen.queryByRole('heading', { name: t.heute_manques });
  if (titre === null) return null;
  const liste = titre.nextElementSibling as HTMLElement;
  return within(liste)
    .getAllByRole('listitem')
    .map((li) => li.querySelector('b')?.textContent ?? null);
}

it('l_ecran_de_fin_liste_un_element_manque_une_seule_fois_avec_reponse_et_aide', () => {
  const contexte = contexteDe([HERZ, LEBER]);
  rendreDansUnCoursVivant(<Heute />, contexte);

  // Herz est manquée deux fois, Leber est sue : trois réponses.
  for (let i = 0; i < 3; i++) repondre(contexte, (id) => id !== HERZ);

  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  expect(termesManques()).toEqual(['Herz']);
  const [ligne] = Array.from(document.querySelectorAll('.rebelles li'));
  const herz = contexte.cours.unites.find((u) => u.id === HERZ);
  expect(ligne.textContent).toContain(herz?.reponse);
  expect(ligne.textContent).toContain('Herz pumpt, Leber filtert.');
});

it('un_element_reussi_a_son_retour_reste_dans_la_liste', () => {
  const contexte = contexteDe([HERZ]);
  rendreDansUnCoursVivant(<Heute />, contexte);

  repondre(contexte, () => false);
  repondre(contexte, () => true);

  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  expect(termesManques()).toEqual(['Herz']);
});

it('un_rebelle_manque_ecarte_pour_aujourd_hui_est_dans_la_liste', () => {
  const contexte = contexteDe([HERZ], 2);
  rendreDansUnCoursVivant(<Heute />, contexte);

  repondre(contexte, () => false);

  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  expect(termesManques()).toEqual(['Herz']);
});

it('l_ecran_d_arret_liste_aussi_ce_qui_a_ete_manque_et_apres_ses_boutons', () => {
  const contexte = contexteDe([HERZ, LEBER]);
  rendreDansUnCoursVivant(<Heute />, contexte);
  const premiere = repondre(contexte, () => false);

  cliquer(t.heute_arreter);

  expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
  expect(termesManques()).toEqual([contexte.cours.unites.find((u) => u.id === premiere)?.question]);
  const bouton = screen.getByRole('button', { name: t.heute_encore });
  const titre = screen.getByRole('heading', { name: t.heute_manques });
  expect(bouton.compareDocumentPosition(titre)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

it('sans_faute_il_n_y_a_pas_de_liste', () => {
  const contexte = contexteDe([HERZ]);
  rendreDansUnCoursVivant(<Heute />, contexte);

  repondre(contexte, () => true);

  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  expect(termesManques()).toBeNull();
});

it('une_ronde_neuve_repart_sans_les_manques_de_la_precedente', () => {
  const contexte = contexteDe([HERZ], 0);
  rendreDansUnCoursVivant(<Heute />, contexte);
  repondre(contexte, () => false);
  cliquer(t.heute_arreter);
  cliquer(t.heute_encore);

  repondre(contexte, () => true);

  expect(termesManques()).toBeNull();
});

/* Le bilan : les cartes découvertes, et le premier coup à part du retour (M16-D4, M16-D5). */

it('la_premiere_seance_dit_les_cartes_decouvertes_et_ne_compte_pas_le_retour_comme_su', () => {
  const contexte = contexteDe([], 0, 2);
  rendreDansUnCoursVivant(<Heute />, contexte);

  // Aucune des deux n'est sue, puis les deux le sont à leur retour.
  for (const juste of [false, false, true, true]) repondre(contexte, () => juste);

  expect(screen.getByText('2 neue Karten kennengelernt.')).toBeTruthy();
  expect(screen.getByText('0 von 2 auf Anhieb richtig. 2 beim zweiten Mal.')).toBeTruthy();
});

it('une_carte_neuve_manquee_avant_l_arret_compte_celle_pas_vue_non', () => {
  const contexte = contexteDe([], 0, 3);
  rendreDansUnCoursVivant(<Heute />, contexte);
  repondre(contexte, () => false);

  cliquer(t.heute_arreter);

  expect(screen.getByText('1 neue Karte kennengelernt.')).toBeTruthy();
});

it('sans_carte_neuve_le_bilan_n_en_parle_pas', () => {
  const contexte = contexteDe([HERZ]);
  rendreDansUnCoursVivant(<Heute />, contexte);

  repondre(contexte, () => true);

  expect(screen.queryByText(/kennengelernt/)).toBeNull();
  expect(screen.getByText('1 von 1 auf Anhieb richtig.')).toBeTruthy();
});
