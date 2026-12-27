/*
 * Le geste commun de la mise en page, pour les tests de bout en bout : rien ne dépasse la largeur de
 * l'écran (1f-D4 : une seule copie), et un bloc d'aide ou d'explication tient dans l'écran avec
 * « Weiter » (M9, M10).
 */
import { expect, type Locator, type Page, test } from '@playwright/test';

/** Sur chaque écran une fois affiché (étape 8 du plan) : rien ne dépasse la largeur de l'écran. */
export async function sansDefilementHorizontal(page: Page): Promise<void> {
  // La version du pied de page, chargée à part : la mise en page est alors définitive.
  await expect(page.getByTestId('version')).toContainText('·');
  const { contenu, fenetre } = await page.evaluate(() => ({
    contenu: document.documentElement.scrollWidth,
    fenetre: window.innerWidth,
  }));
  expect(contenu).toBeLessThanOrEqual(fenetre);
  // Sur mobile, un contenu trop large agrandit `window.innerWidth` (le navigateur dézoome) : le
  // test ci-dessus ne verrait alors rien. On compare donc aussi à la largeur réelle de l'appareil.
  expect(contenu).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}

/**
 * La ligne du jour de « Heute » (U2-D12), à 360 puis à 320 px de large : chacun de ses morceaux,
 * entre deux « · », tient sur une seule ligne, et la dernière ligne de l'ensemble porte au moins deux
 * mots : aucun mot n'y reste seul. Rien ne dépasse l'écran. La fenêtre reprend sa taille ensuite.
 */
export async function ligneDuJourSansMotSeul(page: Page): Promise<void> {
  const fenetre = page.viewportSize();
  if (fenetre === null) throw new Error('la page n’a pas de fenêtre');
  const ligne = page.locator('#onglet-courant .progressline');
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: fenetre.height });
    const mesures = await ligne.evaluate((element) => {
      const morceaux = [...element.querySelectorAll('.morceau')].map((morceau) => ({
        texte: morceau.textContent,
        lignes: morceau.getClientRects().length,
      }));
      // Le haut de chaque mot de la ligne, partie en gras comprise : une ponctuation seule n'est pas
      // un mot.
      const hauts: number[] = [];
      const textes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const plage = document.createRange();
      for (let noeud = textes.nextNode(); noeud !== null; noeud = textes.nextNode()) {
        for (const mot of (noeud.textContent ?? '').matchAll(/[\p{L}\p{N}]\S*/gu)) {
          plage.setStart(noeud, mot.index);
          plage.setEnd(noeud, mot.index + mot[0].length);
          hauts.push(Math.round(plage.getBoundingClientRect().top));
        }
      }
      const derniere = Math.max(...hauts);
      return {
        morceaux,
        lignes: new Set(hauts).size,
        motsDeLaDerniereLigne: hauts.filter((haut) => haut === derniere).length,
      };
    });
    test.info().annotations.push({
      type: `ligne du jour à ${width} px`,
      description: JSON.stringify(mesures),
    });
    expect(mesures.morceaux.length, 'des morceaux').toBeGreaterThan(1);
    expect(
      mesures.morceaux.filter(({ lignes }) => lignes !== 1),
      'aucun morceau coupé',
    ).toEqual([]);
    expect(mesures.motsDeLaDerniereLigne, 'mots de la dernière ligne').toBeGreaterThan(1);
    await sansDefilementHorizontal(page);
  }
  await page.setViewportSize(fenetre);
}

/**
 * Un groupe d'options (la langue, l'apparence, U2-D11), à 360 puis à 320 px de large : ses boutons
 * sont sur une ligne, tous à la même police et à la même taille, l'option choisie comme les autres,
 * aucun nom ne déborde de son bouton, et rien ne dépasse l'écran. La fenêtre reprend sa taille
 * ensuite.
 */
export async function optionsSurUneLigne(page: Page, legende: string): Promise<void> {
  const fenetre = page.viewportSize();
  if (fenetre === null) throw new Error('la page n’a pas de fenêtre');
  const boutons = page.getByRole('group', { name: legende }).getByRole('button');
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: fenetre.height });
    const mesures = await boutons.evaluateAll((elements) =>
      elements.map((element) => {
        const { fontFamily, fontSize, fontWeight } = getComputedStyle(element);
        return {
          haut: Math.round(element.getBoundingClientRect().top),
          police: `${fontWeight} ${fontSize} ${fontFamily}`,
          choisie: element.getAttribute('aria-pressed') === 'true',
          deborde: element.scrollWidth > element.clientWidth,
        };
      }),
    );
    test.info().annotations.push({
      type: `options « ${legende} » à ${width} px`,
      description: JSON.stringify(mesures),
    });
    expect(mesures.length, 'des options').toBeGreaterThan(1);
    expect(
      mesures.filter(({ choisie }) => choisie),
      'une option choisie',
    ).toHaveLength(1);
    expect(new Set(mesures.map(({ haut }) => haut)).size, 'une seule ligne').toBe(1);
    expect(new Set(mesures.map(({ police }) => police)).size, 'une seule police').toBe(1);
    expect(
      mesures.filter(({ deborde }) => deborde),
      'aucun nom ne déborde',
    ).toEqual([]);
    await sansDefilementHorizontal(page);
  }
  await page.setViewportSize(fenetre);
}

