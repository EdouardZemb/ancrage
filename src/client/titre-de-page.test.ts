import { expect, it } from 'vitest';
import type { Route } from './routeur.js';
import { textes } from './textes.js';
import { titreDeLEcran, titreDePage } from './titre-de-page.js';

it('le_titre_de_page_finit_par_le_nom_de_l_application', () => {
  expect(titreDePage()).toBe('ancrage');
  expect(titreDePage('Konto')).toBe('Konto · ancrage');
  expect(titreDePage('Lernplan', 'Übungskurs')).toBe('Lernplan · Übungskurs · ancrage');
  // Une partie absente ou vide ne laisse pas de séparateur seul.
  expect(titreDePage(undefined, '', 'Übungskurs')).toBe('Übungskurs · ancrage');
});

it('chaque_ecran_a_son_titre_dans_la_langue_de_l_interface', () => {
  const titres = (langue: 'de' | 'fr') =>
    (
      [
        { ecran: 'accueil' },
        { ecran: 'compte' },
        { ecran: 'connexion' },
        { ecran: 'invitation', jeton: 'j' },
        { ecran: 'lien', jeton: 'j' },
        { ecran: 'appareils' },
        { ecran: 'admin' },
        { ecran: 'confidentialite' },
        { ecran: 'mesure' },
      ] satisfies Route[]
    ).map((ecran) => titreDeLEcran(ecran, textes[langue]));
  expect(titres('de')).toEqual([
    'Meine Kurse · ancrage',
    'Konto · ancrage',
    'Anmelden · ancrage',
    'Willkommen · ancrage',
    'Neues Gerät · ancrage',
    'Meine Geräte · ancrage',
    'Administration · ancrage',
    'Datenschutz · ancrage',
    'ancrage',
  ]);
  expect(titres('fr').slice(0, 2)).toEqual(['Mes cours · ancrage', 'Compte · ancrage']);
  // L'écran d'un cours pose lui-même son titre : son onglet, puis le titre du cours.
  expect(titreDeLEcran({ ecran: 'cours', cours: 'c', onglet: 'apercu' }, textes.de)).toBeNull();
});
