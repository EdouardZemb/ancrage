/*
 * Entendre et redire, dans un cours de langue (lot LG3), de bout en bout, à 360 × 640, sur le cours inventé
 * de `e2e/exemple-langue/` et ses vrais sons : toucher un mot le dit, à côté non, et une carte garde son
 * geste ; la réponse se dit en paraissant ; « Dire » rend la voix puis le modèle ; tout marche encore sans
 * réseau. Les sons joués se comptent, ils ne s'écoutent pas.
 */
import path from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { textesDuCours } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

test.use({ locale: 'fr-FR', viewport: { width: 360, height: 640 } });

const t = textesDuCours('fr', 'de');
const AIDE = 'Baum est masculin : ein devient einen.';

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/** Compte les sons joués, et remplace le micro par une note. */
function pageEspionnee() {
  const joues: number[] = [];
  Object.assign(globalThis, { joues });
  const jouer = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    joues.push(this.buffer?.duration ?? 0);
    return jouer.apply(this, args);
  };
  navigator.mediaDevices.getUserMedia = async () => {
    const contexte = new AudioContext();
    const sortie = contexte.createMediaStreamDestination();
    const note = contexte.createOscillator();
    note.connect(sortie);
    note.start();
    return sortie.stream;
  };
}

const joues = (page: Page): Promise<number> =>
  page.evaluate(() => (globalThis as unknown as { joues: number[] }).joues.length);

/** Touche la page au milieu du mot, ou à `ecart` pixels de son bord droit. */
async function toucherLeMot(page: Page, bloc: Locator, mot: string, ecart?: number) {
  await bloc.scrollIntoViewIfNeeded();
  const { x, y } = await bloc.evaluate(
    (noeud, { mot, ecart }) => {
      const marcheur = document.createTreeWalker(noeud, NodeFilter.SHOW_TEXT);
      while (marcheur.nextNode()) {
        const texte = marcheur.currentNode as Text;
        const debut = texte.data.indexOf(mot);
        if (debut < 0) continue;
        const plage = document.createRange();
        plage.setStart(texte, debut);
        plage.setEnd(texte, debut + mot.length);
        const { left, right, top, height } = plage.getBoundingClientRect();
        return { x: ecart === undefined ? (left + right) / 2 : right + ecart, y: top + height / 2 };
      }
      throw new Error(`« ${mot} » n'est pas affiché`);
    },
    { mot, ecart },
  );
  await page.mouse.click(x, y);
}

test('un_mot_s_entend_au_toucher_et_la_reponse_se_redit', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.addInitScript(pageEspionnee);
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
    langue: 'fr',
    exemple: path.join(DOSSIER_DU_DEPOT, 'e2e/exemple-langue'),
  });
  const bouton = (nom: string) => page.getByRole('button', { name: nom, exact: true });
  const carte = page.locator('.card.flip');

  await test.step('1. la réponse se dit quand elle paraît, et la carte garde son geste', async () => {
    await ouvrirOnglet(page, 'cartes');
    await page.getByLabel(t.choix_sens, { exact: true }).selectOption('direct');
    // La carte qui a une aide : la seule dont le verso mêle les deux langues.
    while ((await carte.locator('.front').textContent()) !== 'Ich pflanze einen Baum.') {
      await carte.click();
      await bouton(t.cartes_su).click();
    }
    await expect(bouton(t.entendre)).toBeVisible();
    const avant = await joues(page);
    await carte.click();
    await expect.poll(() => joues(page)).toBe(avant + 1);
    await sansDefilementHorizontal(page);
  });

  const aide = page.getByText(AIDE);
  await test.step('2. un mot allemand se dit ; un mot français et la marge, non', async () => {
    const avant = await joues(page);
    await toucherLeMot(page, aide, 'devient');
    await toucherLeMot(page, aide, 'einen.', 40);
    await toucherLeMot(page, aide, 'Baum');
    await expect.poll(() => joues(page)).toBe(avant + 1);
    await toucherLeMot(page, aide, 'einen');
    await expect.poll(() => joues(page)).toBe(avant + 2);
  });

  await test.step('3. la liste des mots affichés, au clavier', async () => {
    const avant = await joues(page);
    await bouton(t.mots_ouvrir).click();
    const mots = page.locator('.mots-a-dire button');
    await expect(mots).toContainText(['Ich', 'pflanze', 'einen', 'Baum']);
    await mots.first().focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect.poll(() => joues(page)).toBe(avant + 1);
    await sansDefilementHorizontal(page);
    await page.screenshot({ path: test.info().outputPath('mots.png') });
    await bouton(t.mots_fermer).click();
  });

  await test.step('4. « Dire », puis sans réseau', async () => {
    const avant = await joues(page);
    await bouton(t.dire).click();
    await expect(page.getByText(t.dire_parle)).toBeVisible();
    await page.waitForTimeout(600);
    await bouton(t.dire_fini).click();
    await expect.poll(() => joues(page), { timeout: 10_000 }).toBe(avant + 2);
    await expect(bouton(t.dire_reecouter)).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('dire.png') });
    await context.setOffline(true);
    await toucherLeMot(page, aide, 'ein');
    await expect.poll(() => joues(page)).toBe(avant + 3);
  });
});