/**
 * La barre de réponse (U2-D13), sous un doigt : une seule, qui porte les boutons `noms`, dans cet
 * ordre. Elle va d'un bord à l'autre de l'écran, son bas est celui de l'écran, et elle n'en prend pas
 * plus de la moitié. Ses boutons tiennent dans la colonne de la page, à 16 px des bords, au-dessus
 * de `margeSure` (le bord sûr du bas de l'écran, quand le test en pose un) : un seul prend la
 * largeur, deux se la partagent. La page lui garde sa place, dans sa marge du bas (U2-D14), et rien
 * ne défile de côté. La mesure se reprend le temps que la page suive un changement de taille. Rend
 * le haut et le bas de la barre.
 */
export async function barreDeReponseAuBas(
  page: Page,
  noms: readonly string[],
  margeSure = 0,
): Promise<{ haut: number; bas: number }> {
  const barre = page.locator('.barre-reponse');
  await expect(barre, 'une seule barre de réponse').toHaveCount(1);
  await expect(barre.getByRole('button')).toHaveText([...noms]);
  let place = { haut: 0, bas: 0 };
  await expect(async () => {
    const mesure = await barre.evaluate((element) => {
      const boite = (e: Element) => {
        const { left, right, top, bottom } = e.getBoundingClientRect();
        return { gauche: left, droite: right, haut: top, bas: bottom };
      };
      return {
        largeur: document.documentElement.clientWidth,
        hauteur: window.innerHeight,
        barre: boite(element),
        boutons: [...element.querySelectorAll('button')].map(boite),
        margeDeLaPage: Number.parseFloat(getComputedStyle(document.body).paddingBottom),
      };
    });
    const { largeur, hauteur, boutons } = mesure;
    expect(mesure.barre.gauche, 'bord gauche de la barre').toBe(0);
    expect(mesure.barre.droite, 'bord droit de la barre').toBe(largeur);
    expect(Math.abs(mesure.barre.bas - hauteur), 'bas de la barre').toBeLessThan(1);
    const hauteurDeLaBarre = mesure.barre.bas - mesure.barre.haut;
    expect(hauteurDeLaBarre, 'hauteur de la barre').toBeLessThanOrEqual(hauteur / 2);
    const colonne = largeur - 2 * 16;
    const part = (colonne - 10 * (boutons.length - 1)) / boutons.length;
    for (const bouton of boutons) {
      expect(bouton.gauche, 'bord gauche d’un bouton').toBeGreaterThanOrEqual(16);
      expect(bouton.droite, 'bord droit d’un bouton').toBeLessThanOrEqual(largeur - 16);
      expect(bouton.haut, 'haut d’un bouton').toBeGreaterThanOrEqual(mesure.barre.haut);
      expect(bouton.bas, 'bas d’un bouton').toBeLessThanOrEqual(hauteur - Math.max(10, margeSure));
      expect(bouton.droite - bouton.gauche, 'largeur d’un bouton').toBeGreaterThanOrEqual(part - 1);
    }
    expect(mesure.margeDeLaPage, 'marge du bas de la page').toBe(
      Math.max(48, margeSure) + Math.ceil(hauteurDeLaBarre),
    );
    place = { haut: mesure.barre.haut, bas: mesure.barre.bas };
  }).toPass({ timeout: 3000 });
  await sansDefilementHorizontal(page);
  return place;
}

/**
 * Un bloc (l'aide d'une carte, l'explication d'une question) est dans l'écran, avec le bouton qui le
 * suit : son bord droit tient dans la largeur, rien ne défile à l'horizontale, son bas est entre 0 et
 * la hauteur de l'écran, et le bas du bouton est dans la hauteur. La borne basse est nécessaire : un
 * bloc sorti par le haut passerait sinon « bas ≤ hauteur ». Quand le bouton est dans une barre de
 * réponse fixée au bas de l'écran (U2-D13), le bas du bloc est au-dessus du haut de la barre ; dans
 * une fiche, qui n'a pas de barre, la mesure ne change pas. Les mesures sont notées en annotation.
 */
