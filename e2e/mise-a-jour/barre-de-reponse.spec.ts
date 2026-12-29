/*
 * La barre de réponse (lot U2, U2-D13 à U2-D15), de bout en bout. Le serveur sert une variante
 * écrite du cours d'exemple : une carte du deuxième chapitre y reçoit une réponse de plusieurs
 * lignes, inventée, et la langue du cours est celle du test.
 *
 * Sous un doigt, à 360 × 640 puis à 320 × 568, en allemand et en français : les boutons qui font
 * avancer une question sont au bas de l'écran, à la même place d'une carte courte à une carte
 * longue, dans la séance, l'écoute, les cartes, un exercice, un schéma, un mot et le bilan d'un
 * texte ; la page garde la place de la barre, et la rend en quittant la question. Un second toucher
 * au même endroit ne répond pas à la question d'après. La hauteur de l'écran réduite à ce que laisse
 * un clavier, le champ reste visible au-dessus de la barre. Sur un grand écran, avec une souris,
 * rien ne change.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { barreDeReponseAuBas, sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, sansDefinitionEnPoints } from './compte-neuf.js';

type Langue = 'de' | 'fr';

/** Les deux écrans du critère : le petit téléphone de la mesure, et un plus petit encore. */
const ECRANS = [
  { width: 360, height: 640 },
  { width: 320, height: 568 },
] as const;

/** La hauteur que prend un clavier ouvert, sur un petit téléphone. */
const CLAVIER = 300;

/** Le deuxième chapitre de l'exemple, hors de la première étape : la séance n'en tire rien. */
const DEUXIEME_CHAPITRE = '7dty0tg7';
const CARTES_DU_CHAPITRE = 8;
const REPONSE_COURTE = 'Schweizer Wort für Sahne';
/** Une réponse inventée, de plusieurs lignes sur un petit écran. */
const REPONSE_LONGUE =
  'Ausgedachte lange Antwort: ein Wort aus der Küche, das hier nur steht, damit die Karte ' +
  'mehrere Zeilen braucht und höher wird als alle anderen Karten in diesem Kapitel';

/** La marge du bas de la page, sans barre : celle d'avant le lot. */
const MARGE_DE_LA_PAGE = '48px';
/** Le temps pendant lequel une barre qui vient de changer n'écoute pas le doigt (U2-D15). */
const SURDITE_MS = 400;

/**
 * Copie le cours d'exemple dans `dossier`, la réponse d'une carte du deuxième chapitre remplacée par
 * une réponse longue, et sa langue passée à `langue` : les deux remplacements doivent avoir lieu. Sans
 * définition en points : une carte tirée au hasard a toujours ses deux boutons.
 */
function exempleAReponseLongue(dossier: string, langue: Langue): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  const remplacer = (fichier: string, avant: string, apres: string) => {
    const chemin = path.join(dossier, 'kueche', fichier);
    const texte = readFileSync(chemin, 'utf8');
    if (!texte.includes(avant)) throw new Error(`« ${avant} » n’est pas dans ${fichier}`);
    writeFileSync(chemin, texte.replace(avant, apres));
  };
  remplacer('cartes/02-zutaten.yaml', `verso: "${REPONSE_COURTE}"`, `verso: "${REPONSE_LONGUE}"`);
  remplacer('cours.yaml', 'langue: "de"', `langue: "${langue}"`);
  return sansDefinitionEnPoints(dossier);
}

/** La marge du bas de la page, telle que le navigateur la calcule. */
const margeDeLaPage = (page: Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.body).paddingBottom);

/**
 * La barre porte `noms`, au bas de l'écran, sur les deux écrans ; la page revient au premier, où
 * est lu le haut de la barre, rendu : son bas est celui de l'écran.
 */
