import { describe, expect, it } from 'vitest';
import type { Onglet } from '../../domaine/cours/prepare.js';
import {
  formater,
  formatsDuCours,
  langueDuCours,
  TEXTES_COURS,
  textesDuCours,
} from './textes-cours.js';

/** Les onglets dont le libellé est un texte d'interface ; les autres prennent le titre du module. */
const ONGLETS_D_INTERFACE: Onglet[] = [
  'heute',
  'planning',
  'apercu',
  'cartes',
  'quiz',
  'schemas',
  'feuilles',
  'progression',
];

describe('textes du cours', () => {
  it('textes_cours_complets_et_non_vides', () => {
    for (const langue of ['de', 'fr'] as const) {
      const table: Record<string, string> = TEXTES_COURS[langue];
      for (const [cle, texte] of Object.entries(table)) {
        expect(texte.trim(), `${langue}.${cle}`).not.toBe('');
        // Chaque repère est bien formé : `{nom}`, aucune accolade isolée.
        expect(texte.replace(/\{[a-z_]+\}/g, ''), `${langue}.${cle}`).not.toMatch(/[{}]/);
      }
      for (const onglet of ONGLETS_D_INTERFACE) {
        expect(table[`onglet_${onglet}`], `${langue}.${onglet}`).toBeTruthy();
      }
    }
  });

  it('textes_cours_memes_cles_en_de_et_fr', () => {
    expect(Object.keys(TEXTES_COURS.fr).sort()).toEqual(Object.keys(TEXTES_COURS.de).sort());
  });

  it('textes_cours_memes_reperes_en_de_et_fr', () => {
    const reperes = (texte: string) =>
      [...texte.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]).sort();
    const fr: Record<string, string> = TEXTES_COURS.fr;
    for (const [cle, texte] of Object.entries(TEXTES_COURS.de)) {
      expect(reperes(fr[cle] ?? ''), cle).toEqual(reperes(texte));
    }
  });

  it('textes_cours_traduits_en_fr', () => {
    // Un libellé resté en allemand dans la table française se verrait ici. Les mots communs aux
    // deux langues sont listés : ils ne sont pas des oublis.
    const communs = new Set(['onglet_quiz', 'explication_titre', 'progression_note']);
    const fr: Record<string, string> = TEXTES_COURS.fr;
    for (const [cle, texte] of Object.entries(TEXTES_COURS.de)) {
      if (!communs.has(cle)) expect(fr[cle], cle).not.toBe(texte);
    }
  });

  it('textes_du_cours_par_langue_l_allemand_par_defaut', () => {
    expect(textesDuCours('de')).toBe(TEXTES_COURS.de);
    expect(textesDuCours('fr')).toBe(TEXTES_COURS.fr);
    // Une langue que l'interface n'a pas prend l'allemand, comme avant le lot I1.
    expect(textesDuCours('it')).toBe(TEXTES_COURS.de);
    expect(textesDuCours('FR')).toBe(TEXTES_COURS.de);
    expect(textesDuCours('')).toBe(TEXTES_COURS.de);
    expect(textesDuCours('toString')).toBe(TEXTES_COURS.de);
    expect(langueDuCours('fr')).toBe('fr');
    expect(langueDuCours('en')).toBe('de');
  });

  it('formats_du_cours_par_langue', () => {
    // L'allemand, tel qu'avant le lot I1.
    const de = formatsDuCours('de');
    expect(de.date('2026-10-07')).toBe('07.10.2026');
    expect(de.jourDuJournal('2026-10-07')).toBe('2026-10-07');
    expect(de.note(4.5)).toBe('4.5');
    expect(de.note(5)).toBe('5.0');
    const fr = formatsDuCours('fr');
    expect(fr.date('2026-10-07')).toBe('07/10/2026');
    expect(fr.jourDuJournal('2030-06-30')).toBe('30/06/2030');
    expect(fr.note(4.5)).toBe('4,5');
    expect(fr.note(5)).toBe('5,0');
    expect(formatsDuCours('it')).toBe(de);
  });

  it('formater_remplace_les_valeurs', () => {
    expect(formater('{n} Tage in Folge gelernt', { n: 3 })).toBe('3 Tage in Folge gelernt');
    expect(formater('{a}/{b} sicher · {a}', { a: 1, b: 12 })).toBe('1/12 sicher · 1');
    expect(formater('Note {note}', { note: '4.5' })).toBe('Note 4.5');
    expect(formater('ohne Werte', {})).toBe('ohne Werte');
    // Un repère sans valeur reste tel quel : l'oubli se voit, sans planter l'écran.
    expect(formater('{fehlt} bleibt', {})).toBe('{fehlt} bleibt');
    // Une valeur n'est pas relue comme un modèle.
    expect(formater('{a} {b}', { a: '{b}', b: 'x' })).toBe('{b} x');
  });
});
