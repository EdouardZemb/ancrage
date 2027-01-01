/*
 * Les paliers et les objectifs du programme (lot M26), de bout en bout, sur une variante du cours
 * d'exemple : les étapes sont sous leur palier, celui en cours est ouvert, une coche se fait sans
 * réseau, et se retrouve quand l'appareil n'a plus rien et relit le serveur, comme un second appareil.
 * L'examen d'un palier est annoncé, passé, manqué, repassé, validé, et le reste après un passage
 * moins bon. Le programme se décale, l'autre appareil le voit, et un geste le ramène.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { preparerCours } from '../../src/domaine/cours/prepare.js';
import { reponseAttendue } from '../../src/domaine/seances/examen.js';
import { relirePassage } from '../../src/domaine/seances/examen-garde.js';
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

/** Les mêmes paliers, dans un cours qui laisse décaler son programme. */
function exempleDecalable(dossier: string): string {
  const exemple = exempleAPaliers(dossier);
  const chemin = path.join(exemple, 'kueche', 'cours.yaml');
  const texte = readFileSync(chemin, 'utf8');
  writeFileSync(chemin, texte.replace('planning:\n', 'planning:\n  decalage: true\n'));
  return exemple;
}

/** Trois paliers : l'examen du premier est ouvert dès le départ, celui du second dans sept jours. */
function exempleAExamens(dossier: string): string {
  const [TROIS] = OBJECTIFS;
  const examen = (semaine: number) => `examen: { semaine: ${semaine}, taille: 5, barre: 0.6 }`;
  return exempleRetouche(dossier, [
    [
      'cours.yaml',
      'planning:\n',
      `planning:\n  paliers:\n    - { id: "${UN}", titre: "Die kleine Backstube", but: "Ein Rezept lesen", ${examen(1)} }\n    - { id: "${DEUX}", titre: "Zutaten", but: "Einkaufen", ${examen(2)} }\n    - { id: "${TROIS}", titre: "Die Konditorei", but: "Eine Torte backen" }\n`,
    ],
    ['cours.yaml', '      semaine: 1\n', `      semaine: 1\n      palier: "${UN}"\n`],
    ['cours.yaml', '      semaine: 2\n', `      semaine: 2\n      palier: "${DEUX}"\n`],
    ['cours.yaml', '      semaine: 3\n', `      semaine: 3\n      palier: "${TROIS}"\n`],
    ['cours.yaml', '      semaine: 4\n', `      semaine: 4\n      palier: "${TROIS}"\n`],
    ['../ids.lock', /$/, `\n${[UN, DEUX, TROIS].join('\n')}\n`],
  ]);
}

/**
 * Commence l'examen, répond juste aux `justes` premières questions, passe les autres, et rend. Les
 * réponses viennent du passage que l'onglet garde et du cours que le serveur envoie.
 */
async function passer(page: Page, t: Record<string, string>, justes: number): Promise<void> {
  const cours = page.locator('.cours');
  await cours.getByRole('button', { name: t.examen_starten }).click();
  await expect(cours.locator('.avancement')).toBeVisible();
  const { servi, garde } = await page.evaluate(async () => {
    const cle = Object.keys(sessionStorage).find((nom) => nom.startsWith('ancrage.pruefung.'));
    const moi = (await (await fetch('/api/moi')).json()) as { id: string };
    const reponse = await fetch(`/api/cours/${window.location.pathname.split('/')[2]}`, {
      headers: { 'x-ancrage-personne': moi.id },
    });
    return {
      servi: await reponse.json(),
      garde: JSON.parse(sessionStorage.getItem(cle ?? '') ?? '{}'),
    };
  });
  const passage = relirePassage(garde, preparerCours(servi));
  if (passage === undefined) throw new Error('aucun passage gardé');
  const { questions } = passage.examen;
  for (const [rang, question] of questions.entries()) {
    await expect(cours.locator('.avancement')).toHaveText(
      formater(t.examen_frage, { n: rang + 1, total: questions.length }),
    );
    if (rang >= justes) {
      const nom = rang === questions.length - 1 ? t.examen_zur_abgabe : t.examen_ueberspringen;
      await cours.getByRole('button', { name: nom }).click();
    } else if (question.options === undefined) {
      await cours.locator('form.typed input').fill(reponseAttendue(question));
      await cours.locator('form.typed input').press('Enter');
    } else {
      await cours
        .locator('.options button')
        .nth(question.options.indexOf(reponseAttendue(question)))
        .click();
    }
  }
  await cours.getByRole('button', { name: t.examen_abgeben, exact: true }).click();
}