async function barreSurLesDeuxEcrans(page: Page, noms: readonly string[]): Promise<number> {
  let haut = 0;
  for (const ecran of [...ECRANS].reverse()) {
    await page.setViewportSize(ecran);
    ({ haut } = await barreDeReponseAuBas(page, noms));
  }
  return haut;
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

for (const langue of ['de', 'fr'] as const) {
  const t = TEXTES_COURS[langue];

  test.describe(`en ${langue}`, () => {
    test.use({ locale: langue === 'de' ? 'de-DE' : 'fr-FR' });

    test(`les_boutons_d_une_question_sont_au_bas_de_l_ecran_en_${langue}`, async ({ page }) => {
      test.setTimeout(120_000);
      serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
        langue,
        exemple: exempleAReponseLongue(test.info().outputPath('exemple'), langue),
      });
      await page.setViewportSize(ECRANS[0]);
      const cours = page.locator('.cours');
      const bouton = (nom: string) => cours.getByRole('button', { name: nom, exact: true });
      const carte = bouton(t.cartes_retourner);
      const barre = page.locator('.barre-reponse');

      await test.step('la séance : la paire, puis la place gardée jusqu’à la carte suivante', async () => {
        // Une carte qui se touche pour se retourner n'a pas de barre, et la page a sa marge.
        await expect(carte).toBeVisible();
        await expect(barre).toHaveCount(0);
        expect(await margeDeLaPage(page)).toBe(MARGE_DE_LA_PAGE);

        await carte.tap();
        await barreSurLesDeuxEcrans(page, [t.cartes_pas_su, t.cartes_su]);
        const gardee = await margeDeLaPage(page);

        // La carte suivante n'est pas retournée : plus de barre, mais la place reste (U2-D14).
        await bouton(t.cartes_su).tap();
        await expect(carte).toBeVisible();
        await expect(barre).toHaveCount(0);
        expect(await margeDeLaPage(page)).toBe(gardee);
      });

      await test.step('l’écoute : deux boutons, toujours là', async () => {
        // Les sons de l'exemple disent son allemand : la variante en français n'a rien à écouter.
        if (langue !== 'de') return;
        await bouton(t.ecoute_ouvrir).tap();
        await bouton(formater(t.ecoute_minuten, { n: 5 })).tap();
        await expect(page.getByText(t.ecoute_offline)).toBeVisible();
        await barreSurLesDeuxEcrans(page, [t.ecoute_repeter, t.ecoute_reponse]);
        await bouton(t.ecoute_reponse).tap();
        // Sur un seul écran : la réponse dite, l'écoute passe d'elle-même à la suite après un délai.
        await barreDeReponseAuBas(page, [t.cartes_pas_su, t.cartes_su]);
        // La fin de l'écoute n'est pas une question : la page retrouve sa marge.
        await bouton(t.ecoute_beenden).tap();
        await expect(barre).toHaveCount(0);
        expect(await margeDeLaPage(page)).toBe(MARGE_DE_LA_PAGE);
      });

      await test.step('les cartes : d’une carte courte à une carte longue, la paire ne bouge pas', async () => {
        await ouvrirOnglet(page, 'cartes');
        await page.getByLabel(t.choix_chapitre, { exact: true }).selectOption(DEUXIEME_CHAPITRE);
        await page.getByLabel(t.choix_sens, { exact: true }).selectOption('direct');
        const hauteurs: number[] = [];
        const hauts: number[] = [];
        // Une série tire quelques cartes du chapitre, au hasard : les séries se suivent jusqu'à ce
        // que la carte à la réponse longue soit passée, avec une courte.
        const fin = bouton(t.cartes_plus);
        const longuePassee = () => Math.max(...hauteurs) - Math.min(...hauteurs) > 20;
        for (let rang = 0; rang < CARTES_DU_CHAPITRE && !longuePassee(); rang++) {
          await expect(carte.or(fin)).toBeVisible();
          if (await fin.isVisible()) await fin.tap();
          await carte.tap();
          await expect(carte.locator('.back')).toBeVisible();
          hauteurs.push((await carte.boundingBox())?.height ?? 0);
          hauts.push(await barreSurLesDeuxEcrans(page, [t.cartes_pas_su, t.cartes_su]));
          await bouton(t.cartes_su).tap();
        }
        test.info().annotations.push({
          type: 'hauteur des cartes et haut de la barre de la paire',
          description: JSON.stringify({ hauteurs, hauts }),
        });
        // La carte à la réponse longue est passée : elle dépasse les autres d'une ligne au moins.
        expect(longuePassee(), 'une carte courte et une carte longue').toBe(true);
        // Le bas de la barre est celui de l'écran : même haut, même place pour la paire.
        expect(new Set(hauts).size, 'un seul haut pour la barre de la paire').toBe(1);
      });

      await test.step('une carte à saisir : « Prüfen », puis la suite, et la fin de la page', async () => {
        await page.getByLabel(t.choix_sens, { exact: true }).selectOption('inverse');
        const saisie = page.getByRole('checkbox', { name: t.cartes_saisie });
        if (!(await saisie.isChecked())) await saisie.check();
        await barreSurLesDeuxEcrans(page, [t.cartes_verifier]);
        await page.getByLabel(t.cartes_saisie_etiquette).fill('x');
        await bouton(t.cartes_verifier).tap();
        await barreSurLesDeuxEcrans(page, [t.cartes_suivante]);

        // Le signalement ouvert et le texte doublé : la fin de la page se lit au-dessus de la barre,
        // qui ne prend pas plus de la moitié de l'écran.
        await bouton(t.signaler).tap();
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
        });
        for (const ecran of ECRANS) {
          await page.setViewportSize(ecran);
          await expect(async () => {
            await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
            const mesure = await page.evaluate(() => ({
              pied: document.querySelector('footer')?.getBoundingClientRect().bottom ?? 0,
              annuler:
                document.querySelector('fieldset.signaler')?.getBoundingClientRect().bottom ?? 0,
              barre: document.querySelector('.barre-reponse')?.getBoundingClientRect().top ?? 0,
              ecran: window.innerHeight,
            }));
            expect(mesure.pied, 'bas du pied de page').toBeLessThanOrEqual(mesure.barre + 0.5);
            expect(mesure.annuler, 'bas du signalement').toBeLessThanOrEqual(mesure.barre);
            expect(mesure.ecran - mesure.barre, 'hauteur de la barre').toBeLessThanOrEqual(
              mesure.ecran / 2,
            );
          }).toPass({ timeout: 3000 });
        }
        // Un écran très bas, comme un téléphone couché dont le clavier est ouvert : la barre s'arrête
        // à la moitié de l'écran, et c'est elle qui défile.
        await page.setViewportSize({ width: 568, height: 120 });
        await expect(async () => {
          const mesure = await barre.evaluate((element) => ({
            hauteur: element.getBoundingClientRect().height,
            contenu: element.scrollHeight,
            visible: element.clientHeight,
          }));
          expect(mesure.hauteur, 'hauteur de la barre').toBeLessThanOrEqual(60);
          expect(mesure.contenu, 'la barre défile').toBeGreaterThan(mesure.visible);
        }).toPass({ timeout: 3000 });
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '';
          window.scrollTo(0, 0);
        });
        await page.setViewportSize(ECRANS[0]);
      });

      await test.step('un exercice à saisir, et le bord sûr du bas de l’écran', async () => {
        await ouvrirOnglet(page, 'exercices');
        await page.getByLabel(t.choix_exercice).selectOption('plural');
        await barreSurLesDeuxEcrans(page, [t.pruefen]);

        // Un téléphone dont le bas de l'écran n'est pas sûr : les boutons restent au-dessus.
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } });
        await barreDeReponseAuBas(page, [t.pruefen], 34);
        await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });

        await page.getByRole('textbox', { name: t.exercices_antwort, exact: true }).fill('x');
        await bouton(t.pruefen).tap();
        await barreSurLesDeuxEcrans(page, [t.suivante]);
      });

      await test.step('un schéma : la suite après la réponse', async () => {
        await ouvrirOnglet(page, 'schemas');
        // Les noms à toucher suivent le dessin : ils ne sont pas dans une barre.
        await expect(cours.locator('.options button').first()).toBeVisible();
        await expect(barre).toHaveCount(0);
        await cours.locator('.options button').first().tap();
        await barreSurLesDeuxEcrans(page, [t.suivante]);
      });

      await test.step('un mot à assembler : deux boutons, puis la suite', async () => {
        await ouvrirOnglet(page, 'mots');
        await page.getByLabel(t.choix_exercice).selectOption('bilden');
        await barreSurLesDeuxEcrans(page, [t.mots_retirer, t.pruefen]);
        await cours.locator('.tiles .tile').first().tap();
        await bouton(t.pruefen).tap();
        await barreSurLesDeuxEcrans(page, [t.mots_naechstes]);
      });

      await test.step('le bilan d’un texte : ses deux boutons', async () => {
        await ouvrirOnglet(page, 'textes');
        // Un texte à lire n'a pas de barre : ses propositions suivent le texte.
        await expect(cours.locator('.options button').first()).toBeVisible();
        await expect(barre).toHaveCount(0);
        expect(await margeDeLaPage(page)).toBe(MARGE_DE_LA_PAGE);
        const bilan = cours.locator('.done');
        for (let reponse = 0; reponse < 12 && !(await bilan.isVisible()); reponse++) {
          await cours.locator('.options button:enabled').first().tap();
        }
        await expect(bilan).toBeVisible();
        await barreSurLesDeuxEcrans(page, [t.textes_naechster, t.textes_nochmals]);
      });

      await test.step('un onglet sans question : la page retrouve sa marge', async () => {
        await ouvrirOnglet(page, 'apercu');
        await expect(barre).toHaveCount(0);
        expect(await margeDeLaPage(page)).toBe(MARGE_DE_LA_PAGE);
        await sansDefilementHorizontal(page);
      });
    });
  });
}

