/*
 * Une fiche ouverte sur ses étapes n'a rien autour d'elle (lot U3, U3-D1, U3-D2, U3-D6 à U3-D8), de
 * bout en bout, à 360 × 640 en allemand, puis à 320 × 568 en allemand et en français.
 *
 * Une fiche à remplir : ni en-tête, ni barre d'onglets ; le haut tient sur un rang, dans la largeur,
 * son bouton pour quitter fait 44 px ; à chaque étape, la page est en haut et le premier champ est
 * dans le premier écran ; la barre des étapes suit la tâche. Le « retour » du navigateur rend la
 * liste, et la fiche rouverte a gardé sa saisie.
 *
 * Une fiche qui se déroule : une tâche à glisser entamée, quittée par « retour », se retrouve telle
 * qu'elle était par la ligne de sa fiche (U3-D7). Ce qui paraît à l'ouverture et à la sortie n'écoute
 * pas le doigt d'abord (U3-D12).
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet, rendreLaFicheNeuve } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { pourChaqueEcran } from './compte-neuf.js';

/** Le côté d'une cible, en px, pour le pouce (U2-D19). */
const CIBLE = 44;

/** La fiche à venir de l'exemple, et sa fiche corrigée. */
const A_VENIR = 'Arbeitsblatt 2 – Am Herd';
const CORRIGEE = 'Arbeitsblatt 1 – In der Küche';

/** Ce qui reçoit une réponse dans une tâche : un champ, une liste, une case ou un bouton (U3-D8). */
const CHAMPS = '.tache :is(select, input, textarea, button)';

function ligne(page: Page, titre: string): Locator {
  return page.locator('li.chap', { hasText: titre });
}

/** Le haut et le bas de `bloc` dans la fenêtre, en px. */
async function bords(bloc: Locator): Promise<{ haut: number; bas: number }> {
  const boite = await bloc.boundingBox();
  if (boite === null) throw new Error('le bloc n’est pas à l’écran');
  return { haut: boite.y, bas: boite.y + boite.height };
}

/** Ni en-tête, ni barre d'onglets : le cours ne rend que l'écran de la fiche (U3-D1). */
async function rienAutour(page: Page): Promise<void> {
  await expect(page.getByRole('tablist')).toHaveCount(0);
  await expect(page.locator('.cours header.top')).toHaveCount(0);
}

/**
 * Touche `bouton` et rend ce que l'écran qui paraît fait du doigt, à l'image suivante, puis le pied de
 * page, qui remonte sous le doigt quand cet écran est plus court : `none` tant que le cours est sourd
 * (U3-D12). Lu dans la page, d'un seul tenant : les 400 ms ne s'attendent pas.
 */
function toucherPuisLire(bouton: Locator): Promise<string[]> {
  return bouton.evaluate(async (element: HTMLElement) => {
    element.click();
    await new Promise((fini) => requestAnimationFrame(() => requestAnimationFrame(fini)));
    return ['.cours section', 'footer .lien-notice'].map(
      (selecteur) =>
        getComputedStyle(document.querySelector(selecteur) as HTMLElement).pointerEvents,
    );
  });
}