export async function blocEtBoutonDansLEcran(
  page: Page,
  bloc: Locator,
  bouton: Locator,
  nom: string,
): Promise<void> {
  const boite = await bloc.boundingBox();
  expect(boite, `le bloc de ${nom}`).not.toBeNull();
  const largeur = page.viewportSize()?.width ?? 0;
  test.info().annotations.push({
    type: `mesure de ${nom}`,
    description: JSON.stringify({ boite, largeur }),
  });
  expect((boite?.x ?? 0) + (boite?.width ?? 0), `bord droit de ${nom}`).toBeLessThanOrEqual(
    largeur,
  );
  await sansDefilementHorizontal(page);
  // Le bloc est dans la carte, avant « Weiter » : le bas de l'un et l'autre reste dans l'écran.
  const hauteur = page.viewportSize()?.height ?? 0;
  const suivante = await bouton.boundingBox();
  expect(suivante, 'le bouton « Weiter »').not.toBeNull();
  test.info().annotations.push({
    type: `mesure du bas de ${nom}`,
    description: JSON.stringify({ bloc: boite, suivante, hauteur }),
  });
  const basDuBloc = (boite?.y ?? 0) + (boite?.height ?? 0);
  const hautDeLaBarre = await bouton.evaluate((element) => {
    const barre = element.closest('.barre-reponse');
    return barre !== null && getComputedStyle(barre).position === 'fixed'
      ? barre.getBoundingClientRect().top
      : null;
  });
  expect(basDuBloc, `bas de ${nom}`).toBeLessThanOrEqual(hautDeLaBarre ?? hauteur);
  expect(basDuBloc, `bas de ${nom} (borne basse)`).toBeGreaterThan(0);
  expect((suivante?.y ?? 0) + (suivante?.height ?? 0), 'bas de « Weiter »').toBeLessThanOrEqual(
    hauteur,
  );
}

/**
 * Des champs de saisie dont le libellé est au-dessus (une fiche à venir) : chacun prend toute la
 * largeur de `bloc`, est assez haut pour le doigt (44 px), et reste à distance de son libellé comme
 * du champ d'avant. `libelles` et `champs` vont par paires, dans l'ordre de l'écran.
 */
export async function champsSousLeursLibelles(
  bloc: Locator,
  libelles: Locator,
  champs: Locator,
): Promise<void> {
  const cadre = await bloc.boundingBox();
  if (cadre === null) throw new Error('le bloc des champs ne se voit pas');
  const nombre = await champs.count();
  expect(nombre, 'des champs à mesurer').toBeGreaterThan(0);
  expect(await libelles.count(), 'un libellé par champ').toBe(nombre);
  let basDAvant = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < nombre; i += 1) {
    const libelle = await libelles.nth(i).boundingBox();
    const champ = await champs.nth(i).boundingBox();
    if (libelle === null || champ === null) throw new Error(`le champ ${i + 1} ne se voit pas`);
    expect(champ.x, `bord gauche du champ ${i + 1}`).toBeCloseTo(cadre.x, 0);
    expect(champ.width, `largeur du champ ${i + 1}`).toBeCloseTo(cadre.width, 0);
    expect(champ.height, `hauteur du champ ${i + 1}`).toBeGreaterThanOrEqual(44);
    const sousLeLibelle = champ.y - (libelle.y + libelle.height);
    expect(sousLeLibelle, `du libellé au champ ${i + 1}`).toBeGreaterThanOrEqual(4);
    expect(libelle.y - basDAvant, `du champ d'avant au libellé ${i + 1}`).toBeGreaterThanOrEqual(
      12,
    );
    basDAvant = champ.y + champ.height;
  }
}

/**
 * L'en-tête d'un cours tient en une ligne sur un téléphone étroit (360 px), quel que soit l'onglet
 * affiché : le titre s'y lit encore, et l'état calme de l'enregistrement ne passe pas les liens à la
 * ligne (U2-D1).
 */
