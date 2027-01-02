/*
 * Les gestes communs de l'écran d'un cours, pour les tests de bout en bout : ouvrir un onglet,
 * répondre à des cartes, lire un compteur (les réponses du jour dans « Übersicht », le total dans
 * « Fortschritt ») et l'état de la synchronisation.
 *
 * Et, dans « Heute », le compte de la séance, la réponse à la question de tête et le résultat final.
 *
 * Les libellés et les phrases viennent de `textes-cours.ts` : le test suit l'interface, pas une
 * copie de ses mots. Un compteur se lit dans la phrase qui le porte, d'après son modèle.
 */
import { expect, type Locator, type Page, type Request, test } from '@playwright/test';
import { type CleTexteCours, formater, TEXTES_COURS } from '../src/client/cours/textes-cours.js';
import { sansDefilementHorizontal } from './aide-mise-en-page.js';

const de = TEXTES_COURS.de;

/**
 * L'état de la synchronisation, en tête du cours (« Gespeichert in deinem Konto »…). Calme, il est
 * caché par la feuille de style (U2-D1) : `toHaveText` le lit quand même.
 */
export function etatSynchro(page: Page): Locator {
  return page.getByTestId('etat-synchro');
}

/**
 * Attend un envoi de réponses au journal du cours (`POST /api/cours/<id>/journal`) qui échoue,
 * faute de réseau : la synchronisation a été tentée, et la file a gardé les réponses.
 */
export function envoiEchoue(page: Page, timeout: number): Promise<Request> {
  return page.waitForEvent('requestfailed', {
    predicate: (requete) =>
      requete.method() === 'POST' &&
      /^\/api\/cours\/[^/]+\/journal$/.test(new URL(requete.url()).pathname),
    timeout,
  });
}

/** L'onglet affiché. */
function ongletCourant(page: Page): Locator {
  return page.locator('#onglet-courant');
}

/** Ouvre un onglet du cours par son identifiant (`apercu`, `cartes`, `progression`…). */
export async function ouvrirOnglet(page: Page, onglet: string): Promise<void> {
  const bouton = page.locator(`#onglet-${onglet}`);
  await bouton.click();
  await expect(bouton).toHaveAttribute('aria-selected', 'true');
}

/**
 * La valeur du repère `{nom}` dans `texte`, lue d'après la phrase `modele` où chaque repère est un
 * nombre ; `undefined` si la phrase n'y est pas.
 */
function lireNombre(texte: string, modele: string, nom: string): number | undefined {
  const echapper = (morceau: string) => morceau.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Les morceaux pairs sont le texte de la phrase, les impairs les noms de ses repères.
  const source = modele
    .split(/\{([a-z_]+)\}/)
    .map((morceau, i) => (i % 2 === 0 ? echapper(morceau) : `(?<${morceau}>\\d+)`))
    .join('');
  const valeur = new RegExp(source).exec(texte)?.groups?.[nom];
  return valeur === undefined ? undefined : Number(valeur);
}

/**
 * Le nombre de réponses du jour que dit « Übersicht » (« … · 3 Antworten heute. »). L'onglet doit
 * être ouvert ; à lire par `expect.poll`, qui attend que le journal soit à jour.
 */
export async function reponsesDuJour(page: Page): Promise<number | undefined> {
  const texte = await ongletCourant(page).innerText();
  // Un seul jour d'affilée a sa phrase, au singulier (M17-D5).
  return (
    lireNombre(texte, de.apercu_serie, 'aujourdhui') ??
    lireNombre(texte, de.apercu_serie_1, 'aujourdhui')
  );
}

/**
 * Le nombre de réponses que dit « Fortschritt » (« Antworten insgesamt: 7 »). L'onglet doit être
 * ouvert ; à lire par `expect.poll`.
 */
export async function reponsesAuTotal(page: Page): Promise<number | undefined> {
  return lireNombre(await ongletCourant(page).innerText(), de.progression_antworten, 'n');
}

