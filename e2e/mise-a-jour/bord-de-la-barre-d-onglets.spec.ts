/*
 * Le bord de la barre d'onglets (lot U2, U2-D24), de bout en bout, sur le cours d'exemple, à
 * 360 × 640 en allemand, puis à 320 × 568 en allemand et en français. Tant que des onglets restent
 * hors de vue d'un côté, la barre s'y estompe sur 24 px : c'est le masque que le navigateur a
 * calculé qui se lit, pas l'état écrit sur la barre. L'onglet
 * choisi, ouvert par son adresse ou par un toucher, n'entre pas dans un bord estompé, et y revient
 * quand l'écran change de largeur. Pendant qu'un onglet a le focus du clavier, la barre n'a plus de
 * masque, et cet onglet est entier dans la barre.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect, type Page } from '@playwright/test';
import { BORD_ESTOMPE } from '../../src/client/cours/barre-d-onglets.js';
import { test } from '../aide-csp.js';
import { pourChaqueEcran, reglagesDe } from './compte-neuf.js';

/**
 * Le masque d'un bord, tel que le navigateur le rend : du transparent au noir, sur 24 px. La feuille
 * construite écrit « to right » en degrés.
 */
const NOIR = 'rgb(0, 0, 0)';
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const MASQUE_DEBUT = `${TRANSPARENT}, ${NOIR} ${BORD_ESTOMPE}px`;
const MASQUE_FIN = `${NOIR} calc(100% - ${BORD_ESTOMPE}px), ${TRANSPARENT}`;
const MASQUES = {
  aucun: 'none',
  fin: `linear-gradient(90deg, ${MASQUE_FIN})`,
  debut: `linear-gradient(90deg, ${MASQUE_DEBUT})`,
  'debut fin': `linear-gradient(90deg, ${MASQUE_DEBUT}, ${MASQUE_FIN})`,
} as const;

interface Barre {
  masque: string;
  gauche: number;
  droite: number;
  /** Ce que la barre peut encore défiler, de chaque côté. */
  resteAGauche: number;
  resteADroite: number;
  choisi: { nom: string; gauche: number; droite: number };
}

/** La barre et son onglet choisi ; rien tant que le cours n'est pas affiché. */
function lireLaBarre(page: Page): Promise<Barre | null> {
  return page.evaluate(() => {
    const barre = document.querySelector<HTMLElement>('.cours .tabs');
    const choisi = barre?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!barre || !choisi) return null;
    const cadre = barre.getBoundingClientRect();
    const onglet = choisi.getBoundingClientRect();
    return {
      masque: getComputedStyle(barre).maskImage,
      gauche: cadre.left,
      droite: cadre.right,
      resteAGauche: barre.scrollLeft,
      resteADroite: barre.scrollWidth - barre.clientWidth - barre.scrollLeft,
      choisi: { nom: choisi.id, gauche: onglet.left, droite: onglet.right },
    };
  });
}

type Bord = keyof typeof MASQUES;

const DEMI_PIXEL = 0.5;

/**
 * La barre, une fois que son masque est celui de `bord` et que l'onglet `nom` y est choisi, entier
 * et hors des bords estompés. L'onglet choisi est ramené après le rendu : l'état s'attend d'un
 * bloc, et ce qui manque encore se lit dans l'échec.
 */
async function barreAuBord(page: Page, bord: Bord, nom: string): Promise<Barre> {
  let lue: Barre | null = null;
  await expect
    .poll(
      async () => {
        lue = await lireLaBarre(page);
        if (!lue) return 'la barre manque';
        if (lue.choisi.nom !== nom) return `l’onglet choisi est ${lue.choisi.nom}`;
        if (lue.masque !== MASQUES[bord]) return `le masque est ${lue.masque}`;
        const depuis = lue.gauche + (bord.includes('debut') ? BORD_ESTOMPE : 0);
        const jusque = lue.droite - (bord.includes('fin') ? BORD_ESTOMPE : 0);
        // Un bord estompé se tient au pixel. Un bord net, au demi-pixel près : la barre défile par
        // pixels entiers, et la largeur d'un onglet porte une fraction, qui dépend de la langue
        // (le dernier onglet dépasse de 0,03 px à 320 px, en français, la barre en fin de course).
        const margeAuDebut = bord.includes('debut') ? 0 : DEMI_PIXEL;
        const margeALaFin = bord.includes('fin') ? 0 : DEMI_PIXEL;
        if (lue.choisi.gauche < depuis - margeAuDebut)
          return `son début est à ${lue.choisi.gauche}, sous ${depuis}`;
        if (lue.choisi.droite > jusque + margeALaFin)
          return `sa fin est à ${lue.choisi.droite}, après ${jusque}`;
        return 'hors des bords';
      },
      { message: `${nom}, bord « ${bord} »` },
    )
    .toBe('hors des bords');
  if (!lue) throw new Error('la barre manque');
  return lue;
}

