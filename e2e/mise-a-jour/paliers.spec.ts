/*
 * Les paliers et les objectifs du programme (lot M26), de bout en bout, sur une variante du cours
 * d'exemple : les étapes sont sous leur palier, celui en cours est ouvert, une coche se fait sans
 * réseau, et se retrouve quand l'appareil n'a plus rien et relit le serveur, comme un second appareil.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { ORIGINE } from './aide-versions.js';
import { exempleRetouche, pourChaqueEcran } from './compte-neuf.js';

const UN = 'zzzz0001';
const DEUX = 'zzzz0002';
const OBJECTIFS = ['zzzz0003', 'zzzz0004'];

/** Le cours d'exemple, ses quatre étapes sous deux paliers, la première avec deux objectifs. */
function exempleAPaliers(dossier: string): string {
  return exempleRetouche(dossier, [
    [
      'cours.yaml',
      'planning:\n',
      `planning:\n  paliers:\n    - { id: "${UN}", titre: "Die kleine Backstube", but: "Ein Rezept allein lesen und nachbacken" }\n    - { id: "${DEUX}", titre: "Die Konditorei", but: "Eine Torte backen" }\n`,
    ],
    [
      'cours.yaml',
      '      semaine: 1\n',
      `      semaine: 1\n      palier: "${UN}"\n      objectifs:\n        - { id: "${OBJECTIFS[0]}", texte: "Ich kann die Geräte in einer fremden Küche benennen." }\n        - { id: "${OBJECTIFS[1]}", texte: "Ich kann ein Rezept lesen." }\n`,
    ],
    ['cours.yaml', '      semaine: 2\n', `      semaine: 2\n      palier: "${UN}"\n`],
    ['cours.yaml', '      semaine: 3\n', `      semaine: 3\n      palier: "${DEUX}"\n`],
    ['cours.yaml', '      semaine: 4\n', `      semaine: 4\n      palier: "${DEUX}"\n`],
    ['../ids.lock', /$/, `\n${[UN, DEUX, ...OBJECTIFS].join('\n')}\n`],
  ]);
}

pourChaqueEcran((compteNeuf, { langue }) => {
  test('un_objectif_se_coche_sans_reseau_et_suit_la_personne', async ({ page, context }) => {
    test.setTimeout(60_000);
    const t = TEXTES_COURS[langue];
    await compteNeuf(page, { exemple: exempleAPaliers(test.info().outputPath('exemple')) });
    const replis = page.locator('details.palier');
    const case_ = (rang: number) => replis.first().getByRole('checkbox').nth(rang);

    await ouvrirOnglet(page, 'planning');
    await expect(replis).toHaveCount(2);
    await expect(replis.first().locator('li.chap')).toHaveCount(2);
    await expect(replis.first().locator('li.chap').first()).toBeVisible();
    await expect(replis.last().locator('li.chap').first()).toBeHidden();
    await sansDefilementHorizontal(page);
    // Toute la ligne de la case se touche, sur 44 px, sans ouvrir les cartes de l'étape.
    const cible = await replis.first().locator('.objectifs label').first().boundingBox();
    expect(cible?.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: test.info().outputPath('paliers.png'), fullPage: true });

    await context.setOffline(true);
    await replis.first().locator('.objectifs label').first().click();
    await expect(case_(0)).toBeChecked();
    await expect(page).toHaveURL(/\/planning$/);
    await context.setOffline(false);

    // L'événement est au serveur : l'appareil vidé de son journal le relit, comme un second appareil.
    await expect
      .poll(async () => {
        return page.evaluate(async () => {
          const moi = (await (await fetch('/api/moi')).json()) as { id: string };
          const id = window.location.pathname.split('/')[2];
          const lu = await fetch(`/api/cours/${id}/journal?depuis=0`, {
            headers: { 'x-ancrage-personne': moi.id },
          });
          return lu.text();
        });
      })
      .toContain('"objectif"');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Storage.clearDataForOrigin', { origin: ORIGINE, storageTypes: 'indexeddb' });
    await page.reload();
    await expect(case_(0)).toBeChecked();
    await expect(case_(1)).not.toBeChecked();
    await expect(replis.first().locator('summary')).toContainText(
      t.planning_palier_ziele.replace('{n}', '1').replace('{total}', '2'),
    );
  });
});