/** Tout ce que dit « Übersicht » : ses chiffres, sa série, ses chapitres. L'onglet est ouvert. */
export function chiffresDeLApercu(page: Page): Promise<string> {
  return ongletCourant(page).innerText();
}

/**
 * Juge la carte retournée. Une définition en points (lot N6) se coche : tous ses indispensables pour
 * « su », rien sinon. Une carte tirée au hasard est parfois l'une, parfois l'autre.
 */
export async function jugerLaCarteRetournee(
  page: Page,
  su: boolean,
  t: (typeof TEXTES_COURS)['de' | 'fr'] = de,
): Promise<void> {
  const bouton = (nom: string) => page.getByRole('button', { name: nom, exact: true });
  // `exact` : « Nicht gewusst » contient aussi « gewusst ».
  const enBloc = bouton(su ? t.cartes_su : t.cartes_pas_su);
  const enPoints = page.locator('.points .sorte');
  await expect(enBloc.or(enPoints.first())).toBeVisible();
  if (await enBloc.isVisible()) return enBloc.click();
  // Le temps que la page, qui vient de montrer les points, écoute de nouveau (N6-D7).
  await page.waitForTimeout(450);
  if (su) {
    for (const point of await enPoints.first().getByRole('checkbox').all()) await point.check();
  }
  await bouton(t.niveau_continuer).click();
}

/**
 * Répond « Gewusst » à `n` cartes de la série de Karteikarten : chaque carte est retournée, puis
 * jugée sue. La saisie (« Begriffe eintippen ») est décochée d'abord : une carte inverse se
 * retourne alors aussi, et la réponse ne dépend pas de la carte tirée. Chaque réponse est comptée
 * par la série avant la suivante. `t` : les textes du cours, dans sa langue.
 */
export async function repondreGewusst(
  page: Page,
  n: number,
  t: (typeof TEXTES_COURS)['de' | 'fr'] = de,
): Promise<void> {
  await ouvrirOnglet(page, 'cartes');
  await page.getByRole('checkbox', { name: t.cartes_saisie }).uncheck();
  const progression = page.locator('.cours .progressline');
  const faites = async () =>
    lireNombre((await progression.textContent()) ?? '', t.cartes_progression, 'faites');
  const avant = (await faites()) ?? 0;
  for (let i = 1; i <= n; i++) {
    await page.getByRole('button', { name: t.cartes_retourner }).click();
    await jugerLaCarteRetournee(page, true, t);
    await expect.poll(faites, { message: 'cartes répondues dans la série' }).toBe(avant + i);
  }
}

/** Ce que « Heute » dit de la séance : ses dues, ses cartes neuves, et la file (faites, restantes). */
export async function compteDeHeute(page: Page): Promise<{
  dues: number;
  neues: number;
  faites: number;
  restantes: number;
}> {
  const texte = await ongletCourant(page).innerText();
  const lire = (modele: string, nom: string) => lireNombre(texte, modele, nom) ?? Number.NaN;
  return {
    dues: lire(de.heute_compte, 'dues'),
    neues: lire(de.heute_compte, 'neues'),
    faites: lire(de.heute_progression, 'faites'),
    restantes: lire(de.heute_progression, 'restantes'),
  };
}

/** Le résultat que dit l'écran de fin de « Heute » (« 5 von 7 auf Anhieb richtig. »), ou `undefined` sans lui. */
export async function resultatDeHeute(
  page: Page,
): Promise<{ justes: number; faites: number } | undefined> {
  const texte = await ongletCourant(page).innerText();
  const justes = lireNombre(texte, de.heute_resultat, 'justes');
  const faites = lireNombre(texte, de.heute_resultat, 'faites');
  return justes === undefined || faites === undefined ? undefined : { justes, faites };
}

/**
 * Quitte la halte de la descente (lot N2), si la carte qu'on vient de manquer en a ouvert une : la
 * carte est parfois tirée au hasard, et seules celles qui emploient d'autres cartes s'y arrêtent.
 */
