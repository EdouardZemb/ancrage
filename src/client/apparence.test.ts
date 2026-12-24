// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, it, vi } from 'vitest';
import { APPARENCES, apparenceChoisie, choisirApparence } from './apparence.js';

const ICI = dirname(fileURLToPath(import.meta.url));
const AVANT_L_AFFICHAGE = readFileSync(join(ICI, 'public/apparence.js'), 'utf8');

/** Un nouveau chargement de la page : plus de choix sur elle, puis le script de `index.html`. */
function recharger() {
  delete document.documentElement.dataset.theme;
  new Function(AVANT_L_AFFICHAGE)();
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

it('apparence_sans_choix_suit_le_telephone', () => {
  recharger();
  expect(document.documentElement.dataset.theme).toBeUndefined();
  expect(apparenceChoisie()).toBe('telephone');
});

it.each(APPARENCES)('apparence_%s_posee_tout_de_suite_et_au_chargement_suivant', (choix) => {
  // Un autre choix d'abord : « telephone » doit le retirer.
  choisirApparence(choix === 'dark' ? 'light' : 'dark');
  choisirApparence(choix);
  const theme = choix === 'telephone' ? undefined : choix;
  expect(document.documentElement.dataset.theme).toBe(theme);
  recharger();
  expect(document.documentElement.dataset.theme).toBe(theme);
  expect(apparenceChoisie()).toBe(choix);
});

it('apparence_une_valeur_inconnue_suit_le_telephone', () => {
  localStorage.setItem('ancrage.apparence', 'sepia');
  recharger();
  expect(document.documentElement.dataset.theme).toBeUndefined();
});

it('apparence_sans_stockage_vaut_pour_la_page', () => {
  vi.stubGlobal('localStorage', undefined);
  choisirApparence('dark');
  expect(apparenceChoisie()).toBe('dark');
  expect(recharger).not.toThrow();
  expect(apparenceChoisie()).toBe('telephone');
});

it('apparence_le_script_precede_les_styles', () => {
  const page = readFileSync(join(ICI, 'index.html'), 'utf8');
  const script = page.indexOf('<script src="/apparence.js"></script>');
  expect(script).toBeGreaterThan(-1);
  expect(script).toBeLessThan(page.indexOf('</head>'));
});
