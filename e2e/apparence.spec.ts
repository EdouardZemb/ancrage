import { expect } from '@playwright/test';
// Sans violation de la politique de sécurité du contenu (R37) : elle refuserait un script en ligne.
import { test } from './aide-csp.js';

const FOND_CLAIR = 'rgb(244, 247, 248)';
const FOND_SOMBRE = 'rgb(14, 23, 28)';

test('le_choix_l_emporte_sur_le_telephone_avant_l_application', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const fond = page.locator('body');
  await expect(fond).toHaveCSS('background-color', FOND_SOMBRE);

  await page.evaluate(() => localStorage.setItem('ancrage.apparence', 'light'));
  // Sans le code de l'application : la page est déjà claire avant qu'il ne se lance.
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);
  await expect(fond).toHaveCSS('background-color', FOND_CLAIR);
});