export async function passerLaHalte(
  page: Page,
  t: (typeof TEXTES_COURS)['de' | 'fr'] = de,
): Promise<void> {
  const cours = ongletCourant(page);
  // Ce qui suit la réponse : la halte, une question, ou l'écran de fin.
  await expect(cours.locator('.card, .done').first()).toBeVisible();
  if (await cours.locator('.card.halte').isVisible()) {
    await cours.getByRole('button', { name: t.descente_weiter, exact: true }).click();
    await expect(cours.locator('.card.halte')).toHaveCount(0);
  }
}

/** Bien plus que la durée d'une série de notes, en millisecondes. */
const APRES_LA_SERIE = 600_000;

/**
 * Commence une série de notes (lot MU2) et la mène à son bilan sans y répondre : une fois la note
 * dessinée, l'horloge de la page avance d'un coup, pour ne pas attendre la durée de la carte.
 */
async function laisserPasserLaSerie(
  page: Page,
  t: (typeof TEXTES_COURS)['de' | 'fr'],
): Promise<void> {
  const serie = ongletCourant(page).locator('.card.serie');
  await serie.getByRole('button', { name: t.serie_commencer, exact: true }).click();
  await expect(serie.locator('.portee')).toHaveAttribute('data-etat', 'dessinee');
  await page.evaluate((avance) => {
    const maintenant = performance.now.bind(performance);
    performance.now = () => maintenant() + avance;
  }, APRES_LA_SERIE);
  await expect(serie).toHaveAttribute('data-phase', 'bilan');
}

/** Le genre de la question de tête de « Heute ». */
export type GenreDeHeute = 'carte' | 'mot' | 'point' | 'exercice' | 'fermee';

/**
 * Répond à la question de tête de « Heute », quel que soit son genre, puis passe à la suivante :
 * une carte se retourne et se dit sue (ou, saisie, se vérifie à vide) ; une série de notes passe
 * sans réponse ; un mot se décompose en
 * choisissant la première proposition, ou se bâtit d'une tuile ; un point, un exercice et une
 * question de fiche reçoivent la première proposition, ou une saisie quelconque. Rend le genre.
 * `t` : les textes du cours, dans sa langue.
 */
export async function repondreALaTete(
  page: Page,
  t: (typeof TEXTES_COURS)['de' | 'fr'] = de,
): Promise<GenreDeHeute> {
  const cours = ongletCourant(page);
  const visible = (cible: Locator) => cible.isVisible();
  const bouton = (nom: string) => cours.getByRole('button', { name: nom, exact: true });
  const premiereProposition = cours.locator('.options button:enabled').first();
  // La question est posée : une carte, ou l'écran de fin, que l'appelant a déjà écarté.
  await expect(cours.locator('.card').first()).toBeVisible();

  const retourner = cours.getByRole('button', { name: t.cartes_retourner });
  if (await visible(retourner)) {
    await retourner.click();
    await jugerLaCarteRetournee(page, true, t);
    return 'carte';
  }
  if (await visible(bouton(t.serie_commencer))) {
    await laisserPasserLaSerie(page, t);
    await bouton(t.suivante).click();
    await passerLaHalte(page, t);
    return 'carte';
  }
  if (await visible(cours.getByLabel(t.cartes_saisie_etiquette))) {
    await bouton(t.cartes_verifier).click();
    await bouton(t.cartes_suivante).click();
    await passerLaHalte(page, t);
    return 'carte';
  }
  if (await visible(cours.locator('.tiles'))) {
    await cours.locator('.tiles .tile:enabled').first().click();
    await bouton(t.pruefen).click();
    await bouton(t.suivante).click();
    return 'mot';
  }
  if (await visible(cours.locator('.word'))) {
    // Une partie après l'autre, jusqu'au mot fini (un mot a quelques parties).
    for (let partie = 0; partie < 8 && !(await visible(bouton(t.suivante))); partie++) {
      await premiereProposition.click();
    }
    await bouton(t.suivante).click();
    return 'mot';
  }
  if (await visible(cours.locator('svg.sv'))) {
    await premiereProposition.click();
    await bouton(t.suivante).click();
    return 'point';
  }
  if (await visible(cours.getByRole('textbox', { name: t.exercices_antwort, exact: true }))) {
    await cours.getByRole('textbox', { name: t.exercices_antwort, exact: true }).fill('x');
    await bouton(t.pruefen).click();
    await bouton(t.suivante).click();
    return 'exercice';
  }
  // Des propositions : un exercice à options (sa carte le dit), sinon une question de fiche.
  const exercice = await visible(cours.locator('.card.exercice'));
  await premiereProposition.click();
  await bouton(t.suivante).click();
  return exercice ? 'exercice' : 'fermee';
}