/** Le masque de la barre, une fois qu'il vaut `attendu`. */
async function masqueDeLaBarre(page: Page, attendu: keyof typeof MASQUES): Promise<void> {
  await expect
    .poll(async () => (await lireLaBarre(page))?.masque, { message: `le masque « ${attendu} »` })
    .toBe(MASQUES[attendu]);
}

/** Fait défiler la barre comme un doigt, sans rien choisir. */
function defiler(page: Page, vers: 'debut' | 'milieu' | 'fin'): Promise<void> {
  return page.evaluate((ou) => {
    const barre = document.querySelector<HTMLElement>('.cours .tabs');
    if (!barre) throw new Error('la barre manque');
    const fin = barre.scrollWidth - barre.clientWidth;
    barre.scrollLeft = { debut: 0, milieu: Math.round(fin / 2), fin }[ou];
  }, vers);
}

/**
 * Pose l'onglet `nom`, entier dans la barre, à `dans` pixels de son bord : dans le bord estompé.
 * Rend ce qui le sépare alors de ce bord.
 */
function poserDansLeBord(page: Page, nom: string, cote: 'debut' | 'fin', dans: number) {
  return page.evaluate(
    ([id, ou, ecart]) => {
      const barre = document.querySelector<HTMLElement>('.cours .tabs');
      const onglet = document.getElementById(id as string);
      if (!barre || !onglet) throw new Error('la barre ou l’onglet manque');
      const bord = barre.getBoundingClientRect();
      const cadre = onglet.getBoundingClientRect();
      barre.scrollLeft +=
        ou === 'fin'
          ? cadre.right - (bord.right - (ecart as number))
          : cadre.left - (bord.left + (ecart as number));
      const pose = onglet.getBoundingClientRect();
      return ou === 'fin' ? bord.right - pose.right : pose.left - bord.left;
    },
    [nom, cote, dans] as const,
  );
}

