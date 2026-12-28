/*
 * Répondre à voix haute (lot E2), de bout en bout : le vrai worker et le vrai moteur WebAssembly, sous
 * la vraie politique de contenu, avec un micro et un modèle factices. Le modèle de `voix-factice/` trouve
 * tout également ressemblant : quoi qu'on dise, il doute. Un doute prouve donc que le son est allé du
 * micro au modèle, et que la réponse en est revenue. Le vrai modèle, de 130 Mo, est dans l'image.
 */
import path from 'node:path';
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { test } from '../aide-csp.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';
import { rangerDesReponsesPassees, solide } from './reponses-passees.js';

test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;
/** Des définitions dont la réponse est un seul mot. */
const CARTES = ['xyv4pn7g:inverse', 'e9h6gpkb:inverse'];

let serveur: VersionServie | undefined;

test.beforeEach(() => {
  process.env.ANCRAGE_VOIX = path.join(import.meta.dirname, 'voix-factice');
});

test.afterEach(async () => {
  delete process.env.ANCRAGE_VOIX;
  await serveur?.arreter();
  serveur = undefined;
});

/** Un micro au souffle léger, comme un vrai, où `parler` fait entendre une note d'une demi-seconde. */
function microFactice() {
  navigator.mediaDevices.getUserMedia = async () => {
    const contexte = new AudioContext();
    const sortie = contexte.createMediaStreamDestination();
    const souffle = contexte.createBufferSource();
    souffle.buffer = contexte.createBuffer(1, contexte.sampleRate, contexte.sampleRate);
    souffle.buffer.getChannelData(0).forEach((_, i, son) => {
      son[i] = (Math.random() - 0.5) * 0.004;
    });
    souffle.loop = true;
    souffle.connect(sortie);
    souffle.start();
    Object.assign(globalThis, {
      parler: () => {
        const note = contexte.createOscillator();
        note.connect(sortie);
        note.start();
        note.stop(contexte.currentTime + 0.5);
      },
    });
    return sortie.stream;
  };
}

test('une_reponse_dite_est_jugee_sur_le_telephone_sans_reseau', async ({ page, context }) => {
  await page.addInitScript(microFactice);
  const base = test.info().outputPath('ancrage.sqlite');
  serveur = await compteNeufSurHeute(page, base);
  rangerDesReponsesPassees(base, CARTES.flatMap(solide));
  await page.reload();
  const bouton = (nom: string) => page.getByRole('button', { name: nom, exact: true });
  const verdict = page.locator('.card [role="status"]');

  await test.step('1. le modèle se charge à la demande, et se garde', async () => {
    await bouton(t.ecoute_ouvrir).click();
    await expect(page.getByLabel(t.voix_an)).toHaveCount(0);
    await bouton(formater(t.voix_laden, { n: 0 })).click();
    await expect(page.getByLabel(t.voix_an)).toBeChecked();
    // Une écoute ordinaire reste le choix de départ : la case se coche à nouveau.
    await bouton(t.ecoute_zurueck).click();
    await bouton(t.ecoute_ouvrir).click();
    await page.getByLabel(t.voix_an).check();
  });

  await test.step('2. la première carte : une note, un doute, un appui', async () => {
    await bouton(formater(t.ecoute_minuten, { n: 5 })).click();
    await expect(page.getByText(t.ecoute_offline)).toBeVisible();
    await context.setOffline(true);
    await page.locator('audio.ecoute').evaluate((son: HTMLAudioElement) => son.play());
    await expect(verdict).toHaveText(t.voix_parle, { timeout: 20_000 });
    await page.evaluate(() => (globalThis as unknown as { parler(): void }).parler());
    await expect(verdict).toHaveText(t.voix_doute, { timeout: 10_000 });
    await expect(page.locator('.card .back')).toBeVisible();
    await bouton(t.cartes_su).click();
  });

  await test.step('3. la seconde : personne ne parle', async () => {
    await expect(verdict).toHaveText(t.voix_parle, { timeout: 20_000 });
    await expect(verdict).toHaveText(t.voix_silence, { timeout: 10_000 });
    await bouton(t.ecoute_beenden).click();
    await expect(page.getByText(formater(t.ecoute_bilan, { su: 1, revoir: 0 }))).toBeVisible();
    const [debut] = formater(t.voix_bilan, { juges: 0, doute: 1, silence: 1, s: '§' }).split('§');
    await expect(page.getByText(debut)).toBeVisible();
  });
});
