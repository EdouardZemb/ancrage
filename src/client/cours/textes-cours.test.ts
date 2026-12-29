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
    const communs = new Set([
      'onglet_quiz',
      'absence_pause',
      'explication_titre',
      'progression_note',
    ]);
    const fr: Record<string, string> = TEXTES_COURS.fr;
    for (const [cle, texte] of Object.entries(TEXTES_COURS.de)) {
      if (!communs.has(cle)) expect(fr[cle], cle).not.toBe(texte);
    }
  });

  it('textes_du_cours_par_langue_l_allemand_par_defaut', () => {
    expect(textesDuCours('de', undefined)).toBe(TEXTES_COURS.de);
    expect(textesDuCours('fr', undefined)).toBe(TEXTES_COURS.fr);
    // Une langue que l'interface n'a pas prend l'allemand, comme avant le lot I1.
    expect(textesDuCours('it', undefined)).toBe(TEXTES_COURS.de);
    expect(textesDuCours('FR', undefined)).toBe(TEXTES_COURS.de);
    expect(textesDuCours('', undefined)).toBe(TEXTES_COURS.de);
    expect(textesDuCours('toString', undefined)).toBe(TEXTES_COURS.de);
    expect(langueDuCours('fr')).toBe('fr');
    expect(langueDuCours('en')).toBe('de');
  });

  it('formats_du_cours_par_langue', () => {
    // L'allemand, tel qu'avant le lot I1.
    const de = formatsDuCours('de');
    expect(de.date('2026-10-07')).toBe('07.10.2026');
    expect(de.note(4.5)).toBe('4.5');
    expect(de.note(5)).toBe('5.0');
    const fr = formatsDuCours('fr');
    expect(fr.date('2026-10-07')).toBe('07/10/2026');
    expect(fr.date('2030-06-30')).toBe('30/06/2030');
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

  it('un_cours_de_langue_nomme_ses_deux_langues_et_ne_dit_ni_notion_ni_definition', () => {
    const fr = textesDuCours('fr', 'de');
    expect([fr.sens_direct, fr.sens_inverse]).toEqual([
      'Allemand → français',
      'Français → allemand',
    ]);
    expect(textesDuCours('de', 'fr').sens_direct).toBe('Französisch → Deutsch');
    expect(textesDuCours('fr', 'en').sens_direct).toBe('Anglais → français');
    expect(textesDuCours('fr', 'en').cartes_saisie).toBe('Écrire en anglais');
    expect(textesDuCours('de', 'en').sens_inverse).toBe('Deutsch → Englisch');
    // Une carte à écrire ou la maîtrise d'un schéma n'y sont pour rien : tout le reste est repris.
    expect(fr.cartes_su).toBe(TEXTES_COURS.fr.cartes_su);
    for (const textes of [fr, textesDuCours('de', 'fr')]) {
      for (const [cle, texte] of Object.entries(textes)) {
        expect(texte, cle).not.toMatch(
          /\bnotions?\b|définition|\btermes?\b(?!})|begriff|definition/i,
        );
      }
    }
    // Les mêmes repères que le texte remplacé.
    const reperes = (x: string) => (x.match(/{\w+}/g) ?? []).sort();
    for (const langue of ['de', 'fr'] as const) {
      const remplaces: Record<string, string> = textesDuCours(
        langue,
        langue === 'de' ? 'fr' : 'de',
      );
      for (const [cle, texte] of Object.entries(TEXTES_COURS[langue])) {
        expect(reperes(remplaces[cle]), cle).toEqual(reperes(texte));
      }
    }
  });
});