/**
 * Une réponse à la question du moment, puis la fin de la séance : arrêtée par son lien, ou finie
 * d'elle-même si la réponse était la dernière de la série. Dans les deux cas, l'écran de fin est là.
 * `t` : les textes du cours, dans sa langue.
 */
export async function finirUneSeance(
  page: Page,
  t: (typeof TEXTES_COURS)['de' | 'fr'] = de,
): Promise<void> {
  const cours = ongletCourant(page);
  await expect(cours.locator('.card').first()).toBeVisible();
  await repondreALaTete(page, t);
  const arreter = cours.getByRole('button', { name: t.heute_arreter });
  const fin = cours.locator('.done');
  await expect(arreter.or(fin).first()).toBeVisible();
  if (await arreter.isVisible()) await arreter.click();
  await expect(fin).toBeVisible();
}

/**
 * Le premier passage d'une fiche corrigée (ancrage#241) : la fiche de `ligne`, dans la liste, se
 * remplit de « Weiss ich nicht » partout où `avant` n'a rien rempli, puis se rend. « Ergebnis »
 * s'ouvre. `avant` reçoit la main à la première étape. `t` : les textes du cours, en allemand par
 * défaut.
 */
export async function rendreLaFicheNeuve(
  page: Page,
  ligne: Locator,
  avant: () => Promise<void> = async () => {},
  t: Record<CleTexteCours, string> = de,
): Promise<void> {
  await ligne.getByRole('button', { name: t.feuilles_ausfuellen, exact: true }).tap();
  await avant();
  const abgeben = page.getByRole('button', { name: t.feuilles_abgeben, exact: true });
  const aide = page.getByText(t.feuilles_abgeben_korrektur);
  // Le nom d'une étape dans sa barre commence par « Schritt n von » : `n` est un chiffre, ou tous.
  const etapeDe = (n: string) =>
    new RegExp(`^${formater(t.feuilles_aufgabe, { n, total: '§' }).split('§')[0]}`);
  const etapes = await page.getByRole('button', { name: etapeDe('\\d+') }).count();
  for (let etape = 1; etape <= etapes; etape += 1) {
    await page.getByRole('button', { name: etapeDe(String(etape)) }).tap();
    for (const liste of await page.locator('.tache select').all()) {
      // La liste d'un trou n'a pas cette option : le bouton de sa phrase, plus bas, la marque (U1-D1).
      const offerte = await liste.locator('option', { hasText: t.feuilles_weiss_nicht }).count();
      if (offerte > 0 && (await liste.inputValue()) === '') {
        await liste.selectOption({ label: t.feuilles_weiss_nicht });
      }
    }
    for (const bouton of await page
      .locator('.tache')
      .getByRole('button', { name: t.feuilles_weiss_nicht, exact: true })
      .all()) {
      if (await bouton.isEnabled()) await bouton.tap();
    }
  }
  await page.getByRole('button', { name: t.suivante, exact: true }).tap();
  await expect(aide).toBeVisible();
  await abgeben.tap();
  await page.getByRole('button', { name: t.feuilles_abgeben_ja, exact: true }).tap();
  await expect(page.locator('.cours .resultats').first()).toBeVisible();
}

/** Les boutons pleins de l'onglet affiché : un écran de liste en porte un au plus (U2-D5). */
function boutonsPleins(page: Page): Locator {
  return ongletCourant(page).locator(':is(.small-btn, .primary)');
}