test.describe('sous un doigt', () => {
  test.use({ locale: 'de-DE' });
  const t = TEXTES_COURS.de;

  test('un_second_toucher_ne_repond_pas_et_le_champ_reste_au_dessus_de_la_barre', async ({
    page,
  }) => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await page.setViewportSize(ECRANS[0]);
    const cours = page.locator('.cours');
    const champ = page.getByRole('textbox', { name: t.exercices_antwort, exact: true });
    const verdict = cours.locator('.verdict');
    /** Deux touchers au même endroit, sans attendre : ceux d'un pouce qui rebondit. */
    const toucherDeuxFois = async (nom: string) => {
      const boite = await cours.getByRole('button', { name: nom, exact: true }).boundingBox();
      if (boite === null) throw new Error(`« ${nom} » n’a pas de boîte`);
      const [x, y] = [boite.x + boite.width / 2, boite.y + boite.height / 2];
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
      return { x, y };
    };

    await ouvrirOnglet(page, 'exercices');
    await page.getByLabel(t.choix_exercice).selectOption('plural');
    await expect(champ).toBeVisible();
    const question = await cours.locator('.card .front').textContent();

    await test.step('deux touchers sur « Prüfen » laissent le verdict à l’écran', async () => {
      await page.waitForTimeout(SURDITE_MS + 50);
      await champ.fill('x');
      await toucherDeuxFois(t.pruefen);
      // Le second toucher est tombé sur « Weiter », à la même place : il n'a pas compté.
      await expect(verdict).toBeVisible();
      await page.waitForTimeout(SURDITE_MS + 50);
      await expect(verdict).toBeVisible();
      expect(await cours.locator('.card .front').textContent()).toBe(question);
    });

    await test.step('deux touchers sur « Weiter » ne jugent pas la question suivante', async () => {
      const { x, y } = await toucherDeuxFois(t.suivante);
      // Le second est tombé sur le « Prüfen » de la question suivante : sa saisie vide n'est pas jugée.
      await expect(champ).toBeVisible();
      await expect(verdict).toHaveCount(0);
      await page.waitForTimeout(SURDITE_MS + 50);
      await expect(verdict).toHaveCount(0);
      await expect(champ).toBeVisible();

      // Le délai passé, un toucher au même endroit compte.
      await page.touchscreen.tap(x, y);
      await expect(verdict).toBeVisible();
    });

    await test.step('la barre sourde garde le toucher : il ne tombe pas sur la page', async () => {
      await page.waitForTimeout(SURDITE_MS + 50);
      const boite = await cours
        .getByRole('button', { name: t.suivante, exact: true })
        .boundingBox();
      if (boite === null) throw new Error('« Weiter » n’a pas de boîte');
      const [x, y] = [boite.x + boite.width / 2, boite.y + boite.height / 2];
      /** Ce qui reçoit un toucher à l'endroit du bouton. */
      const sousLeDoigt = () =>
        page.evaluate(
          ([gauche, haut]) => {
            const element = document.elementFromPoint(gauche, haut);
            return element === null ? '' : `${element.tagName}.${element.className}`;
          },
          [x, y],
        );
      expect(await sousLeDoigt()).toBe('BUTTON.primary');
      await page.touchscreen.tap(x, y);
      // La barre de la question suivante vient de paraître : c'est elle qui reçoit le toucher, ni
      // son bouton, ni la page qui défile dessous.
      expect(await sousLeDoigt()).toBe('DIV.barre-reponse au-bas');
      await page.waitForTimeout(SURDITE_MS + 50);
      expect(await sousLeDoigt()).toBe('BUTTON.small-btn');
    });

    /**
     * L'écran réduit à ce que laisse un clavier ouvert (300 px de moins), le focus rendu au champ :
     * sur chacun des deux écrans, le plus étroit en dernier.
     */
    const clavierOuvertSur = async (nomDuChamp: string) => {
      const saisie = page.getByLabel(nomDuChamp);
      for (const ecran of ECRANS) {
        await page.setViewportSize({ width: ecran.width, height: ecran.height - CLAVIER });
        await saisie.evaluate((element: HTMLElement) => {
          element.blur();
          element.focus();
        });
        const { haut } = await barreDeReponseAuBas(page, [t.pruefen]);
        const boite = await saisie.boundingBox();
        const ou = `à ${ecran.width} px`;
        expect(boite?.y ?? -1, `haut du champ, ${ou}`).toBeGreaterThanOrEqual(0);
        expect((boite?.y ?? 0) + (boite?.height ?? 0), `bas du champ, ${ou}`).toBeLessThanOrEqual(
          haut,
        );
      }
      await page.setViewportSize(ECRANS[0]);
    };

    await test.step('clavier ouvert, le champ d’un exercice est au-dessus de la barre', async () => {
      await clavierOuvertSur(t.exercices_antwort);
    });

    await test.step('clavier ouvert, le champ d’une carte à saisir aussi', async () => {
      await ouvrirOnglet(page, 'cartes');
      await page.getByLabel(t.choix_sens, { exact: true }).selectOption('inverse');
      const saisie = page.getByRole('checkbox', { name: t.cartes_saisie });
      if (!(await saisie.isChecked())) await saisie.check();
      await clavierOuvertSur(t.cartes_saisie_etiquette);
    });

    await test.step('la barre partie, sa place garde le toucher : il ne choisit pas une réponse', async () => {
      // Un quiz : « Nächste Frage » est dans la barre, les propositions de la suivante dans la page.
      // Un écran bas, où les propositions descendent jusqu'à la place de la barre.
      await page.setViewportSize({ width: ECRANS[0].width, height: 420 });
      await ouvrirOnglet(page, 'quiz');
      const propositions = cours.locator('.options button');
      const barre = page.locator('.barre-reponse');
      await propositions.first().tap();
      await page.waitForTimeout(SURDITE_MS + 50);
      const boite = await cours
        .getByRole('button', { name: t.quiz_suivante, exact: true })
        .boundingBox();
      if (boite === null) throw new Error('« Nächste Frage » n’a pas de boîte');
      const [x, y] = [boite.x + boite.width / 2, boite.y + boite.height / 2];
      /** Amène la dernière proposition sous le doigt, et rend ce qui reçoit un toucher à cet endroit. */
      const propositionSousLeDoigt = () =>
        page.evaluate(
          ([gauche, haut]) => {
            const derniere = [...document.querySelectorAll('.options button')].at(-1);
            if (derniere === undefined) return 'aucune proposition';
            const { top, height } = derniere.getBoundingClientRect();
            window.scrollBy(0, top + height / 2 - haut);
            const element = document.elementFromPoint(gauche, haut);
            return element?.closest('.options button') ? 'proposition' : (element?.tagName ?? '');
          },
          [x, y],
        );

      await page.touchscreen.tap(x, y);
      // La question suivante n'a pas de barre : sa place, que la page garde, est sourde un moment.
      await expect(barre).toHaveCount(0);
      expect(await propositionSousLeDoigt()).toBe('BODY');
      await page.touchscreen.tap(x, y);
      await expect(barre).toHaveCount(0);
      await page.waitForTimeout(SURDITE_MS + 50);
      await expect(barre).toHaveCount(0);

      // Le délai passé, la proposition est bien sous le doigt, et le toucher la choisit.
      expect(await propositionSousLeDoigt()).toBe('proposition');
      await page.touchscreen.tap(x, y);
      await expect(barre).toHaveCount(1);
    });
  });
});

