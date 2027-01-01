/*
 * L'aperçu d'un grand cours (lot U2, U2-D6), de bout en bout, à 360 × 740 en allemand, puis à
 * 320 × 740 en allemand et en français : le serveur sert une variante écrite du cours d'exemple, à
 * cinquante chapitres et vingt étapes inventés. À l'ouverture, l'aperçu d'un compte neuf range ses chapitres par étape, n'ouvre que le groupe de
 * l'étape en cours, et tient en quatre écrans à 360 px de large (4,2 au plus à 320 px, un écart
 * déclaré) ; tous les groupes ouverts, il en fait bien plus.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { appendFileSync, cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect } from '@playwright/test';
import { ALPHABET_IDENTIFIANT } from '../../src/domaine/contenu/identifiants.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleEnFrancais } from './compte-neuf.js';

/** L'écran de la mesure : celui du critère, plus étroit et plus bas que le Pixel 7. */
const ECRAN = { width: 360, height: 740 };
const ECRANS_AU_PLUS = 4;
/**
 * À 320 px de large, les compteurs d'un chapitre et les lignes d'exercice se replient plus tôt :
 * l'aperçu dépasse les quatre écrans de peu (2 971 px en allemand, 3 046 px en français, pour
 * 2 960). C'est un écart déclaré du lot (U2-D32) ; la borne garde qu'il ne grandisse pas.
 */
const ECRANS_AU_PLUS_A_320 = 4.2;
/**
 * La mesure se refait plus étroit, à la même hauteur, dans les deux langues : un écran reste le
 * même nombre de pixels, sur des lignes qui se replient plus tôt.
 */
const CAS = [
  { nom: '360_740_de', largeur: ECRAN.width, langue: 'de', auPlus: ECRANS_AU_PLUS },
  { nom: '320_740_de', largeur: 320, langue: 'de', auPlus: ECRANS_AU_PLUS_A_320 },
  { nom: '320_740_fr', largeur: 320, langue: 'fr', auPlus: ECRANS_AU_PLUS_A_320 },
] as const;

const CHAPITRES = 50;
const ETAPES = 20;
/** Les trois chapitres du cours d'exemple, dans l'ordre de ses étapes. */
const DE_L_EXEMPLE = ['n0sq3hfm', '7dty0tg7', 'cntctqb2'];
/**
 * Les deux manuels de l'exemple. Le chapitre de la première étape est dans « Beispielheft Geräte » :
 * ses deux chapitres inventés l'y rejoignent, les autres vont dans « Beispielbuch Küche ». Aucune
 * étape n'est ainsi à cheval sur deux manuels, et l'aperçu a un groupe par étape.
 */
const MANUEL_DE_LA_PREMIERE_ETAPE = 'dgb1wgcc';
const MANUEL_DES_AUTRES = 'dfyhpe2p';

const titreDEtape = (rang: number): string => `Woche ${rang} – erfundene Etappe`;
const PREMIERE_ETAPE = titreDEtape(1);

/** Un identifiant inventé, bien formé : `prefixe`, puis `n` écrit dans l'alphabet des identifiants. */
function identifiant(prefixe: string, n: number): string {
  let reste = n;
  let suite = '';
  while (suite.length < 8 - prefixe.length) {
    suite = ALPHABET_IDENTIFIANT.charAt(reste % 32) + suite;
    reste = Math.floor(reste / 32);
  }
  return prefixe + suite;
}

/**
 * Copie le cours d'exemple dans `dossier` et lui ajoute quarante-sept chapitres inventés de deux
 * cartes, rangés dans ses deux manuels ; son plan passe à vingt étapes d'une semaine, de deux ou trois
 * chapitres chacune, les trois premières gardant chacune son chapitre de l'exemple. Rend le dossier.
 */
