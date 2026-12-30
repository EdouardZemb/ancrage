/*
 * Deux appareils de la même personne (lot H3), de bout en bout : une série commencée sur le premier,
 * quelques cartes faites sur le second, puis le retour au premier. Il se synchronise en revenant au premier
 * plan, compte les réponses du second, et ne repose pas ses cartes ; celle qui était à l'écran y reste.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect, type Page } from '@playwright/test';
import { compteDeHeute, repondreALaTete } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, surUnSecondAppareil } from './compte-neuf.js';

test.use({ locale: 'de-DE' });
let serveur: VersionServie | undefined;
test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/** Les réponses que la page envoie au journal, dans l'ordre, une fois chacune. */
function reponsesEnvoyees(page: Page): Map<string, { unite: string; juste: boolean }> {
  const reponses = new Map<string, { unite: string; juste: boolean }>();
  page.on('request', (requete) => {
    if (requete.method() !== 'POST' || !requete.url().endsWith('/journal')) return;
    const { evenements } = requete.postDataJSON() as {
      evenements: { id: string; unite: string; resultat: { juste: boolean } }[];
    };
    for (const { id, unite, resultat } of evenements) {
      reponses.set(id, { unite, juste: resultat.juste });
    }
  });
  return reponses;
}

/** La page passe à l'arrière-plan, puis revient une minute plus tard. */
async function quitterPuisRevenir(page: Page, entreTemps: () => Promise<void>): Promise<void> {
  const passerA = (etat: 'hidden' | 'visible') =>
    page.evaluate((visibilite) => {
      Object.defineProperty(document, 'visibilityState', { value: visibilite, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, etat);
  await passerA('hidden');
  await entreTemps();
  await page.evaluate(() => {
    const vraie = Date.now;
    Date.now = () => vraie() + 60_000;
    document.addEventListener('visibilitychange', () => {
      Date.now = vraie;
    });
  });
  await passerA('visible');
}

test('le_premier_appareil_ne_repose_pas_ce_que_le_second_a_fait', async ({ page }) => {
  test.setTimeout(90_000);
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  const ici = reponsesEnvoyees(page);
  await repondreALaTete(page);
  const avant = await compteDeHeute(page);
  expect(avant.restantes).toBeGreaterThan(1);
  // La question seule : sa mention (« neue Karte », la boîte) suit, elle, la réponse du second appareil.
  const laQuestion = async () =>
    (await page.locator('.cours .card').innerText()).split('\n').slice(0, 2).join('\n');
  const question = await laQuestion();

  await surUnSecondAppareil(page, async (second) => {
    const laBas = reponsesEnvoyees(second);
    await quitterPuisRevenir(page, async () => {
      await expect.poll(() => ici.size).toBe(1);
      await second.goto(page.url());
      // L'historique est là : la réponse du premier appareil y compte.
      await expect.poll(async () => (await compteDeHeute(second)).faites).toBe(1);
      // Il finit la série : la carte que le premier appareil montre, et toutes les suivantes.
      for (let n = 0; n < avant.restantes; n++) await repondreALaTete(second);
      await expect.poll(() => laBas.size, { timeout: 15_000 }).toBe(avant.restantes);
    });

    await expect.poll(async () => (await compteDeHeute(page)).restantes).toBe(1);
    expect(await laQuestion()).toBe(question);

    // Le reste de la série. Une carte à saisir, vérifiée à vide, est manquée : elle reste à revoir ici.
    // Parmi les sues là-bas, seule celle qui était à l'écran peut se refaire.
    const sues = [...laBas.values()].filter(({ juste }) => juste).map(({ unite }) => unite);
    expect(sues.length).toBeGreaterThan(0);
    const fin = page.locator('.cours .done');
    let posees = 1;
    for (; posees < 60 && !(await fin.isVisible()); posees++) await repondreALaTete(page);
    await expect(fin).toBeVisible();
    await expect.poll(() => ici.size, { timeout: 15_000 }).toBe(posees);
    const [, , ...suivantes] = [...ici.values()].map(({ unite }) => unite);
    expect(suivantes.filter((unite) => sues.includes(unite))).toEqual([]);
  });
});