/**
 * Touche une ligne de liste là où le doigt se pose, sur son texte (`cible`), et non sur son bouton
 * d'ouverture : c'est la zone du bouton, étirée sur la ligne, qui doit recevoir le geste (U2-D4).
 */
async function toucherLaLigne(page: Page, cible: Locator): Promise<void> {
  // L'écran qui vient de changer n'écoute pas d'abord le doigt : quelqu'un lit la liste avant.
  await expect(page.locator('body')).not.toHaveAttribute('data-cours-sourd', '');
  await cible.scrollIntoViewIfNeeded();
  const boite = await cible.boundingBox();
  if (boite === null) throw new Error('la ligne à toucher n’a pas de boîte');
  await page.touchscreen.tap(boite.x + Math.min(8, boite.width / 2), boite.y + boite.height / 2);
}

/** Les « sûres » et le « total » d'un compte écrit « 3 / 8 », « 3/8 sicher » ou « acquises : 3/8 ». */
function compteLu(texte: string): [number, number] {
  const [, sures, total] = /(\d+)\s*\/\s*(\d+)/.exec(texte) ?? [];
  return [Number(sures), Number(total)];
}

/**
 * L'aperçu rangé par étape (U2-D5 à U2-D7), sur le compte neuf d'un cours qui a un plan, l'onglet
 * ouvert : le groupe de l'étape en cours est ouvert, sa liste nommée à son titre ; la première
 * tuile dit cette étape et le compte de son en-tête ; l'écran porte un seul bouton plein, dans ce
 * groupe. Le premier groupe replié n'a pas de lignes ; touché, il rend les siennes, sans bouton
 * plein. Rend ce groupe, ouvert : ses lignes s'ouvrent par leur signe.
 */
async function lApercuEstRangeParEtape(page: Page): Promise<Locator> {
  const courant = ongletCourant(page);
  const ouverts = courant.locator('.groupe:has(.entete[aria-expanded="true"])');
  // Un groupe ouvert d'office, et seulement lui tant que rien n'est ouvert à la main ; ensuite,
  // celui de l'étape en cours est celui dont une ligne porte le bouton plein.
  const enCours = ouverts.filter({ has: page.locator('.small-btn.ouvre') });
  await expect(enCours).toHaveCount(1);
  await expect(boutonsPleins(page)).toHaveCount(1);
  const entete = enCours.locator('.entete');
  const titre = await entete.locator('.title').innerText();
  await expect(enCours.getByRole('list', { name: titre, exact: true })).toBeVisible();
  // La première tuile : le titre de l'étape, sur toute la largeur, et le compte de son en-tête.
  const tuile = courant.locator('.stat').first();
  await expect(tuile).toHaveClass('stat etape');
  await expect(tuile.locator('.de-l-etape')).toHaveText(titre);
  expect(compteLu(await tuile.locator('b').innerText())).toStrictEqual(
    compteLu(await entete.locator('.meta').innerText()),
  );
  const largeur = (cible: Locator) => cible.evaluate((e) => e.getBoundingClientRect().width);
  expect(await largeur(tuile), 'la tuile de l’étape sur toute la largeur').toBe(
    await largeur(courant.locator('.stats')),
  );

  // Le premier groupe replié : pas de lignes ; un toucher les rend, et il reste ouvert.
  const rang = await courant
    .locator('.groupe .entete')
    .evaluateAll((entetes) =>
      entetes.findIndex((e) => e.getAttribute('aria-expanded') === 'false'),
    );
  expect(rang, 'un groupe replié').toBeGreaterThanOrEqual(0);
  const groupe = courant.locator('.groupe').nth(rang);
  await expect(groupe.locator('.chap')).toHaveCount(0);
  const avant = await ouverts.count();
  await groupe.locator('.entete').tap();
  await expect(groupe.locator('.entete')).toHaveAttribute('aria-expanded', 'true');
  await expect(groupe.locator('.chap').first()).toBeVisible();
  await expect(ouverts).toHaveCount(avant + 1);
  await expect(boutonsPleins(page)).toHaveCount(1);
  await expect(groupe.locator('.small-btn')).toHaveCount(0);
  return groupe;
}