pourChaqueEcran((compteNeuf, ecran) => {
  const t = TEXTES_COURS[ecran.langue];

  test('une_fiche_a_remplir_n_a_rien_autour_et_son_premier_champ_est_dans_le_premier_ecran', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await compteNeuf(page);
    await ouvrirOnglet(page, 'feuilles');
    await ligne(page, A_VENIR)
      .getByRole('button', { name: t.feuilles_ausfuellen, exact: true })
      .click();
    const haut = page.locator('.cours .haut-de-fiche');
    const etape = haut.locator('.progressline');
    const quitter = haut.getByRole('button', { name: t.feuilles_verlassen, exact: true });
    await expect(quitter).toBeVisible();
    await rienAutour(page);
    const total = (await page.locator('.cours nav.etapes button').count()) - 1;
    expect(total, 'étapes de la fiche').toBeGreaterThan(5);

    for (let n = 1; n <= total; n += 1) {
      await expect(etape).toHaveText(formater(t.feuilles_aufgabe, { n, total }));
      const mesures = await page.evaluate((champs) => {
        const boite = (e: Element | null) => e?.getBoundingClientRect();
        const ligneDuHaut = boite(document.querySelector('.haut-de-fiche'));
        const bouton = boite(document.querySelector('.haut-de-fiche button'));
        const texte = boite(document.querySelector('.haut-de-fiche .progressline'));
        const champ = boite(document.querySelector(champs));
        return {
          defilement: window.scrollY,
          largeur: document.documentElement.clientWidth,
          hauteur: window.innerHeight,
          droiteDuHaut: ligneDuHaut?.right,
          cotes: [bouton?.width, bouton?.height],
          milieux: [bouton, texte].map((b) => (b ? b.top + b.height / 2 : undefined)),
          basDuChamp: champ?.bottom,
          basDeLaTache: boite(document.querySelector('.tache'))?.bottom,
          barre: boite(document.querySelector('nav.etapes'))?.top,
          basDeLaBarre: boite(document.querySelector('nav.etapes'))?.bottom,
          pied: boite(document.querySelector('.controls.pied'))?.top,
        };
      }, CHAMPS);
      const ou = `étape ${n}`;
      // La page est en haut, et le premier champ dans le premier écran (U3-D8).
      expect(mesures.defilement, `défilement, ${ou}`).toBe(0);
      expect(mesures.basDuChamp, `bas du premier champ, ${ou}`).toBeLessThanOrEqual(
        mesures.hauteur,
      );
      // Le haut : un seul rang, dans la largeur, et un bouton pour quitter à la taille du pouce.
      expect(mesures.droiteDuHaut, `droite du haut, ${ou}`).toBeLessThanOrEqual(mesures.largeur);
      expect(
        Math.abs((mesures.milieux[0] ?? 0) - (mesures.milieux[1] ?? 99)),
        `un rang, ${ou}`,
      ).toBeLessThan(2);
      for (const cote of mesures.cotes)
        expect(cote, `bouton pour quitter, ${ou}`).toBeGreaterThanOrEqual(CIBLE);
      // La barre des étapes suit la tâche, au-dessus de « Zurück » et « Weiter » (U3-D6).
      expect(mesures.barre, `barre sous la tâche, ${ou}`).toBeGreaterThanOrEqual(
        mesures.basDeLaTache ?? Number.POSITIVE_INFINITY,
      );
      expect(mesures.pied, `pied sous la barre, ${ou}`).toBeGreaterThanOrEqual(
        mesures.basDeLaBarre ?? Number.POSITIVE_INFINITY,
      );
      if (n < total) await page.getByRole('button', { name: t.suivante, exact: true }).click();
    }

    // Le dernier écran : la même ligne, le titre dans son cadre, la barre sous lui, rien autour.
    await page.getByRole('button', { name: t.suivante, exact: true }).click();
    await expect(etape).toHaveText(t.feuilles_ende);
    await expect(page.locator('.cours .done h2')).toHaveText(A_VENIR);
    await rienAutour(page);
    // Les étapes encore ouvertes, toutes ici, se replient dans le cadre : rien ne dépasse l'écran.
    await sansDefilementHorizontal(page);
    const ouvertes = await bords(page.locator('.cours .done nav.etapes button').last());
    const cadre = await bords(page.locator('.cours .done'));
    expect(ouvertes.bas, 'la dernière étape ouverte, dans le cadre').toBeLessThan(cadre.bas);
    expect((await bords(page.locator('.cours nav.etapes').last())).haut).toBeGreaterThanOrEqual(
      cadre.bas,
    );

    // Une saisie à la première étape, rangée sur l'appareil : sa marque dans la barre le dit.
    const premiere = page.locator('.cours nav.etapes button').first();
    await premiere.click();
    const liste = page.locator('.tache select').first();
    const choix = (await liste.locator('option').nth(1).textContent()) as string;
    await liste.selectOption({ label: choix });
    await expect(premiere).toHaveAccessibleName(new RegExp(`, ${t.feuilles_etape_entamee}$`));

    // « retour » rend la liste, avec tout autour ; la fiche rouverte a gardé sa saisie.
    await page.goBack();
    await expect(page.getByRole('tablist')).toBeVisible();
    await expect(page.locator('.cours header.top')).toBeVisible();
    await expect(page).toHaveURL(/\/feuilles$/);
    await ligne(page, A_VENIR)
      .getByRole('button', { name: t.feuilles_weiter_ausfuellen, exact: true })
      .click();
    await rienAutour(page);
    await expect(etape).toHaveText(formater(t.feuilles_aufgabe, { n: 1, total }));
    await expect(page.locator('.tache select').first()).toHaveValue(choix);

    // Le bouton quitte de même.
    await quitter.click();
    await expect(page.getByRole('tablist')).toBeVisible();
    await expect(ligne(page, A_VENIR)).toBeVisible();
  });

  test('un_deroule_quitte_par_retour_se_rouvre_sa_tache_a_glisser_telle_qu_elle_etait', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await compteNeuf(page);
    await ouvrirOnglet(page, 'feuilles');
    const fiche = ligne(page, CORRIGEE);
    // Le premier passage, tout en « Weiss ich nicht » : la fiche est faite, et se déroule ensuite.
    await rendreLaFicheNeuve(page, fiche, undefined, t);
    await page.getByRole('button', { name: t.feuilles_zurueck, exact: true }).first().click();
    await fiche.getByRole('button', { name: t.feuilles_neu_beginnen, exact: true }).click();
    await rienAutour(page);
    const etape = page.locator('.cours .haut-de-fiche .progressline');
    await expect(etape).toHaveText(
      new RegExp(`^${formater(t.feuilles_aufgabe, { n: 1, total: '' })}`),
    );

    // Un terme posé sur sa cible, sans « Prüfen » : rien n'est au journal.
    const tache = page.locator('.cours .tache');
    await tache.getByRole('button', { name: 'Sieb', exact: true }).click();
    await tache.getByRole('button', { name: 'Teigwaren abgiessen' }).click();
    await expect(tache.getByRole('button', { name: t.pruefen, exact: true })).toBeVisible();
    const entamee = await tache.innerHTML();

    await page.goBack();
    await expect(page.getByRole('tablist')).toBeVisible();
    // La ligne de la fiche reprend le déroulé gardé ; son résultat reste à côté.
    await expect(
      fiche.getByRole('button', { name: t.feuilles_ergebnis, exact: true }),
    ).toBeVisible();
    const reprendre = fiche.getByRole('button', { name: t.feuilles_weitermachen, exact: true });
    // Un second toucher ne répond à rien : ni à l'ouverture, ni, dans la liste, à la sortie.
    expect(await toucherPuisLire(reprendre), 'la fiche qui s’ouvre').toEqual(['none', 'none']);
    await rienAutour(page);
    const quitter = page.getByRole('button', { name: t.feuilles_verlassen, exact: true });
    // La marque de l'ouverture est tombée : celle qui se lit ensuite est de la sortie.
    await expect(page.locator('body')).not.toHaveAttribute('data-cours-sourd', '');
    expect(await toucherPuisLire(quitter), 'la liste qui revient').toEqual(['none', 'none']);
    await reprendre.click();

    await rienAutour(page);
    expect(await tache.innerHTML()).toBe(entamee);

    // Un second « retour », depuis la liste, quitte l'onglet : la fiche n'a laissé aucune étape.
    await page.goBack();
    await expect(page.getByRole('tablist')).toBeVisible();
    await page.goBack();
    await expect(page).not.toHaveURL(/\/feuilles$/);
  });
});