test.describe('sur un grand écran, avec une souris', () => {
  test.use({
    locale: 'de-DE',
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1,
  });
  const t = TEXTES_COURS.de;

  test('les_boutons_gardent_leur_place_et_la_page_sa_marge', async ({ page }) => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    const cours = page.locator('.cours');
    const boite = async (selecteur: string) => {
      const mesure = await cours.locator(selecteur).first().boundingBox();
      if (mesure === null) throw new Error(`${selecteur} n’a pas de boîte`);
      return { ...mesure, droite: mesure.x + mesure.width, bas: mesure.y + mesure.height };
    };
    /** La barre n'a pas de boîte : ni place à l'écran, ni place gardée. */
    const sansBoite = async () => {
      await expect(page.locator('.barre-reponse')).toHaveCount(1);
      await expect(page.locator('.barre-reponse')).toHaveCSS('display', 'contents');
      expect(await margeDeLaPage(page)).toBe(MARGE_DE_LA_PAGE);
    };

    await test.step('la paire d’une carte retournée suit la carte', async () => {
      await cours.getByRole('button', { name: t.cartes_retourner }).click();
      await sansBoite();
      const carte = await boite('.card.flip');
      const paire = await boite('.answer');
      expect(paire.y).toBeGreaterThanOrEqual(carte.bas);
      expect(paire.x).toBe(carte.x);
      expect(paire.width).toBe(carte.width);
      // La ligne des touches se voit : un clavier est là.
      await expect(cours.locator('.kbd')).toBeVisible();
    });

    await test.step('« Prüfen » est à droite de son champ, la suite dans sa carte', async () => {
      await ouvrirOnglet(page, 'cartes');
      await page.getByLabel(t.choix_sens, { exact: true }).selectOption('inverse');
      const saisie = page.getByRole('checkbox', { name: t.cartes_saisie });
      if (!(await saisie.isChecked())) await saisie.check();
      await sansBoite();
      const champ = await boite('form.typed input');
      const verifier = await boite('form.typed button');
      expect(verifier.x).toBeGreaterThanOrEqual(champ.droite);
      expect(verifier.y).toBeLessThan(champ.bas);
      expect(verifier.bas).toBeGreaterThan(champ.y);

      await page.getByLabel(t.cartes_saisie_etiquette).fill('x');
      await cours.getByRole('button', { name: t.cartes_verifier }).click();
      await sansBoite();
      const carte = await boite('.card');
      const suite = await boite('.card button.primary');
      expect(suite.y).toBeGreaterThan((await boite('.card .verdict')).y);
      expect(suite.bas).toBeLessThan(carte.bas);
      expect(suite.width).toBeLessThan(carte.width / 2);
    });
  });
});