export async function enTeteDuCoursEnUneLigne(page: Page, largeur = 360): Promise<void> {
  const taille = page.viewportSize();
  await page.setViewportSize({ width: largeur, height: taille?.height ?? 740 });
  const enTete = page.locator('.cours header.top');
  await expect(enTete).toBeVisible();
  // L'état calme se tait : c'est lui qui ôtait le titre et passait les liens à la ligne.
  await expect(enTete.locator('.save.calme')).toBeHidden();
  await expect(enTete.locator('.save.calme')).toHaveCount(1);
  const ligne = await enTete.boundingBox();
  const titre = await enTete.locator('.titre-cours').boundingBox();
  const police = await enTete
    .locator('.titre-cours')
    .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  test.info().annotations.push({
    type: "mesure de l'en-tête du cours",
    description: JSON.stringify({ largeur, ligne, titre, police }),
  });
  // Les liens font 32 px : au-delà, quelque chose est passé à la ligne. Le titre, lui, tient en une
  // ligne de texte à la taille des liens : deux lignes de 19 px, ou l'ancien 1,6 rem, dépassent.
  expect(ligne?.height ?? 0, "hauteur de l'en-tête du cours").toBeLessThanOrEqual(34);
  expect(titre?.height ?? 0, 'hauteur du titre du cours').toBeLessThanOrEqual(24);
  expect(police, 'taille du titre du cours, en px').toBeLessThanOrEqual(16);
  expect(titre?.width ?? 0, 'largeur du titre du cours').toBeGreaterThanOrEqual(60);
  await sansDefilementHorizontal(page);
  if (taille) await page.setViewportSize(taille);
}

/**
 * La barre d'onglets ne change pas de place d'un onglet à l'autre (U2-D1) : à 360 px, elle est à la
 * même hauteur de la page sur chaque onglet du cours, à question ou non, sous un en-tête d'une
 * ligne. La page n'y montre qu'un titre de niveau 1, celui du cours : l'en-tête de l'application est
 * caché par la feuille de style, ce qu'un test sans mise en page ne voit pas. Finit sur `dernier`.
 */
export async function barreDOngletsALaMemePlace(
  page: Page,
  cours: string,
  dernier: string,
): Promise<void> {
  const taille = page.viewportSize();
  await page.setViewportSize({ width: 360, height: taille?.height ?? 740 });
  const tous = await page
    .getByRole('tab')
    .evaluateAll((boutons) => boutons.map((bouton) => bouton.id.replace('onglet-', '')));
  const onglets = [...tous.filter((onglet) => onglet !== dernier), dernier];
  const places: number[] = [];
  for (const onglet of onglets) {
    const bouton = page.locator(`#onglet-${onglet}`);
    await bouton.click();
    await expect(bouton).toHaveAttribute('aria-selected', 'true');
    // Le quiz pose sa question dès l'ouverture : c'est l'onglet à question de la mesure.
    if (onglet === 'quiz')
      await expect(page.locator('.cours .options button').first()).toBeVisible();
    await expect(page.locator('header.app')).toBeHidden();
    const titres = page.getByRole('heading', { level: 1 });
    await expect(titres).toHaveCount(1);
    await expect(titres).toHaveText(cours);
    // La place dans la page, et non dans la fenêtre : un onglet peut avoir fait défiler la page.
    places.push(
      await page
        .getByRole('tablist')
        .evaluate((barre) => Math.round(barre.getBoundingClientRect().top + window.scrollY)),
    );
    await enTeteDuCoursEnUneLigne(page);
  }
  test.info().annotations.push({
    type: "place de la barre d'onglets",
    description: JSON.stringify({ onglets, places }),
  });
  expect(onglets, 'les onglets mesurés').toContain('quiz');
  expect(new Set(places).size, `place de la barre d'onglets, par onglet : ${places}`).toBe(1);
  if (taille) await page.setViewportSize(taille);
}

/**
 * Ce qui attend la personne reste écrit et visible dans l'en-tête du cours (U2-D1), à 360 px, sur
 * une ligne à part : sous les liens, sans leur prendre de place ni ôter le titre. `toHaveText` lit
 * aussi un élément caché, et ne le dirait pas.
 */
export async function etatEnAttenteVisible(page: Page, texte: string): Promise<void> {
  const taille = page.viewportSize();
  await page.setViewportSize({ width: 360, height: taille?.height ?? 740 });
  const enTete = page.locator('.cours header.top');
  const etat = enTete.locator('.save');
  await expect(etat).toBeVisible();
  await expect(etat).toHaveText(texte);
  await expect(etat).not.toHaveClass(/calme/);
  const place = await etat.boundingBox();
  const lien = await enTete.locator('a').last().boundingBox();
  const titre = await enTete.locator('.titre-cours').boundingBox();
  expect(place?.y ?? 0, "haut de l'état en attente").toBeGreaterThanOrEqual(
    (lien?.y ?? 0) + (lien?.height ?? 0),
  );
  expect(titre?.width ?? 0, 'largeur du titre du cours').toBeGreaterThanOrEqual(60);
  // Hors ligne, le pied de page n'a pas de version à attendre : la largeur se lit telle quelle.
  const largeur = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largeur, 'largeur de la page, en px').toBeLessThanOrEqual(360);
  if (taille) await page.setViewportSize(taille);
}