function exempleEnGrand(dossier: string): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  const ajoutes = Array.from({ length: CHAPITRES - DE_L_EXEMPLE.length }, (_, i) => {
    const numero = DE_L_EXEMPLE.length + i + 1;
    const id = identifiant('zk', numero);
    const fichier = `cartes/zusatz-${String(numero).padStart(2, '0')}.yaml`;
    const idsDesCartes = [1, 2].map((rang) => identifiant('zc', numero * 10 + rang));
    const cartes = idsDesCartes.map((idDeCarte, rang) =>
      [
        `  - id: "${idDeCarte}"`,
        '    type: "z"',
        `    recto: "Erfundene Zutat ${numero}.${rang + 1}"`,
        `    verso: "ausgedachte Bedeutung ${numero}.${rang + 1}"`,
      ].join('\n'),
    );
    writeFileSync(
      path.join(dossier, 'kueche', fichier),
      [
        'type: "cartes"',
        `id: "${id}"`,
        `numero: ${numero}`,
        `titre: "Erfundenes Kapitel ${numero}"`,
        `manuel: "${numero <= 5 ? MANUEL_DE_LA_PREMIERE_ETAPE : MANUEL_DES_AUTRES}"`,
        `chapitre: ${numero}`,
        `unit: ${numero}`,
        'statut: "source"',
        'cartes:',
        ...cartes,
        '',
      ].join('\n'),
    );
    return { id, fichier, ids: [id, ...idsDesCartes] };
  });
  // Le verrou de la copie reçoit les identifiants inventés : le serveur refuse ceux qu'il n'a pas.
  appendFileSync(
    path.join(dossier, 'ids.lock'),
    `${ajoutes.flatMap(({ ids }) => ids).join('\n')}\n`,
  );
  // Deux ou trois chapitres par étape : dix étapes de trois, dix de deux, cinquante en tout.
  const libres = ajoutes.map(({ id }) => id);
  const etapes = Array.from({ length: ETAPES }, (_, i) => {
    const taille = i % 2 === 0 ? 3 : 2;
    const siens = i < DE_L_EXEMPLE.length ? [DE_L_EXEMPLE[i]] : [];
    const modules = [...siens, ...libres.splice(0, taille - siens.length)];
    return [
      `    - titre: "${titreDEtape(i + 1)}"`,
      `      semaine: ${i + 1}`,
      `      modules: [${modules.map((id) => `"${id}"`).join(', ')}]`,
    ].join('\n');
  });
  if (libres.length > 0) throw new Error(`${libres.length} chapitres sans étape`);

  const manifeste = path.join(dossier, 'kueche', 'cours.yaml');
  const texte = readFileSync(manifeste, 'utf8');
  const avecPlan = texte.replace(
    /^planning:\n {2}etapes:\n(?: {4}.*\n| {6}.*\n)+/m,
    `planning:\n  etapes:\n${etapes.join('\n')}\n`,
  );
  const enGrand = avecPlan.replace(
    /^ {2}- "cartes\/03-zubereitung\.yaml"\n/m,
    (ligne) => ligne + ajoutes.map(({ fichier }) => `  - "${fichier}"\n`).join(''),
  );
  // Le chapitre à extraits de musique de l'exemple (lot MU1) sort de la copie : le plan neuf ne le
  // nomme pas, et le cours reste à cinquante chapitres.
  const sansCloche = enGrand.replace(/^ {2}- "cartes\/04-glocke\.yaml"\n/m, '');
  if (avecPlan === texte || enGrand === avecPlan || sansCloche === enGrand) {
    throw new Error('le plan ou les modules du cours d’exemple n’ont pas été trouvés');
  }
  const cloche = path.join(dossier, 'kueche', 'cartes', '04-glocke.yaml');
  const retires = [...readFileSync(cloche, 'utf8').matchAll(/\bid: "([^"]+)"/g)].map(
    ([, id]) => id,
  );
  rmSync(cloche);
  const verrou = path.join(dossier, 'ids.lock');
  writeFileSync(
    verrou,
    readFileSync(verrou, 'utf8')
      .split('\n')
      .map((ligne) => (retires.includes(ligne) ? `${ligne} retiré` : ligne))
      .join('\n'),
  );
  writeFileSync(manifeste, sansCloche);
  return dossier;
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

