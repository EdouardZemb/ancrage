/*
 * Deux cours pour une personne (lot P1, ancrage#35), de bout en bout, au Pixel 7 : le serveur sert
 * le cours d'exemple et son voisin inventé, en français (`e2e/voisin/`). L'accueil liste les deux ;
 * on répond dans l'un, puis, hors ligne, dans l'autre, jamais ouvert jusque-là ; au retour du
 * réseau, chaque journal reçoit ses réponses, et elles seules.
 *
 * Le compte est celui du propriétaire, qui a tous les droits : ce parcours ne dit rien de
 * l'invariant 1, que gardent les tests du serveur.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { textes } from '../../src/client/textes.js';
import { etatSynchro, ouvrirOnglet, repondreGewusst } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { essayerLaSante, pageControlee, retourDuReseau } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { EXEMPLE, poserLeVoisin, VOISIN } from '../voisin/poser.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

test.use({ locale: 'de-DE' });

const de = textes.de;
const fr = TEXTES_COURS.fr;

/** La ligne d'un cours à l'accueil. */
function ligne(page: Page, cours: { titre: string }) {
  return page.getByTestId('accueil-cours').getByRole('link', { name: cours.titre });
}

/** Ouvre un cours depuis l'accueil, et y répond à `n` cartes. */
async function repondreDans(
  page: Page,
  cours: { id: string; titre: string },
  n: number,
  t: (typeof TEXTES_COURS)['de' | 'fr'],
): Promise<void> {
  await ligne(page, cours).click();
  await expect(page).toHaveURL(new RegExp(`/cours/${cours.id}/heute$`));
  await expect(page.getByRole('heading', { name: cours.titre })).toBeVisible();
  await repondreGewusst(page, n, t);
}

async function revenirAuxCours(page: Page): Promise<void> {
  await page.getByRole('link', { name: `← ${de.cours_titre}` }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('accueil-cours').getByRole('link')).toHaveCount(2);
}

/** Le nombre de réponses que le serveur a dans le journal d'un cours, et les cours qu'elles nomment. */
function journalDuServeur(page: Page, cours: string): Promise<{ n: number; cours: string[] }> {
  return page.evaluate(async (id) => {
    const moi = (await (await fetch('/api/moi')).json()) as { id: string };
    const reponse = await fetch(`/api/cours/${id}/journal?depuis=0`, {
      headers: { 'x-ancrage-personne': moi.id },
    });
    if (!reponse.ok) throw new Error(`journal : ${reponse.status}`);
    const { evenements } = (await reponse.json()) as { evenements: { cours: string }[] };
    return { n: evenements.length, cours: [...new Set(evenements.map((e) => e.cours))] };
  }, cours);
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('deux_cours_en_ligne_puis_hors_ligne_chacun_son_journal', async ({ page }) => {
  await test.step('1. un compte neuf arrive sur la liste de ses deux cours', async () => {
    const exemple = poserLeVoisin(test.info().outputPath('exemple'));
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
      exemple,
      arrivee: 'accueil',
    });
    await pageControlee(page);
    for (const cours of [EXEMPLE, VOISIN]) {
      await expect(ligne(page, cours)).toContainText(de.accueil_pas_commence);
    }
    await sansDefilementHorizontal(page);
  });

  await test.step('2. une réponse dans le premier, puis le retour à la liste', async () => {
    await repondreDans(page, EXEMPLE, 1, TEXTES_COURS.de);
    // En ligne seulement : la mesure attend la version du serveur, au pied de page.
    await sansDefilementHorizontal(page);
    await revenirAuxCours(page);
    // Une carte sue ne revient pas le jour même.
    await expect(ligne(page, EXEMPLE)).toContainText(de.accueil_rien);
    await expect(ligne(page, VOISIN)).toContainText(de.accueil_pas_commence);
    await expect
      .poll(() => journalDuServeur(page, EXEMPLE.id))
      .toEqual({ n: 1, cours: [EXEMPLE.id] });
  });

  await test.step('3. hors ligne, l’accueil tient et le voisin s’ouvre pour la première fois', async () => {
    await page.context().setOffline(true);
    expect(await page.evaluate(essayerLaSante)).toBe('injoignable');
    await page.goto('/');
    await expect(ligne(page, VOISIN)).toContainText(de.accueil_pas_commence);
    await repondreDans(page, VOISIN, 2, fr);
    await expect(etatSynchro(page)).toHaveText(fr.synchro_en_attente.replace('{n}', '2'));
  });

  await test.step('4. les textes du voisin ne citent que ses modules', async () => {
    await ouvrirOnglet(page, 'examen');
    await expect(
      page.getByRole('checkbox', { name: 'aussi des questions de : Accords' }),
    ).toBeVisible();
    await expect(page.locator('#onglet-courant')).not.toContainText('décomposer');
    await ouvrirOnglet(page, 'progression');
    await expect(page.locator('#onglet-courant')).toContainText('Accords – exercices : 0 sur 3');
  });

  await test.step('5. toujours hors ligne, une réponse de plus dans le premier', async () => {
    await revenirAuxCours(page);
    await expect(ligne(page, VOISIN)).toContainText(de.accueil_rien);
    await repondreDans(page, EXEMPLE, 1, TEXTES_COURS.de);
    await revenirAuxCours(page);
  });

  // Par l'accueil ou par la synchronisation d'arrière-plan, qu'un navigateur peut lancer d'abord :
  // l'écoute `online` de l'accueil est gardée par `Accueil.test.tsx`.
  await test.step('6. le réseau revient : chaque journal reçoit ses réponses', async () => {
    await retourDuReseau(page);
    await expect
      .poll(() => journalDuServeur(page, EXEMPLE.id))
      .toEqual({ n: 2, cours: [EXEMPLE.id] });
    await expect
      .poll(() => journalDuServeur(page, VOISIN.id))
      .toEqual({ n: 2, cours: [VOISIN.id] });
    await expect(page).toHaveURL(/\/$/);
  });
});
