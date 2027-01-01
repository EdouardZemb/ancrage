import { defineConfig, devices } from '@playwright/test';
import { ORIGINE } from './e2e/mise-a-jour/aide-versions.js';

// Le test des deux versions (2a-D8, `pnpm e2e:mise-a-jour`), à part de la suite principale : il
// lance lui-même ses serveurs, l'un après l'autre sur la même origine, chaque test sur sa base
// (`e2e/mise-a-jour/aide-versions.ts`). D'où ni `webServer` ni `globalSetup`. Il sert le serveur
// construit (`pnpm build`) et les deux clients de `scripts/construire-deux-clients.mjs`.
// Le parcours de la séance du jour (`seance-du-jour.spec.ts`, lot M2) y est aussi : il lui faut un
// compte neuf sur une base à lui, que la suite principale ne sait pas donner. Le parcours de l'aide
// d'une carte après une faute (`aide-apres-faute.spec.ts`, lot M9) y est aussi, sur son compte, comme
// celui de l'explication après une faute dans les fiches (`explication-apres-faute.spec.ts`, lot M10).
// Celui d'un cours en français (`cours-en-francais.spec.ts`, lot I1) y est aussi : son serveur sert
// une variante du cours d'exemple.
// Celui de l'arrêt de la séance du jour (`arreter-la-seance.spec.ts`, lot M12) y est aussi, sur son
// compte.
// Celui de la fiche remplie avant sa correction (`fiche-avant-la-correction.spec.ts`, lot F4) y est
// aussi : son serveur sert une copie du cours d'exemple, qu'il réécrit puis relance sur la même base.
// Celui du signalement d'une erreur (`signaler-une-erreur.spec.ts`, ADR-0016) y est aussi, sur son
// compte.
// Celui de deux cours (`plusieurs-cours.spec.ts`, lot P1) y est aussi : son serveur sert le cours
// d'exemple et son voisin inventé (`e2e/voisin/`).
// Celui de la descente vers les notions supposées (`descente.spec.ts`, lot N2) y est aussi, sur ses
// comptes, avec une variante du cours d'exemple aux textes longs.
// Celui des nouveautés (`nouveautes.spec.ts`, lot A1) y est aussi : il vieillit son compte dans sa base.
// Celui de l'écoute (`ecouter.spec.ts`, lot E1) y est aussi, sur son compte.
// Celui de la part gardée aux cartes de la semaine (`part-de-l-etape.spec.ts`, lot M25) y est aussi, sur
// son compte, avec un journal inventé.
// Ceux du lot U2 y sont aussi, chacun sur son compte neuf : ils mesurent une mise en page, sur un
// petit téléphone, la plupart sur les trois écrans de `ECRANS_DE_MESURE`
// (`e2e/mise-a-jour/compte-neuf.ts`) : 360 × 640 en allemand, puis 320 × 568 en allemand et en
// français. Ce sont `apercu-d-un-grand-cours`, `barre-de-reponse`,
// `bord-de-la-barre-d-onglets`, `champs-sans-correction`, `cibles-de-44-px`,
// `invitation-a-installer`, `noms-de-l-encart`, `question-qui-se-place`, `reperes-lisibles`,
// `schema-dans-l-ecran`, `suite-de-seance` et `textes-lisibles`.
// Ceux du lot U3 mesurent de même, sur les trois écrans : `liste-des-questions-d-examen`, né de
// `confirmation-d-examen` du lot U2, `examen-sans-rien-autour`, qui passe aussi à 1 280 × 800, et
// `fiche-sans-rien-autour`.
// Celui de la correction d'une carte (`corriger-une-carte.spec.ts`, lot ED1) y est aussi, sur les trois
// écrans : il corrige, lit un refus, puis annule depuis l'administration.
export default defineConfig({
  testDir: './e2e/mise-a-jour',
  workers: 1,
  // Par test, deux installations du service worker, deux démarrages du serveur et une ou deux
  // attentes de 2 s : près de 20 s sur un poste, davantage sur un runner.
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: ORIGINE,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'android', use: { ...devices['Pixel 7'] } }],
});