pourChaqueEcran((compteNeuf, ecran) => {
  test('le_bord_de_la_barre_d_onglets_dit_qu_elle_continue', async ({ page }) => {
    test.setTimeout(120_000);
    await compteNeuf(page);
    const onglets = page.locator('.cours .tabs [role="tab"]');
    // L'adresse du cours vient avant son contenu : la barre s'attend.
    await expect(onglets.first()).toBeVisible();
    const noms = await onglets.evaluateAll((tous) => tous.map((onglet) => onglet.id));
    const cours = /\/cours\/([0-9a-z]{8})\//.exec(page.url())?.[1];
    expect(noms.length, 'onglets du cours d’exemple').toBeGreaterThan(6);
    const adresse = (nom: string) => `/cours/${cours}/${nom.replace('onglet-', '')}`;
    const dernier = noms[noms.length - 1];
    const milieu = Math.floor(noms.length / 2);

    await test.step('à l’arrivée, le bord droit s’estompe et le gauche reste net', async () => {
      const barre = await barreAuBord(page, 'fin', noms[0]);
      expect(barre.resteAGauche).toBe(0);
      expect(barre.resteADroite).toBeGreaterThan(BORD_ESTOMPE);
    });

    await test.step('la barre défilée au doigt : son bord suit', async () => {
      await defiler(page, 'milieu');
      await masqueDeLaBarre(page, 'debut fin');
      await defiler(page, 'fin');
      await masqueDeLaBarre(page, 'debut');
      await defiler(page, 'debut');
      await masqueDeLaBarre(page, 'fin');
    });

    await test.step('le dernier onglet ouvert, l’inverse', async () => {
      await page.goto(adresse(dernier));
      const barre = await barreAuBord(page, 'debut', dernier);
      expect(barre.resteADroite).toBeLessThanOrEqual(1);
    });

    await test.step('un onglet du milieu ouvert par son adresse : les deux bords', async () => {
      await page.goto(adresse(noms[milieu]));
      await barreAuBord(page, 'debut fin', noms[milieu]);
    });

    await test.step('un onglet posé dans un bord estompé, ouvert par un toucher, en sort', async () => {
      for (const [cote, rang] of [
        ['fin', milieu + 1],
        ['debut', milieu - 1],
      ] as const) {
        // Entier dans la barre, à 10 px de son bord : il n'a pas à venir, il a à sortir du bord.
        expect(await poserDansLeBord(page, noms[rang], cote, 10)).toBeCloseTo(10, 0);
        await masqueDeLaBarre(page, 'debut fin');
        await page.locator(`#${noms[rang]}`).tap();
        await barreAuBord(page, 'debut fin', noms[rang]);
      }
    });

    await test.step('un onglet rouvert par le retour du navigateur revient dans la barre', async () => {
      // Ni adresse chargée, ni toucher : seul le choix de l'onglet change. Le premier des deux
      // onglets touchés, à droite, dépasse de la barre depuis que le second y a été ramené.
      await page.goBack();
      await barreAuBord(page, 'debut fin', noms[milieu + 1]);
    });

    await test.step('des onglets atteints au clavier : aucun masque, chacun entier', async () => {
      // Avant le clavier : les onglets qui dépassent de la barre, ou qui en sont sortis.
      const rognes = await onglets.evaluateAll((tous) => {
        const barre = document.querySelector('.cours .tabs')?.getBoundingClientRect();
        if (!barre) throw new Error('la barre manque');
        return tous
          .filter((onglet) => {
            const cadre = onglet.getBoundingClientRect();
            return cadre.left < barre.left || cadre.right > barre.right;
          })
          .map((onglet) => onglet.id);
      });
      const atteints: string[] = [];
      for (let pas = 0; pas < 4; pas += 1) {
        await page.keyboard.press('Tab');
        const atteint = page.locator('.cours .tabs [role="tab"]:focus-visible');
        await expect(atteint).toHaveCount(1);
        await masqueDeLaBarre(page, 'aucun');
        const nom = (await atteint.getAttribute('id')) ?? '';
        atteints.push(nom);
        // Le navigateur laisse rogné un onglet en partie visible : c'est la barre qui le ramène.
        await expect
          .poll(
            async () => {
              const barre = await lireLaBarre(page);
              const cadre = await atteint.boundingBox();
              if (!barre || !cadre) return 'la barre ou l’onglet manque';
              if (cadre.x < barre.gauche) return `son début est à ${cadre.x}`;
              if (cadre.x + cadre.width > barre.droite)
                return `sa fin est à ${cadre.x + cadre.width}`;
              return 'entier';
            },
            { message: `${nom}, atteint au clavier` },
          )
          .toBe('entier');
      }
      // Le pas ne vaut que si le clavier a atteint un onglet que la barre rognait.
      expect(atteints.filter((nom) => rognes.includes(nom)).length).toBeGreaterThan(0);
      // Le focus parti, le bord s'estompe de nouveau.
      await page.locator('.cours .titre-cours').tap();
      await masqueDeLaBarre(page, 'debut fin');
    });

    await test.step('à 1 400 px de large, la barre passe à la ligne et montre tout', async () => {
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.goto(adresse(noms[0]));
      const barre = await barreAuBord(page, 'aucun', noms[0]);
      expect(barre.resteADroite).toBe(0);
      const cadres = await onglets.evaluateAll((tous) =>
        tous.map((onglet) => onglet.getBoundingClientRect().toJSON() as DOMRect),
      );
      for (const cadre of cadres) {
        expect(cadre.left).toBeGreaterThanOrEqual(barre.gauche);
        expect(cadre.right).toBeLessThanOrEqual(barre.droite);
      }
      // Sur plusieurs lignes, et non rétrécie.
      expect(new Set(cadres.map((cadre) => cadre.top)).size).toBeGreaterThan(1);
    });

    await test.step('l’écran rétréci, l’onglet choisi revient dans la barre', async () => {
      // Sur un grand écran, l'onglet du milieu se voit sans que la barre défile.
      await page.goto(adresse(noms[milieu]));
      const large = await barreAuBord(page, 'aucun', noms[milieu]);
      expect(large.resteAGauche).toBe(0);
      // Un téléphone tourné : la barre n'a plus la place, et cet onglet en est sorti.
      await page.setViewportSize(reglagesDe(ecran).viewport);
      await barreAuBord(page, 'debut fin', noms[milieu]);
    });
  });
});
