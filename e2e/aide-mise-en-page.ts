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
 * Un bloc (l'aide d'une carte, l'explication d'une question) est dans l'écran, avec le bouton qui le
 * suit : son bord droit tient dans la largeur, rien ne défile à l'horizontale, son bas est entre 0 et
 * la hauteur de l'écran, et le bas du bouton est dans la hauteur. La borne basse est nécessaire : un
 * bloc sorti par le haut passerait sinon « bas ≤ hauteur ». Les mesures sont notées en annotation.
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
  expect(basDuBloc, `bas de ${nom}`).toBeLessThanOrEqual(hauteur);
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
 * En série, l'en-tête du cours tient en une ligne sur un téléphone étroit (360 px) : le titre s'y
 * lit encore, et l'état calme de l'enregistrement ne passe pas les liens à la ligne (U1-D5).
 */
export async function enTeteReduitEnUneLigne(page: Page): Promise<void> {
  const taille = page.viewportSize();
  await page.setViewportSize({ width: 360, height: taille?.height ?? 740 });
  const enTete = page.locator('.cours.en-seance header.top');
  await expect(enTete).toBeVisible();
  // L'état calme se tait : c'est lui qui ôtait le titre et passait les liens à la ligne.
  await expect(enTete.locator('.save.calme')).toBeHidden();
  await expect(enTete.locator('.save.calme')).toHaveCount(1);
  const ligne = await enTete.boundingBox();
  const titre = await enTete.locator('.titre-cours').boundingBox();
  test.info().annotations.push({
    type: "mesure de l'en-tête réduit",
    description: JSON.stringify({ ligne, titre }),
  });
  expect(ligne?.height ?? 0, "hauteur de l'en-tête réduit").toBeLessThanOrEqual(40);
  expect(titre?.width ?? 0, 'largeur du titre du cours').toBeGreaterThanOrEqual(60);
  await sansDefilementHorizontal(page);
  if (taille) await page.setViewportSize(taille);
}
