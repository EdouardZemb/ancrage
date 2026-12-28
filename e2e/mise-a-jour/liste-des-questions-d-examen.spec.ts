/*
 * La liste des questions d'un examen, avant de le rendre (lot U3, U3-D5), de bout en bout, à
 * 360 × 640 en allemand, puis à 320 × 568 en allemand et en français.
 *
 * L'avancement d'une question ouvre la liste : une ligne par question, haute de 44 px, qui ne sort
 * pas de l'écran, avec son état, dont le plus long, celui d'une question répondue, laisse sa place
 * au début de l'énoncé. Sous la liste, la phrase qui compte ce qui manque (U2-D25) tient
 * dans son cadre, et « Abgeben » en est le seul bouton, sous la dernière ligne. Toucher la dernière
 * ligne, la liste défilée jusqu'en bas, rend sa question, dont le haut est dans l'écran.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pourChaqueEcran } from './compte-neuf.js';

/** La hauteur d'une cible, en px, pour le pouce (U2-D19). */
const CIBLE = 44;

/** La largeur qu'une ligne garde au moins à son énoncé, en px : une dizaine de caractères. */
const ENONCE = 90;

pourChaqueEcran((compteNeuf, ecran) => {
  const t = TEXTES_COURS[ecran.langue];

  test('la_liste_des_questions_d_un_examen_tient_dans_l_ecran_et_rend_chaque_question', async ({
    page,
  }) => {
    await compteNeuf(page);
    const cours = page.locator('.cours');
    await ouvrirOnglet(page, 'examen');
    await page.getByRole('combobox', { name: t.examen_fragen }).selectOption('20');
    await page.getByRole('button', { name: t.examen_starten }).click();
    const avancement = cours.locator('.avancement');
    await expect(avancement).toHaveText(/ 1 \/ \d+$/);
    const total = Number(/ \/ (\d+)$/.exec((await avancement.textContent()) ?? '')?.[1]);
    expect(total, 'questions de l’examen').toBeGreaterThan(10);
    // Une réponse à la première question : une proposition, ou une saisie.
    const proposition = cours.locator('.options button').first();
    if (await proposition.isVisible()) await proposition.click();
    else {
      await cours.locator('form.typed input').fill('Murmelkrat');
      await cours.locator('form.typed input').press('Enter');
    }
    await expect(avancement).toHaveText(formater(t.examen_frage, { n: 2, total }));
    expect((await avancement.boundingBox())?.height).toBeGreaterThanOrEqual(CIBLE);

    await avancement.click();

    // Une ligne par question, haute pour le pouce, dans la largeur de l'écran.
    const lignes = cours.locator('.questions-d-examen li');
    await expect(lignes).toHaveCount(total);
    await expect(cours.locator('.questions-d-examen .pill')).toHaveText([
      t.examen_frage_beantwortet,
      ...Array.from({ length: total - 1 }, () => t.examen_frage_offen),
    ]);
    await expect(cours.locator('.progressline')).toHaveText(
      formater(t.examen_beantwortet, { n: 1, total }),
    );
    let bas = 0;
    for (const ligne of await lignes.all()) {
      const boite = await ligne.boundingBox();
      expect(boite?.height).toBeGreaterThanOrEqual(CIBLE);
      // L'état et le bouton de la ligne restent dans l'écran, et l'énoncé garde sa place.
      for (const partie of ['.pill', 'button']) {
        const droite = await ligne.locator(partie).boundingBox();
        expect((droite?.x ?? 0) + (droite?.width ?? ecran.largeur + 1)).toBeLessThanOrEqual(
          ecran.largeur,
        );
      }
      expect((await ligne.locator('.title').boundingBox())?.width).toBeGreaterThanOrEqual(ENONCE);
      bas = (boite?.y ?? 0) + (boite?.height ?? 0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(ecran.largeur);

    // La phrase qui compte ce qui manque, puis « Abgeben », seul bouton du cadre, sous la liste.
    const cadre = cours.locator('.confirm');
    await expect(cadre).toContainText(formater(t.examen_ohne_antwort_n, { n: total - 1 }));
    const boite = await cadre.boundingBox();
    expect(boite?.y).toBeGreaterThanOrEqual(bas);
    expect(boite?.x).toBeGreaterThanOrEqual(0);
    expect((boite?.x ?? 0) + (boite?.width ?? ecran.largeur + 1)).toBeLessThanOrEqual(
      ecran.largeur,
    );
    const boutons = cadre.getByRole('button');
    await expect(boutons).toHaveText([t.examen_abgeben]);
    const rendre = await boutons.boundingBox();
    expect(rendre?.height).toBeGreaterThanOrEqual(CIBLE);
    expect((rendre?.x ?? 0) + (rendre?.width ?? ecran.largeur)).toBeLessThanOrEqual(
      (boite?.x ?? 0) + (boite?.width ?? 0),
    );

    // La dernière ligne, touchée la liste défilée jusqu'en bas, rend sa question par le haut.
    await lignes.last().scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await cours.getByRole('button', { name: formater(t.examen_zur_frage, { n: total }) }).click();
    await expect(avancement).toHaveText(formater(t.examen_frage, { n: total, total }));
    await expect(cadre).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(avancement).toBeInViewport();
  });
});
