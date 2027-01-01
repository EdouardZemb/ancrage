/*
 * Un texte à lire, à la place de cartes neuves (lot M32), de bout en bout, sur le cours d'exemple dont
 * le premier texte nomme quatre cartes déjà sues : la fin d'une séance le propose à côté de la série
 * suivante. « Pas maintenant » rend la suite d'avant ; le bouton ouvre ce texte. Lu, il ne se propose
 * plus. À 360 px en allemand, puis à 320 px dans les deux langues.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { finirUneSeance, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { exempleRetouche, pourChaqueEcran } from './compte-neuf.js';
import { rangerDesReponsesPassees } from './reponses-passees.js';

/** Les quatre abréviations du premier texte, et la carte dont chacune prend le nom ici. */
const TERMES = [
  ['[[g|', 'Schwingbesen', 'xyv4pn7g'],
  ['[[EL|', 'Wallholz', 'e9h6gpkb'],
  ['[[TL|', 'Sparschäler', 'b16b3tva'],
  ['[[Min.|', 'Bratpfanne', 'q14fsvzw'],
] as const;

pourChaqueEcran((compteNeuf, ecran) => {
  test(`un_texte_a_lire_a_la_place_de_cartes_neuves_${ecran.nom}`, async ({ page }) => {
    test.setTimeout(90_000);
    const t = TEXTES_COURS[ecran.langue];
    await compteNeuf(page, {
      // Un cours sans programme, dont les cartes neuves du jour ne tiennent pas dans une série.
      exemple: exempleRetouche(test.info().outputPath('exemple'), [
        ['cours.yaml', /^planning:\n(?: .*\n)+/m, ''],
        ['cours.yaml', 'nouvelles_par_seance: 15', 'nouvelles_par_seance: 60'],
        ...TERMES.map(([forme, carte]) => ['rezepte.yaml', forme, `[[${carte}|`] as const),
      ]),
    });
    rangerDesReponsesPassees(
      test.info().outputPath('ancrage.sqlite'),
      TERMES.map(([, , unite]) => ({ unite, jour: 0 })),
      10,
    );
    await page.reload();

    const onglet = page.locator('#onglet-courant');
    await finirUneSeance(page, t);
    const lire = onglet.getByRole('button', { name: t.texte_lire });
    const plusTard = onglet.getByRole('button', { name: t.invitation_pas_maintenant });
    // Quatre termes et deux questions, à huit secondes chacun tant que le rythme n'est pas connu.
    await expect(onglet).toContainText(formater(t.texte_propose, { n: 6, titre: 'Rösti', min: 1 }));
    await expect(onglet.locator('.done button.primary')).toHaveText([t.heute_encore]);
    await sansDefilementHorizontal(page);
    for (const bouton of [lire, plusTard]) {
      expect((await bouton.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    await onglet.screenshot({ path: test.info().outputPath('texte-propose.png') });

    if (ecran.langue === 'fr') {
      await plusTard.click();
      await expect(lire).toHaveCount(0);
      await expect(onglet.getByRole('button', { name: t.heute_vers_feuilles })).toBeVisible();
      return;
    }
    await lire.click();
    await expect(page.locator('#onglet-textes')).toHaveAttribute('aria-selected', 'true');
    await expect(onglet.getByRole('heading', { name: 'Rösti' })).toBeVisible();
    for (let reponse = 0; reponse < 6; reponse++) {
      await onglet.locator('.options button').first().click();
    }
    await expect(onglet.locator('.done')).toBeVisible();
    await ouvrirOnglet(page, 'heute');
    await expect(onglet.locator('.done')).toBeVisible();
    await expect(lire).toHaveCount(0);
  });
});
