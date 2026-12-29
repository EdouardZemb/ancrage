// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { NOTICE_VERSION } from '../domaine/notice-gabarit.js';
import { TEXTES_COURS } from './cours/textes-cours.js';
import {
  ECRITE_LE,
  effacerLesNouveautesVues,
  marquerLesNouveautesVues,
  NOUVEAUTES,
  nouveauteVue,
} from './nouveautes.js';
import { textes } from './textes.js';

const DERNIERE = NOUVEAUTES.at(-1)?.numero;

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it('la_derniere_version_de_la_notice_est_annoncee', () => {
  // La porte (A1-D8) : changer le texte de la notice oblige à le dire dans une nouveauté.
  expect(NOUVEAUTES.findLast(({ notice }) => notice !== undefined)?.notice).toBe(NOTICE_VERSION);
});

it('chaque_nouveaute_a_son_numero_et_une_a_douze_lignes_dans_les_deux_langues', () => {
  expect(NOUVEAUTES.map(({ numero }) => numero)).toEqual(NOUVEAUTES.map((_, rang) => rang + 1));
  for (const { numero, comptesAvant, lignes } of NOUVEAUTES) {
    expect(comptesAvant, `${numero}`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // Le jour où elle a été écrite (U5-D8) : un vrai jour, avant le seuil des comptes.
    const ecriteLe = ECRITE_LE[numero] ?? '';
    expect(new Date(`${ecriteLe}T00:00:00Z`).toISOString().slice(0, 10), `${numero}`).toBe(
      ecriteLe,
    );
    expect(ecriteLe < comptesAvant, `${numero}`).toBe(true);
    expect(lignes.de.length, `${numero}`).toBeGreaterThanOrEqual(1);
    expect(lignes.de.length, `${numero}`).toBeLessThanOrEqual(12);
    expect(lignes.fr, `${numero}`).toHaveLength(lignes.de.length);
    // L'orthographe suisse, comme la notice et l'interface.
    expect(lignes.de.join(' '), `${numero}`).not.toContain('ß');
  }
});

it('la_premiere_ligne_de_la_derniere_nouveaute_tient_dans_l_encart_d_un_cours', () => {
  // Elle est la seule qu'il montre (U2-D2). Bien plus longue, il sort d'un écran de 360 × 640
  // (LE-82) : 160 caractères gardent une marge.
  for (const langue of ['de', 'fr'] as const) {
    expect(NOUVEAUTES.at(-1)?.lignes[langue][0].length, langue).toBeLessThanOrEqual(160);
  }
});

it('les_nouveautes_sont_datees_dans_l_ordre_de_leurs_numeros', () => {
  const dates = NOUVEAUTES.map(({ numero }) => ECRITE_LE[numero]);
  expect(dates).toEqual([...dates].sort());
  // Aucun jour sans entrée.
  expect(Object.keys(ECRITE_LE)).toHaveLength(NOUVEAUTES.length);
});

it('la_premiere_nouveaute_cite_les_libelles_reels', () => {
  const [premiere] = NOUVEAUTES;
  for (const langue of ['de', 'fr'] as const) {
    const cours = TEXTES_COURS[langue];
    const app = textes[langue];
    const libelles = [
      cours.signaler,
      cours.onglet_heute,
      cours.onglet_planning,
      cours.onglet_progression,
      cours.recherche_ouvrir,
      app.compte_lien,
      app.apparence_light,
      app.apparence_dark,
      app.apparence_telephone,
    ];
    for (const libelle of libelles) {
      expect(premiere.lignes[langue].join(' ')).toMatch(new RegExp(`[«] ?${libelle} ?»`));
    }
  }
});

it('la_marque_est_par_personne_et_s_efface_sauf_celle_qu_on_garde', () => {
  expect(nouveauteVue('p-alice')).toBe(0);
  marquerLesNouveautesVues('p-alice');
  expect(nouveauteVue('p-alice')).toBe(DERNIERE);
  expect(nouveauteVue('p-berthe')).toBe(0);

  marquerLesNouveautesVues('p-berthe');
  localStorage.setItem('autre', 'reste');
  effacerLesNouveautesVues('p-berthe');
  expect(nouveauteVue('p-alice')).toBe(0);
  expect(nouveauteVue('p-berthe')).toBe(DERNIERE);
  effacerLesNouveautesVues();
  expect(nouveauteVue('p-berthe')).toBe(0);
  expect(localStorage.getItem('autre')).toBe('reste');
});

it('une_marque_illisible_vaut_aucune_marque', () => {
  localStorage.setItem('ancrage.nouveautes.p-alice', 'abc');
  expect(nouveauteVue('p-alice')).toBe(0);
});

it('un_stockage_bloque_ne_fait_rien_echouer', () => {
  const bloque = () => {
    throw new Error('données bloquées');
  };
  vi.stubGlobal('localStorage', { getItem: bloque, setItem: bloque, key: bloque, length: 1 });
  expect(nouveauteVue('p-alice')).toBe(0);
  expect(() => marquerLesNouveautesVues('p-alice')).not.toThrow();
  expect(() => effacerLesNouveautesVues()).not.toThrow();
  vi.unstubAllGlobals();
});