/**
 * Les listes qui s'ouvrent par leur ligne (U2-D4, U2-D5), à 360 puis à 320 px de large. Dans
 * l'aperçu, rangé par étape (U2-D6), un groupe replié s'ouvre au toucher et reste ouvert au retour
 * dans l'onglet ; toucher le titre d'un de ses chapitres ouvre ses cartes. Dans les fiches, toucher le titre de
 * chaque fiche l'ouvre, ou ouvre son résultat si elle est faite, « retour » rend la liste, et un
 * bouton discret ouvre le sien. Dans la recherche, le résultat de `terme`, un mot du cours, ouvre
 * par sa ligne les cartes de son chapitre. Sur ces trois écrans, rien ne dépasse la largeur ; la
 * recherche ne porte aucun bouton plein, l'aperçu un seul, les fiches un au plus. La fenêtre reprend sa taille
 * ensuite ; le cours reste sur l'onglet des cartes.
 */
export async function lesListesSOuvrentParLeurLigne(
  page: Page,
  t: Record<CleTexteCours, string>,
  terme: string,
): Promise<void> {
  const fenetre = page.viewportSize();
  if (fenetre === null) throw new Error('la page n’a pas de fenêtre');
  const courant = ongletCourant(page);
  const cartes = page.locator('#onglet-cartes');
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: fenetre.height });

    // L'aperçu : un chapitre d'un groupe replié, que les cartes n'ouvrent pas d'elles-mêmes. Au
    // second passage, le groupe ouvert au premier l'est encore : le choix revient avec l'onglet.
    await ouvrirOnglet(page, 'apercu');
    const ouvertsALaMain = width === 360 ? 0 : 1;
    await expect(
      courant.locator('.groupe .entete[aria-expanded="true"]'),
      `groupes ouverts à ${width} px`,
    ).toHaveCount(1 + ouvertsALaMain);
    const groupe = await lApercuEstRangeParEtape(page);
    const lernen = page.getByRole('button', { name: t.apercu_lernen, exact: true });
    const chapitre = groupe.locator('.chap').filter({ has: lernen }).first();
    await expect(chapitre.getByRole('button')).toHaveText('›');
    await sansDefilementHorizontal(page);
    // Le titre du chapitre est le premier texte de la ligne, avant ses chiffres.
    const titre = await chapitre
      .locator('.title')
      .evaluate((element) => element.firstChild?.textContent ?? '');
    expect(titre, 'le titre du chapitre').not.toBe('');
    await toucherLaLigne(page, chapitre.locator('.title'));
    await expect(cartes).toHaveAttribute('aria-selected', 'true');
    await expect(courant.locator('select').first().locator('option:checked')).toContainText(titre);

    // Les fiches : chaque ligne, touchée à son titre, ouvre ce que nomme son bouton d'ouverture
    // (le résultat d'une fiche faite, sinon la fiche) ; son premier bouton discret, si elle en a,
    // ouvre le sien, le déroulé, et non ce qu'ouvre la ligne.
    await ouvrirOnglet(page, 'feuilles');
    const fiches = courant.locator('ul.fiches');
    await expect(fiches).toBeVisible();
    expect(await boutonsPleins(page).count(), `fiches à ${width} px`).toBeLessThanOrEqual(1);
    await sansDefilementHorizontal(page);
    const nombre = await fiches.locator('.chap').count();
    expect(nombre, 'des fiches').toBeGreaterThan(0);
    for (let rang = 0; rang < nombre; rang += 1) {
      const ligne = fiches.locator('.chap').nth(rang);
      const ouverture = ligne.locator('.ouvre');
      // Les saisies lues : avant, le bouton est éteint, et la ligne n'ouvre rien.
      await expect(ouverture).toBeEnabled();
      const resultat = (await ouverture.getAttribute('aria-label')) === t.feuilles_ergebnis;
      await toucherLaLigne(page, ligne.locator('.title'));
      await expect(fiches).toHaveCount(0);
      const resultats = courant.locator('.resultats');
      if (resultat) await expect(resultats.first()).toBeVisible();
      else await expect(resultats).toHaveCount(0);
      await page.goBack();
      await expect(fiches).toBeVisible();
      const discret = ligne.locator('.boutons-feuille .ghost').first();
      if ((await discret.count()) > 0) {
        await discret.tap();
        await expect(courant.locator('.tache')).toBeVisible();
        await page.goBack();
        await expect(fiches).toBeVisible();
      }
    }

    // La recherche : un résultat, ouvert par sa ligne, mène aux cartes de son chapitre, sur sa carte.
    await page.locator('#onglet-recherche').click();
    await page.getByRole('searchbox', { name: t.recherche_champ }).fill(terme);
    const resultat = courant.locator('.rebelles li').first();
    await expect(resultat.getByRole('button', { name: t.apercu_lernen, exact: true })).toHaveText(
      '›',
    );
    await expect(boutonsPleins(page), `recherche à ${width} px`).toHaveCount(0);
    await sansDefilementHorizontal(page);
    // Son lieu : « numéro · chapitre », puis l'étape si le cours a un plan.
    const lieu = (await resultat.locator('.meta').innerText()).split(' · ')[1] ?? '';
    expect(lieu, 'le chapitre du résultat').not.toBe('');
    const trouvee = await resultat.locator('.ligne b').innerText();
    await toucherLaLigne(page, resultat.locator('.corps'));
    await expect(cartes).toHaveAttribute('aria-selected', 'true');
    await expect(courant.locator('select').first().locator('option:checked')).toContainText(lieu);
    // La première carte de la série est celle du résultat touché (U5-D3).
    await expect(courant.locator('.card').first()).toContainText(trouvee);
  }
  await page.setViewportSize(fenetre);
}