/** Attend qu'un événement de ce type soit au serveur, pour ce cours. */
async function auServeur(page: Page, type: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const moi = (await (await fetch('/api/moi')).json()) as { id: string };
        const id = window.location.pathname.split('/')[2];
        const lu = await fetch(`/api/cours/${id}/journal?depuis=0`, {
          headers: { 'x-ancrage-personne': moi.id },
        });
        return lu.text();
      }),
    )
    .toContain(`"${type}"`);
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
    await auServeur(page, 'objectif');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Storage.clearDataForOrigin', { origin: ORIGINE, storageTypes: 'indexeddb' });
    await page.reload();
    await expect(case_(0)).toBeChecked();
    await expect(case_(1)).not.toBeChecked();
    await expect(replis.first().locator('summary')).toContainText(
      t.planning_palier_ziele.replace('{n}', '1').replace('{total}', '2'),
    );
  });

  test('le_programme_decale_ici_l_est_sur_l_autre_appareil_et_revient', async ({
    page,
    context,
    browser,
  }) => {
    test.setTimeout(90_000);
    const t = TEXTES_COURS[langue];
    await compteNeuf(page, { exemple: exempleDecalable(test.info().outputPath('exemple')) });
    await ouvrirOnglet(page, 'planning');

    const panneau = (ou: Page) =>
      ou.locator('details.rythme').filter({ hasText: t.decalage_titre });
    /** La ligne de la dernière étape, qui dit son jour ; elle peut être repliée. */
    const derniere = (ou: Page) => ou.locator('li.chap').last();
    const jour = async (ou: Page) =>
      (await derniere(ou).textContent())?.match(/\d\d[./]\d\d[./]\d{4}/)?.[0];
    const avant = await jour(page);
    expect(avant).toBeDefined();
    await panneau(page).locator('summary').click();
    await panneau(page).getByRole('combobox').selectOption('2');
    await expect(panneau(page)).toContainText(avant ?? '');
    await sansDefilementHorizontal(page);
    await page.screenshot({ path: test.info().outputPath('decaler.png'), fullPage: true });
    await panneau(page).getByRole('button', { name: t.decalage_decaler }).click();
    await expect(derniere(page)).not.toContainText(avant ?? '');
    await expect(panneau(page).getByRole('status')).toHaveText(t.decalage_fait);
    const apres = await jour(page);
    await page.screenshot({ path: test.info().outputPath('decale.png'), fullPage: true });

    await auServeur(page, 'decalage');
    // L'autre appareil, à la même personne, n'a rien au départ : il lit le serveur.
    const autre = await browser.newContext({
      ...test.info().project.use,
      storageState: { cookies: await context.cookies(), origins: [] },
    });
    const ailleurs = await autre.newPage();
    await ailleurs.goto(page.url());
    await expect(derniere(ailleurs)).toContainText(apres ?? '');

    // Il revient en arrière ; le premier le voit en rouvrant.
    await panneau(ailleurs).locator('summary').click();
    await panneau(ailleurs).getByRole('button', { name: t.decalage_revenir }).click();
    await expect(derniere(ailleurs)).toContainText(avant ?? '');
    await expect(panneau(ailleurs).getByRole('button', { name: t.decalage_revenir })).toHaveCount(
      0,
    );
    await expect
      .poll(async () => {
        await page.reload();
        await expect(derniere(page)).toBeAttached();
        return jour(page);
      })
      .toBe(avant);
    await autre.close();
  });

  test('un_examen_de_palier_manque_repasse_puis_valide_le_reste', async ({ page }) => {
    test.setTimeout(90_000);
    const t = TEXTES_COURS[langue];
    const cours = page.locator('.cours');
    const bouton = (name: string) => cours.getByRole('button', { name });
    await compteNeuf(page, { exemple: exempleAExamens(test.info().outputPath('exemple')) });

    // « Heute » offre l'examen ouvert, et annonce le suivant.
    const vers = formater(t.palier_zur_pruefung, { palier: 'Die kleine Backstube' });
    await expect(bouton(vers)).toBeVisible();
    await expect(cours).toContainText(formater(t.palier_annonce_n, { palier: 'Zutaten', n: 7 }));
    await sansDefilementHorizontal(page);
    await page.screenshot({ path: test.info().outputPath('heute.png'), fullPage: true });

    await bouton(vers).click();
    await expect(cours).toContainText(
      formater(t.palier_reglages, { n: 5, minutes: 5, pourcent: 60 }),
    );
    await page.screenshot({ path: test.info().outputPath('reglages.png'), fullPage: true });
    // Une réponse juste sur cinq : un examen laissé vide ne compterait pas (M29-D1).
    await passer(page, t, 1);
    await expect(cours.locator('.pill.ko')).toHaveText(t.palier_pas_valide);
    await sansDefilementHorizontal(page);
    await page.screenshot({ path: test.info().outputPath('manque.png'), fullPage: true });

    // Les fautes disent quoi revoir dans le programme aussi, qui offre toujours l'examen.
    await ouvrirOnglet(page, 'planning');
    const palier = page.locator('details.palier').first();
    await expect(palier.locator('summary')).toContainText(t.palier_examen_a_repasser);
    await expect(palier.locator('.examen-de-palier p')).toBeVisible();
    await sansDefilementHorizontal(page);
    await page.screenshot({ path: test.info().outputPath('programme.png'), fullPage: true });
    await bouton(vers).click();
    await passer(page, t, 3);
    await expect(cours.locator('.pill.ok')).toHaveText(t.palier_valide);

    // Un passage moins bon ne retire rien, et « Heute » n'offre plus cet examen.
    await bouton(t.palier_nochmal).click();
    // Une réponse juste sur cinq : un examen laissé vide ne compterait pas (M29-D1).
    await passer(page, t, 1);
    await expect(cours.locator('.pill.ok')).toHaveText(t.palier_deja_valide);
    await ouvrirOnglet(page, 'heute');
    await expect(cours.locator('.progressline').first()).toBeVisible();
    await expect(bouton(vers)).toHaveCount(0);
  });
});