for (const { nom, largeur, langue, auPlus } of CAS) {
  test.describe(nom, () => {
    test.use({
      locale: langue === 'fr' ? 'fr-FR' : 'de-DE',
      viewport: { width: largeur, height: ECRAN.height },
    });

    test('l_apercu_d_un_grand_cours_s_ouvre_replie_par_etape', async ({ page }) => {
      await test.step('1. un compte neuf arrive sur le cours de cinquante chapitres', async () => {
        const enGrand = exempleEnGrand(test.info().outputPath('exemple'));
        const exemple =
          langue === 'fr'
            ? exempleEnFrancais(test.info().outputPath('exemple-en-francais'), enGrand)
            : enGrand;
        serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
          langue,
          exemple,
        });
      });

      const courant = page.locator('#onglet-courant');
      const entetes = courant.locator('.groupe .entete');
      const ouverts = courant.locator('.groupe .entete[aria-expanded="true"]');
      const hauteur = () => page.evaluate(() => document.documentElement.scrollHeight);
      /**
       * Rien ne dépasse de l'écran, et un en-tête reste une zone à toucher : 44 px de haut au moins,
       * sur toute la largeur. Rend les boîtes des en-têtes, et le pas d'un groupe replié au suivant.
       */
      const entetesAToucher = async () => {
        await sansDefilementHorizontal(page);
        const boites = await entetes.evaluateAll((boutons) =>
          boutons.map((bouton) => {
            const { width, height, top } = bouton.getBoundingClientRect();
            const largeur = bouton.parentElement?.getBoundingClientRect().width;
            const suivant = bouton.closest('.groupe')?.nextElementSibling?.querySelector('.entete');
            // Le pas jusqu'à l'en-tête du groupe suivant de la même section, si ce groupe-ci est replié.
            const replie = bouton.getAttribute('aria-expanded') === 'false';
            const pas = replie && suivant ? suivant.getBoundingClientRect().top - top : undefined;
            return { width, height, largeur, pas };
          }),
        );
        expect(boites).toHaveLength(ETAPES);
        for (const { width, height, largeur } of boites) {
          expect(height, 'la hauteur d’un en-tête').toBeGreaterThanOrEqual(44);
          expect(width, 'la largeur d’un en-tête').toBe(largeur);
        }
        return boites;
      };

      await test.step('2. l’aperçu range les cinquante chapitres par étape, une seule ouverte', async () => {
        await ouvrirOnglet(page, 'apercu');
        await expect(entetes).toHaveCount(ETAPES);
        // Le compte est neuf : l'étape en cours est la première, seule ouverte, avec ses trois
        // chapitres ; aucune autre ligne de chapitre n'est rendue.
        await expect(ouverts).toHaveCount(1);
        await expect(ouverts.locator('.title')).toHaveText(PREMIERE_ETAPE);
        await expect(courant.locator('.groupe .chap')).toHaveCount(3);
        const boites = await entetesAToucher();
        // Deux groupes d'une section se suivent sans écart : un en-tête replié, son trait, le suivant.
        const suivis = boites.filter((boite) => boite.pas !== undefined);
        expect(suivis.length, 'des groupes repliés qui se suivent').toBeGreaterThanOrEqual(
          ETAPES - 4,
        );
        for (const { height, pas } of suivis) {
          expect(pas, 'le pas de deux groupes').toBeLessThanOrEqual(height + 1);
        }
      });

      await test.step(`3. à l’ouverture, il ne dépasse pas ${auPlus} écrans`, async () => {
        const ouverture = await hauteur();
        test
          .info()
          .annotations.push({ type: 'hauteur à l’ouverture', description: `${ouverture} px` });
        expect(ouverture, 'la hauteur de l’aperçu à l’ouverture').toBeLessThanOrEqual(
          auPlus * ECRAN.height,
        );
      });

      await test.step('4. tous les groupes ouverts, il rend les cinquante lignes', async () => {
        // La mesure d'avant le rangement : sans elle, « quatre écrans » pourrait tenir à un cours qui
        // n'a pas ses cinquante chapitres.
        const nombre = await entetes.count();
        for (let rang = 0; rang < nombre; rang += 1) {
          const entete = entetes.nth(rang);
          if ((await entete.getAttribute('aria-expanded')) === 'false') await entete.tap();
        }
        await expect(ouverts).toHaveCount(nombre);
        await expect(courant.locator('.groupe .chap')).toHaveCount(CHAPITRES);
        const deplie = await hauteur();
        test.info().annotations.push({ type: 'hauteur dépliée', description: `${deplie} px` });
        expect(deplie, 'la hauteur de l’aperçu déplié').toBeGreaterThan(
          ECRANS_AU_PLUS * ECRAN.height,
        );
        await sansDefilementHorizontal(page);
      });
    });
  });
}