/**
 * La plus petite largeur qu'on admet au titre d'une étape du plan, par largeur d'écran (U2-D8) :
 * avant le lot U2, il avait 140 px à 360 px.
 */
const TITRE_DU_PLAN: readonly [number, number][] = [
  [360, 230],
  [320, 190],
];

/**
 * Le plan du semestre, lisible (U2-D4, U2-D5, U2-D8, U2-D9). À 360 puis à 320 px de large : le
 * titre de chaque étape a la largeur de la ligne, au moins `TITRE_DU_PLAN` ; il n'est pas coupé par
 * césure, et aucun de ses mots ne dépasse sa largeur (sous `overflow-wrap: normal`, rien ne
 * déborde) ; ses pastilles sont sous son texte ; l'onglet porte au plus un bouton plein, et rien ne
 * dépasse l'écran. Toucher le titre de l'étape en cours, puis celui d'une étape au signe, ouvre les
 * cartes, sur deux chapitres différents. Enfin, dans une fenêtre trop basse pour l'étape en cours,
 * le plan rouvert défile jusqu'à elle : sa flèche, au bord droit de la ligne, ramène la page en haut
 * et le focus à l'onglet du plan. La fenêtre reprend sa taille ensuite ; le cours reste sur le plan.
 */
export async function lePlanEstLisible(
  page: Page,
  t: Record<CleTexteCours, string>,
): Promise<void> {
  const fenetre = page.viewportSize();
  if (fenetre === null) throw new Error('la page n’a pas de fenêtre');
  const etapes = ongletCourant(page).locator('ol.chapters li.chap');
  await ouvrirOnglet(page, 'planning');
  for (const [largeur, minimum] of TITRE_DU_PLAN) {
    await page.setViewportSize({ width: largeur, height: fenetre.height });
    await expect(etapes.first()).toBeVisible();
    const mesures = await etapes.evaluateAll((lignes) =>
      lignes.map((ligne) => {
        const titre = ligne.querySelector<HTMLElement>('.title');
        const etat = ligne.querySelector('.etat');
        if (titre === null || etat === null) return null;
        const cesure = getComputedStyle(titre).hyphens;
        // Sans la coupe de secours du corps de page, ni césure : un mot trop long déborderait de
        // son titre.
        titre.style.overflowWrap = 'normal';
        titre.style.hyphens = 'manual';
        const deborde = titre.scrollWidth > titre.clientWidth;
        titre.style.overflowWrap = '';
        titre.style.hyphens = '';
        const boite = titre.getBoundingClientRect();
        return {
          titre: Math.round(boite.width),
          cesure,
          deborde,
          pastillesDessous: etat.getBoundingClientRect().top >= boite.bottom - 1,
        };
      }),
    );
    test.info().annotations.push({
      type: `étapes du plan à ${largeur} px`,
      description: JSON.stringify(mesures),
    });
    expect(mesures.length, 'des étapes').toBeGreaterThan(0);
    for (const mesure of mesures) {
      expect(mesure, 'une étape a son titre et ses pastilles').not.toBeNull();
      expect(mesure?.titre, `largeur du titre à ${largeur} px`).toBeGreaterThanOrEqual(minimum);
      expect(mesure?.cesure, 'le titre ne se coupe pas par césure').toBe('manual');
      expect(mesure?.deborde, 'aucun mot ne déborde du titre').toBe(false);
      expect(mesure?.pastillesDessous, 'les pastilles sous le texte').toBe(true);
    }
    expect(await boutonsPleins(page).count(), `plan à ${largeur} px`).toBeLessThanOrEqual(1);
    await sansDefilementHorizontal(page);
  }

  // La ligne ouvre (U2-D4) : le titre de l'étape en cours atteint son bouton plein, qui est sur la
  // ligne des pastilles ; celui d'une étape au signe, son signe. Chacune ouvre son chapitre.
  await page.setViewportSize({ width: 360, height: fenetre.height });
  const enCours = etapes.and(page.locator('[aria-current="step"]'));
  const auSigne = etapes.filter({ has: page.locator(':scope > .ouvre') }).first();
  const chapitres: string[] = [];
  for (const ligne of [enCours, auSigne]) {
    await ouvrirOnglet(page, 'planning');
    await expect(ligne.locator('.ouvre')).toHaveCount(1);
    await toucherLaLigne(page, ligne.locator('.title'));
    await expect(page.locator('#onglet-cartes')).toHaveAttribute('aria-selected', 'true');
    chapitres.push(await ongletCourant(page).locator('select').first().inputValue());
  }
  expect(chapitres, 'un chapitre par étape').not.toContain('tous');
  expect(new Set(chapitres).size, 'deux chapitres différents').toBe(2);

  // Le retour en haut : le plan se rouvre sur l'étape en cours, dont la fenêtre, raccourcie, ne
  // montre que la moitié.
  await ouvrirOnglet(page, 'planning');
  await page.evaluate(() => window.scrollTo(0, 0));
  const boite = await enCours.boundingBox();
  if (boite === null) throw new Error('l’étape en cours n’a pas de boîte');
  await page.setViewportSize({ width: 360, height: Math.round(boite.y + boite.height / 2) });
  await ouvrirOnglet(page, 'apercu');
  await ouvrirOnglet(page, 'planning');
  const retour = enCours.getByRole('button', { name: t.planning_nach_oben, exact: true });
  await expect(retour).toBeVisible();
  expect(await page.evaluate(() => window.scrollY), 'le plan a défilé').toBeGreaterThan(0);
  // La flèche est au bord droit de la ligne, avec le bouton plein ou seule.
  const droites = await Promise.all(
    [retour, enCours].map(async (element) => {
      const { x, width } = (await element.boundingBox()) ?? { x: 0, width: 0 };
      return Math.round(x + width);
    }),
  );
  expect(droites[0], 'la flèche au bord droit de la ligne').toBe(droites[1]);
  await retour.tap();
  await expect.poll(() => page.evaluate(() => window.scrollY), { message: 'en haut' }).toBe(0);
  await expect(page.locator('#onglet-planning')).toBeFocused();
  await page.setViewportSize(fenetre);
}
